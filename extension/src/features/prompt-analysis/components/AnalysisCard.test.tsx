import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { chatGptAdapter } from '../../../platform/chatgpt/adapter';
import { AnalysisCard } from './AnalysisCard';
import { getProfile } from '../../account/profile';

vi.mock('../../account/profile', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../account/profile')>(),
  getProfile: vi.fn(),
}));

it.each(['signed-out', 'exhausted', 'unavailable'])('keeps the draft local when the account is %s', async (state) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.mocked(getProfile).mockResolvedValue(state === 'exhausted'
    ? { name: 'Sam', remaining: 0, total: 5, avatarUrl: null }
    : state === 'signed-out' ? 'signed-out' : 'unavailable');
  const readComposer = vi.fn(() => 'My draft');
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(() => Promise.resolve().then(() => root.render(
      <AnalysisCard autoAnalyze platform={{ ...chatGptAdapter, readComposer }} onClose={vi.fn()} />,
    )));
    expect(readComposer).not.toHaveBeenCalled();
    expect(container.textContent).toContain(state === 'signed-out' ? 'Sign in' : state === 'exhausted' ? 'all 5 credits today' : 'Account unavailable');
    if (state === 'exhausted') expect(container.textContent).toContain('midnight Pacific time');
  } finally {
    await act(() => Promise.resolve().then(() => root.unmount()));
    vi.unstubAllGlobals();
  }
});

it('dismisses a failed automatic review without immediately starting another one', async () => {
  vi.mocked(getProfile).mockResolvedValue({ name: 'Sam', remaining: 5, total: 5, avatarUrl: null });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const sendMessage = vi.fn((_: unknown, reply: (response: unknown) => void) => {
    reply({ ok: false, code: 'timeout', error: 'Analysis timed out. Please try again.' });
  });
  vi.stubGlobal('chrome', { runtime: { id: 'test', sendMessage, getURL: (path: string) => path } });
  const container = document.createElement('div');
  const root = createRoot(container);
  const onClose = vi.fn();
  const platform = { ...chatGptAdapter, readComposer: () => 'Plan a team meeting.' };
  try {
    await act(() => Promise.resolve().then(() => root.render(
      <AnalysisCard autoAnalyze platform={platform} onClose={onClose} />,
    )));
    await vi.waitFor(async () => {
      await act(() => new Promise<void>((resolve) => window.setTimeout(resolve, 50)));
      expect(container.querySelector('[role="alert"]')?.textContent).toContain('Analysis timed out');
    }, { timeout: 3_000, interval: 5 });
    const dismiss = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Dismiss');
    await act(() => Promise.resolve().then(() => dismiss?.click()));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledTimes(1);
  } finally {
    await act(() => Promise.resolve().then(() => root.unmount()));
    vi.unstubAllGlobals();
  }
});
