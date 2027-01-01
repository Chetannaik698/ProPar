import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shortlistSkills, skillInstructions, skillLabels } from '../dist/skills/router.js';

const ids = (...args) => shortlistSkills(...args).map(({ id }) => id);

test('selects relevant domain guides and leaves general requests alone', () => {
  for (const [draft, expected] of [
    ['Help with coding', ['coding']],
    ['Explain React hooks', ['coding']],
    ['Fix my code', ['coding']],
    ['def add(a, b): return a - b', ['coding']],
    ['Debug a C++ crash', ['coding']],
    ['What is the law on unpaid wages?', ['legal']],
    ['Can my landlord evict me?', ['legal']],
    ['Review this NDA under Indian law', ['legal']],
    ['Analyze churn by cohort from the CSV', ['data']],
    ['Compare peer-reviewed studies of sleep quality', ['research']],
    ['Tailor my cover letter for the hiring manager', ['career']],
    ['Plan a product launch campaign', ['marketing']],
    ['Compare pricing strategy for two SaaS plans', ['business']],
    ['Implement GDPR deletion in our API', ['coding', 'legal']],
    ['Explain Newton’s second law of motion', []],
    ['Explain Newton’s second law of motion to a sixth grader', ['education']],
    ['How should I react to my mother-in-law?', []],
    ['What is the dress code?', []],
    ['Plan my birthday party', []],
  ]) {
    assert.deepEqual(ids(draft), expected, draft);
  }
});

test('uses answers and relevant prior user turns without carrying a stale topic into a new draft', () => {
  const history = [
    { role: 'user', content: 'Review this contract' },
    { role: 'assistant', content: 'Try Python' },
    { role: 'user', content: 'Make it shorter' },
  ];
  assert.deepEqual(ids('Make it shorter', [], history), ['legal']);
  assert.deepEqual(ids('Write a poem', [], history), []);
  assert.deepEqual(ids('Debug this', [], history), ['coding']);
  assert.deepEqual(ids('Improve this', [{ questionId: 'q1', answer: 'Python' }], history), ['coding']);
});

test('expands at most two trusted guides, keeping user data out of the system instructions', () => {
  const matches = shortlistSkills('Review my React code. SECRET_DRAFT_TEXT');
  const instructions = skillInstructions(matches);
  assert.match(instructions, /\[Coding guide\]/);
  assert.match(instructions, /regression test/);
  assert.doesNotMatch(instructions, /SECRET_DRAFT_TEXT|\[Legal guide\]/);
  assert.equal(shortlistSkills('Research GDPR for a Python API in a SaaS startup').length, 2);
  assert.match(skillInstructions(shortlistSkills('Review this NDA')), /governing location/);
});

test('allows semantic corrections, with bounded, deduplicated and allowlisted display labels', () => {
  const candidates = shortlistSkills('Write a resume for a Python role');
  assert.deepEqual(skillLabels(['career'], candidates), ['Career']);
  assert.deepEqual(skillLabels([], candidates), []);
  assert.deepEqual(skillLabels(['unknown', 'Coding', 'coding', 'legal', 'data'], []), ['Coding', 'Legal']);
  assert.deepEqual(skillLabels(['legal'], []), ['Legal']);
  assert.deepEqual(skillLabels(undefined, shortlistSkills('Debug my code')), ['Coding']);
});
