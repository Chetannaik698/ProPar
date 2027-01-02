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
    assert.ok(docs.some((doc) => doc.metadata.source === source));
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
  const { signToken, verifyToken } = await import('../dist/utils/jwt.js');
  const { User } = await import('../dist/models/User.js');
  const userId = '507f1f77bcf86cd799439011';
  const token = signToken(userId, 'fixture@example.test');
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
  t.mock.method(User, 'findById', () => ({ select: async () => ({
    email: 'fixture@example.test', isEmailVerified: true, sessionIds: [verifyToken(token).jti],
  }) }));
  t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }));
  t.mock.method(User, 'findOneAndUpdate', async () => ({ reviews: [] }));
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
    improvedPrompt: 'Review this React component:\n```jsx\nfunction App() { return <p />; }\n```',
  };
  const requestBodies = [];
  const httpFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    requestBodies.push(JSON.parse(options.body));
    return Promise.resolve(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }] }));
  });

  const plainPrompt = output.improvedPrompt;
  for (const [platform, prompt] of cases) {
    output.improvedPrompt = platform === 'claude'
      ? '<task>' + plainPrompt + '</task>'
      : 'Objective\n' + plainPrompt;
    const response = await httpFetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ platform, prompt }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).analysis.improvedPrompt, output.improvedPrompt);

    const request = requestBodies.at(-1);
    const instructions = request.systemInstruction.parts[0].text;
    assert.match(instructions, /Retrieved ProPaar Knowledge/);
    if (['chatgpt', 'claude', 'gemini'].includes(platform)) {
      assert.match(instructions, /followed the draft literally/);
      assert.match(instructions, /Preserve names, quantities, units, deadlines, negations/);
      assert.doesNotMatch(instructions, /section headings in this order/);
      assert.match(request.contents[0].parts[0].text, /Use a polished, token-efficient brief/);
    }
    assert.match(request.contents[0].parts[0].text, new RegExp(`Platform adapter: ${platform}`, 'i'));
  }
  assert.equal(requestBodies.length, cases.length);

  output.selectedSkills = ['coding', 'legal'];
  const clarified = 'Review the deletion API for GDPR compliance. Include a regression test and cite applicable rules.';
  output.improvedPrompt = '**Objective:** ' + clarified;
  const mixed = await httpFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      platform: 'claude',
      prompt: 'Review my deletion API for SECRET_PROJECT',
      clarificationAnswers: [
        { questionId: 'q1', question: 'Which regulation applies?', answer: 'GDPR' },
      ],
    }),
  });
  assert.equal(mixed.status, 200);
  const { analysis } = await mixed.json();
  assert.deepEqual(analysis.skills, ['Coding', 'Legal']);
  assert.equal(analysis.improvedPrompt, '**Objective:** ' + clarified);
  assert.equal(requestBodies.length, cases.length + 1);
  const last = requestBodies.at(-1);
  const system = last.systemInstruction.parts[0].text;
  assert.match(system, /Retrieved ProPaar Knowledge/);
  assert.match(system, /\[Coding guide\]/);
  assert.match(system, /\[Legal guide\]/);
  assert.doesNotMatch(system, /SECRET_PROJECT|Which regulation applies/);
  assert.match(last.contents[0].parts[0].text, /Which regulation applies\?\s*:\s*GDPR/);
  assert.match(last.contents[0].parts[0].text, /Do not ask more questions/);

  // A provider may mistakenly draft a response while requesting clarification.
  output.selectedSkills = ['legal'];
  output.needsClarification = true;
  output.clarificationQuestions = [{
    id: 'q1', type: 'text', question: 'Where is the property?',
    reason: 'Identify applicable rules', expectedImprovement: 'Local context', informationGain: 'Jurisdiction',
  }];
  const clarification = await httpFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt: 'Can I leave my lease early?' }),
  });
  assert.equal(clarification.status, 200);
  const pending = (await clarification.json()).analysis;
  assert.deepEqual(pending.skills, ['Legal']);
  assert.equal(pending.needsClarification, true);
  assert.equal(pending.improvedPrompt, '');
});
