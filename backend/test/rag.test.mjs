import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { RAGPipeline, PromptAugmentor } from '../dist/rag/index.js';

const cases = [
  ['chatgpt', 'Design a reusable prompt with a developer message, structured output and examples', 'chatgpt/openai-prompt-patterns.md'],
  ['claude', 'Organize long context and instructions using XML tags and examples', 'claude/xml-tagging-guidelines.md'],
  ['gemini', 'Use an attached image to extract objects and visual context', 'gemini/multimodal-guidelines.md'],
  ['gmail', 'Write a job application email to a hiring manager with a resume and subject line', 'gmail/job-application-guidelines.md'],
  ['linkedin', 'Improve a LinkedIn personal branding post with a stronger hook and storytelling', 'linkedin/viral-growth-frameworks.md'],
];

test('loads and indexes the knowledge corpus once across concurrent platform requests', async (t) => {
  const rag = new RAGPipeline();
  const loadDocuments = t.mock.method(rag.repository, 'loadAllDocuments');

  const results = await Promise.all(cases.map(([platform, prompt]) => rag.retrievalService.retrieve({ platform, prompt })));

  assert.equal(loadDocuments.mock.callCount(), 1);
  results.forEach((docs, index) => {
    const [platform, , source] = cases[index];
    assert.equal(docs.length, 3);
    assert.equal(docs[0].metadata.source, source);
    assert.ok(docs.every((doc) => [platform, 'general'].includes(doc.metadata.platform)));
    assert.equal(new Set(docs.map((doc) => doc.id)).size, docs.length);
    assert.ok(docs.every((doc) => doc.content.length <= 1400));
    assert.match(PromptAugmentor.formatKnowledgeBlock(docs), /\S/);
  });
});

test('uses clarification answers for retrieval and respects score and count limits', async () => {
  const rag = new RAGPipeline();
  const options = {
    platform: 'gmail',
    prompt: 'Please improve it',
    clarificationAnswers: [{ questionId: 'purpose', answer: 'Job application to a hiring manager with a resume' }],
  };

  const [best] = await rag.retrievalService.retrieve({ ...options, topK: 1 });
  assert.equal(best.metadata.category, 'job-application');
  assert.deepEqual(await rag.retrievalService.retrieve({ ...options, topK: 0 }), []);
  assert.deepEqual(await rag.retrievalService.retrieve({ ...options, minScore: 1 }), []);
});

test('routes each platform through the HTTP API and augments the provider request', async (t) => {
  process.env.GEMINI_API_KEY = 'test-provider-key';
  process.env.JWT_SECRET = 'test-secret-for-propar';
  process.env.NODE_ENV = 'test';
  const { createApp } = await import('../dist/app.js');
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const endpoint = `http://127.0.0.1:${server.address().port}/api/v1/analyze`;

  const goal = { value: 'Improve a draft', inferredBecause: 'The draft asks for revision' };
  const output = {
    goalDiscovery: { primaryGoal: goal, secondaryGoal: goal, hiddenMotivation: goal, expectedSuccess: goal, possibleFailure: goal },
    intent: 'Improve a draft',
    thinkingGap: 'Clarify the audience',
    missingContext: [],
    hiddenAssumptions: [],
    suggestions: [],
    thinkingScore: 80,
    estimatedImprovement: 20,
    improvedPrompt: 'Revise the draft for the specified audience.',
  };
  const requestBodies = [];
  const contextOutput = { questions: ['Who will read this draft?', 'What deadline should they know about?'] };
  const httpFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    const body = JSON.parse(options.body);
    requestBodies.push(body);
    const result = body.systemInstruction.parts[0].text.includes('You identify missing context') ? contextOutput : output;
    return Promise.resolve(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] }));
  });

  for (const [platform, prompt] of cases) {
    const response = await httpFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform, prompt }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).analysis.improvedPrompt, output.improvedPrompt);

    const request = requestBodies.at(-1);
    assert.match(request.systemInstruction.parts[0].text, /Retrieved ProPaar Knowledge/);
    assert.match(request.contents[0].parts[0].text, new RegExp(`Platform adapter: ${platform}`, 'i'));
  }
  assert.equal(requestBodies.length, cases.length);

  for (const [platform, prompt] of cases) {
    const response = await httpFetch(new URL('context', endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform, prompt }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, questions: contextOutput.questions });
    const request = requestBodies.at(-1);
    assert.match(request.systemInstruction.parts[0].text, /Do not rewrite or answer the draft/);
    assert.deepEqual(JSON.parse(request.contents[0].parts[0].text), { platform, draft: prompt });
  }
});
