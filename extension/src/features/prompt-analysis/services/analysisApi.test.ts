// @vitest-environment-options {"url":"https://chatgpt.com/"}
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { analyzePrompt } from './analysisApi';

const draft = 'Plan a team meeting.';
const analysis = {
  intent: 'Plan a meeting', missingContext: [], hiddenAssumptions: [], suggestions: [],
  improvedPrompt: 'Prepare a 30-minute agenda.',
};
const reply = { ok: true, data: { success: true, analysis } };
const sendMessage = vi.fn();
const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('chrome', { runtime: { id: 'fixture', sendMessage } });
  vi.stubGlobal('fetch', fetchMock.mockResolvedValue({ ok: false }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('ends the loading state if Chrome never calls back, then permits a fresh review', async () => {
  const pending = analyzePrompt(draft);
  const timedOut = expect(pending).rejects.toMatchObject({ code: 'timeout' });
  await vi.advanceTimersByTimeAsync(75_000);
  await timedOut;
  expect(sendMessage).toHaveBeenCalledTimes(1);
  sendMessage.mockImplementationOnce((_, respond: (value: unknown) => void) => respond(reply));
  await expect(analyzePrompt(draft)).resolves.toEqual(reply.data);
});

it('stops waiting on cancellation and ignores a late success', async () => {
  const controller = new AbortController();
  let respond!: (value: unknown) => void;
  sendMessage.mockImplementationOnce((_, callback: typeof respond) => { respond = callback; });
  const pending = analyzePrompt(draft, 'chatgpt', controller.signal);
  await vi.advanceTimersByTimeAsync(0);
  controller.abort();
  respond(reply);
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  await expect(analyzePrompt(draft, 'chatgpt', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(sendMessage).toHaveBeenCalledTimes(1);
});

it.each([null, {}, { ...analysis, needsClarification: true, clarificationQuestions: [] }])(
  'rejects an unusable result instead of rendering a blank review (%j)', async (invalid) => {
    sendMessage.mockImplementationOnce((_, respond: (value: unknown) => void) =>
      respond({ ok: true, data: { success: true, analysis: invalid } }));
    await expect(analyzePrompt(draft)).rejects.toMatchObject({ code: 'invalid' });
  },
);

it('waits for a cold hosted API without sending draft text, then sends one analysis', async () => {
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => setTimeout(() => resolve({ ok: true }), 32_000)));
  sendMessage.mockImplementationOnce((_, respond: (value: unknown) => void) => respond(reply));
  const pending = analyzePrompt(draft);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain(draft);
  expect(sendMessage).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2_000);
  await expect(pending).resolves.toEqual(reply.data);
  expect(sendMessage).toHaveBeenCalledTimes(1);
});
