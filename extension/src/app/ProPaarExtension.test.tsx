import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { AnalysisResponse } from '../features/prompt-analysis/types/analysis';
import * as registry from '../platform/adapters/registry';
import { ProPaarExtension } from './ProPaarExtension';

vi.mock('../features/account/profile', async (importOriginal) => ({
  ...await importOriginal<typeof import('../features/account/profile')>(),
  getProfile: () => Promise.resolve({ name: 'Sam', remaining: 5, total: 5, avatarUrl: 'https://lh3.googleusercontent.com/avatar' }),
}));

class MockObserver {
  observe(): void {}
  disconnect(): void {}
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function runAction(action: () => void) {
  await act(() => Promise.resolve().then(action));
}

it('reviews a ChatGPT draft above the dark bar and applies the result without sending', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', MockObserver);
  vi.stubGlobal('IntersectionObserver', MockObserver);
  const rect = new DOMRect(120, 200, 220, 36);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);

  const original = 'Plan a half hour team meeting for six.';
  const improved = 'Objective\nPlan a 30-minute team meeting for six people.';
  const response: AnalysisResponse = {
    success: true,
    analysis: { intent: 'Plan a meeting', missingContext: [], hiddenAssumptions: [], suggestions: [], improvedPrompt: '## Improved prompt\n' + improved },
    meta: { provider: 'fixture', model: 'fixture', version: 'v1', creditsRemaining: 4 },
  };
  const sendMessage = vi.fn((_message: unknown, respond: (reply: unknown) => void) => {
    respond({ ok: true, data: response });
  });
  const addListener = vi.fn<(handler: (message: unknown) => void) => void>();
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'fixture',
      sendMessage,
      getURL: (path: string) => `chrome-extension://fixture/${path}`,
      onMessage: { addListener, removeListener: vi.fn() },
    },
  });

  document.body.innerHTML = `
    <form><textarea id="prompt-textarea"></textarea><button id="composer-submit-button" type="submit">Enviar</button></form>
    <div id="propaar-extension-root"></div>
  `;
  const textarea = document.querySelector('textarea')!;
  const rootElement = document.getElementById('propaar-extension-root')!;
  const root = createRoot(rootElement);
  const nativeSubmit = vi.fn((event: Event) => event.preventDefault());
  document.querySelector('form')!.addEventListener('submit', nativeSubmit);
  const hostTheme = document.documentElement.getAttribute('data-theme');
  document.documentElement.setAttribute('data-theme', 'dark');

  try {
    await runAction(() => root.render(<ProPaarExtension />));
    const toggle = () => addListener.mock.calls[0][0]({ type: 'PROPAR_TOGGLE_POPUP' });
    expect(document.querySelector('[data-propaar-anchor-host]')).toBeNull();
    expect(rootElement.querySelector('button')).toBeNull();
    await runAction(toggle);
    expect(rootElement.querySelector('.propaar-popup')).toBeNull();
    expect(sendMessage).not.toHaveBeenCalled();

    await act(async () => {
      textarea.value = original;
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true }));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
    const launcher = rootElement.querySelector<HTMLButtonElement>('.propaar-review-bar')!;
    expect(launcher.getAttribute('aria-expanded')).toBe('false');
    expect(launcher.querySelector('img')?.getAttribute('src')).toBe('chrome-extension://fixture/logo-white.png');
    expect(launcher.textContent).toContain('Review prompt');
    expect(launcher.querySelector('kbd')?.textContent).toBe('Alt+P');
    expect(sendMessage).not.toHaveBeenCalled();
    await runAction(() => launcher.click());
    expect(launcher.getAttribute('aria-expanded')).toBe('true');
    const popup = rootElement.querySelector('.propaar-review-dock #propaar-popup');
    expect(popup?.getAttribute('data-theme')).toBe('light');
    expect(popup?.querySelector('img')?.getAttribute('src')).toBe('chrome-extension://fixture/logo.png');
    expect(popup?.querySelector('.propaar-avatar img')?.getAttribute('src')).toBe('https://lh3.googleusercontent.com/avatar');
    expect(popup?.querySelector('.propaar-avatar')?.getAttribute('href')).toMatch(/\/dashboard$/);
    expect(popup?.textContent).toContain('4 credits left');

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'PROPAR_ANALYZE', platform: 'chatgpt', prompt: original }), expect.any(Function));
    expect(sendMessage.mock.calls[0][0]).not.toHaveProperty('history');
    expect(textarea.value).toBe(original);
    const getReplaceButton = () => [...rootElement.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Replace Prompt');
    await vi.waitFor(async () => {
      await act(() => new Promise<void>((resolve) => window.setTimeout(resolve, 50)));
      expect(getReplaceButton()).toBeDefined();
    }, { timeout: 3_000, interval: 5 });
    expect(rootElement.querySelector('.prompt-box')?.textContent).toBe(improved);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const copy = [...rootElement.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Copy');
    await runAction(() => copy?.click());
    expect(writeText).toHaveBeenCalledWith(improved);
    const replace = getReplaceButton();
    await runAction(() => replace?.click());
    expect(textarea.value).toBe(improved);
    expect(nativeSubmit).not.toHaveBeenCalled();
    await act(async () => {
      textarea.value = '';
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true }));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
    expect(rootElement.querySelector('.propaar-review-dock')).toBeNull();
  } finally {
    await runAction(() => root.unmount());
    if (hostTheme === null) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', hostTheme);
    }
  }
}, 15_000);

it.each([
  ['chatgpt.com', '<div id="prompt-textarea" contenteditable="true"></div>'],
  ['claude.ai', '<div class="ProseMirror" contenteditable="true"></div>'],
  ['gemini.google.com', '<rich-textarea><div contenteditable="true"></div></rich-textarea>'],
])('shows one bar on %s without depending on the native toolbar and handles Alt+P', async (hostname, markup) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', MockObserver);
  const adapter = registry.platformDetector.detect({ hostname } as Location)!;
  vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(adapter);
  const addListener = vi.fn<(handler: (message: unknown) => void) => void>();
  const removeListener = vi.fn();
  const sendMessage = vi.fn();
  vi.stubGlobal('chrome', { runtime: { id: 'fixture', sendMessage, onMessage: { addListener, removeListener } } });
  document.body.innerHTML = `<form>${markup}<div id="actions"><button>Send</button></div></form>`;
  const editor = document.querySelector<HTMLElement>('[contenteditable]')!;
  editor.getBoundingClientRect = () => new DOMRect(0, 0, 240, 36);
  const hidden = editor.cloneNode() as HTMLElement;
  hidden.hidden = true;
  hidden.textContent = 'Stale draft';
  editor.before(hidden);
  const search = document.createElement('input');
  search.type = 'search';
  search.value = 'Unrelated query';
  search.getBoundingClientRect = () => new DOMRect(0, 0, 240, 36);
  document.body.prepend(search);
  search.focus();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const shadow = container.attachShadow({ mode: 'open' });
  const root = createRoot(shadow);
  const update = async (change: () => void) => {
    await act(async () => {
      change();
      await Promise.resolve();
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
  };

  try {
    await runAction(() => root.render(<ProPaarExtension />));
    expect(shadow.querySelector('button')).toBeNull();
    await update(() => { editor.textContent = '  \u200B '; });
    expect(shadow.querySelector('button')).toBeNull();
    await update(() => { editor.textContent = 'Check my prompt'; });
    const bar = shadow.querySelector('.propaar-review-bar')!;
    expect(bar.getAttribute('aria-keyshortcuts')).toBe('Alt+P');
    expect(document.querySelector('[data-propaar-anchor-host]')).toBeNull();
    expect(document.querySelector('#actions')?.getAttribute('style')).toBeNull();
    await update(() => document.querySelector('#actions')!.remove());
    expect(shadow.querySelectorAll('.propaar-review-bar')).toHaveLength(1);
    expect(sendMessage).not.toHaveBeenCalled();
    const toggle = () => addListener.mock.calls[0][0]({ type: 'PROPAR_TOGGLE_POPUP' });
    await runAction(toggle);
    await runAction(toggle);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(bar.getAttribute('aria-expanded')).toBe('true');
    expect(shadow.querySelector('[role="dialog"]')).toBeTruthy();
    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ platform: adapter.id, prompt: 'Check my prompt' }), expect.any(Function));
    await runAction(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(bar.getAttribute('aria-expanded')).toBe('false');
    await update(() => editor.remove());
    expect(shadow.querySelector('.propaar-review-dock')).toBeNull();
  } finally {
    await runAction(() => root.unmount());
  }
  expect(removeListener).toHaveBeenCalledWith(addListener.mock.calls[0][0]);
});

it.each([
  ['mail.google.com', '<div aria-label="Message Body" contenteditable="true">An email</div><div id="group"><div role="button" aria-label="Send"></div></div>'],
  ['www.linkedin.com', '<div role="dialog" aria-label="Create a post"><div contenteditable="true" role="textbox" aria-label="What do you want to talk about?">A post</div><button id="group">Post</button></div>'],
])('keeps the inline icon on %s', async (hostname, markup) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', MockObserver);
  vi.stubGlobal('IntersectionObserver', MockObserver);
  const adapter = registry.platformDetector.detect({ hostname } as Location)!;
  vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(adapter);
  const rect = new DOMRect(0, 0, 220, 36);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
  document.body.innerHTML = `<section>${markup}</section><div id="propaar-extension-root"></div>`;
  const root = createRoot(document.getElementById('propaar-extension-root')!);
  try {
    await runAction(() => root.render(<ProPaarExtension />));
    const host = document.querySelector('[data-propaar-anchor-host]');
    expect(host?.nextElementSibling?.id).toBe('group');
    expect(host?.shadowRoot?.querySelector('.propaar-icon')).toBeTruthy();
    expect(document.querySelector('.propaar-review-bar')).toBeNull();
  } finally {
    await runAction(() => root.unmount());
  }
});
