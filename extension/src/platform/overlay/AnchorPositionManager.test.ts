import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchorPositionManager } from './AnchorPositionManager';
import * as registry from '../adapters/registry';
import { chatGptAdapter } from '../chatgpt/adapter';
import { geminiAdapter } from '../gemini/adapter';
import { claudeAdapter } from '../claude/adapter';

class MockResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

class MockIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
function markVisible(element: HTMLElement, width = 160, height = 32): void {
  element.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON: () => ({}),
    });
}

function createComposerText(text: string): HTMLElement {
  const editor = document.createElement('div');
  editor.setAttribute('contenteditable', 'true');
  editor.setAttribute('role', 'textbox');
  editor.setAttribute('aria-label', 'Message prompt');
  editor.textContent = text;
  markVisible(editor, 240, 32);
  return editor;
}

describe('AnchorPositionManager', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'ResizeObserver', {
      writable: true,
      configurable: true,
      value: MockResizeObserver,
    });
    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      configurable: true,
      value: MockIntersectionObserver,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('attaches its host container to the composer scope instead of the viewport', () => {
    const composer = document.createElement('div');
    composer.style.position = 'relative';
    composer.style.width = '320px';
    composer.style.height = '140px';
    composer.style.marginTop = '50px';

    const toolbar = document.createElement('div');
    toolbar.style.position = 'absolute';
    toolbar.style.right = '12px';
    toolbar.style.bottom = '12px';
    toolbar.style.width = '96px';
    toolbar.style.height = '40px';
    composer.appendChild(toolbar);

    document.body.appendChild(composer);

    const manager = new AnchorPositionManager({
      resolveAnchor: () => toolbar,
      resolveContainer: () => composer,
    });

    const cleanup = manager.connect();

    const host = manager.getHostElement();
    const portal = manager.getPortalElement();
    expect(host).not.toBeNull();
    expect(host?.parentElement).toBe(composer);
    expect(host?.shadowRoot).not.toBeNull();
    expect(portal?.getRootNode()).toBe(host?.shadowRoot);
    expect(host?.style.position).toBe('relative');

    cleanup();
  });

  it('positions host container in flow before send button for Gemini with proper spacing', () => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(geminiAdapter);

    const composer = document.createElement('div');
    composer.style.position = 'relative';
    composer.appendChild(createComposerText('Plan a launch'));
    
    const actionRow = document.createElement('div');
    actionRow.style.display = 'flex';
    actionRow.style.alignItems = 'center';

    const micButton = document.createElement('button');
    micButton.setAttribute('aria-label', 'Microphone');
    micButton.style.width = '40px';
    micButton.style.height = '40px';

    const sendButton = document.createElement('button');
    sendButton.setAttribute('aria-label', 'Send message');
    sendButton.style.width = '40px';
    sendButton.style.height = '40px';

    actionRow.append(micButton, sendButton);
    composer.appendChild(actionRow);
    document.body.appendChild(composer);

    const manager = new AnchorPositionManager({
      resolveAnchor: () => sendButton,
      resolveContainer: () => actionRow,
    });

    const cleanup = manager.connect();
    const host = manager.getHostElement();

    expect(host).not.toBeNull();
    expect(manager.getAnchorElement()).toBe(sendButton);
    expect(host?.parentElement).toBe(actionRow);
    expect(host?.nextElementSibling).toBe(sendButton);
    expect(host?.previousElementSibling).toBe(micButton);
    expect(host?.style.position).toBe('relative');
    expect(host?.style.marginLeft).toBe('6px');
    expect(host?.style.marginRight).toBe('6px');

    cleanup();

  });

  it('positions host container in flow between microphone and send button for Claude with proper spacing and visibility', () => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(claudeAdapter);

    const composer = document.createElement('div');
    composer.style.position = 'relative';
    composer.appendChild(createComposerText('Draft the project plan'));

    const actionRow = document.createElement('div');
    actionRow.style.display = 'flex';
    actionRow.style.alignItems = 'center';

    const modelButton = document.createElement('button');
    modelButton.textContent = 'Sonnet 5 Medium';

    const micButton = document.createElement('button');
    micButton.setAttribute('aria-label', 'Use voice input');
    markVisible(micButton, 40, 40);

    const sendButton = document.createElement('button');
    sendButton.setAttribute('aria-label', 'Send prompt');
    markVisible(sendButton, 40, 40);

    actionRow.append(modelButton, micButton, sendButton);
    composer.appendChild(actionRow);
    document.body.appendChild(composer);

    const manager = new AnchorPositionManager({
      resolveAnchor: () => micButton,
      resolveContainer: () => actionRow,
    });

    const cleanup = manager.connect();
    const host = manager.getHostElement();

    expect(host).not.toBeNull();
    expect(host?.parentElement).toBe(actionRow);
    expect(host?.nextElementSibling).toBe(micButton);
    expect(micButton.nextElementSibling).toBe(sendButton);
    expect(actionRow.style.display).toBe('flex');
    expect(actionRow.style.alignItems).toBe('center');
    expect(actionRow.style.gap).toBe('10px');
    expect(host?.style.marginLeft).toBe('6px');
    expect(host?.style.position).toBe('relative');
    expect(host?.style.display).toBe('inline-flex');

    cleanup();

  });

  it('hides the Claude host while the composer is empty', () => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(claudeAdapter);

    const actionRow = document.createElement('div');
    const sendButton = document.createElement('button');
    sendButton.setAttribute('aria-label', 'Send prompt');
    actionRow.appendChild(sendButton);
    document.body.appendChild(actionRow);

    const manager = new AnchorPositionManager({
      resolveAnchor: () => sendButton,
      resolveContainer: () => actionRow,
    });

    const cleanup = manager.connect();
    const host = manager.getHostElement();

    expect(host).not.toBeNull();
    expect(host?.style.display).toBe('none');

    cleanup();

  });

  it('updates the ChatGPT launcher on text input and reattaches when the submit button changes', async () => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(chatGptAdapter);
    document.body.innerHTML = '<form><textarea id="prompt-textarea"></textarea><div class="toolbar"><button id="composer-submit-button" aria-label="Enviar"></button></div></form>';
    const textarea = document.querySelector('textarea')!;
    const firstButton = document.querySelector('button')!;
    markVisible(textarea);
    markVisible(firstButton);
    const onChange = vi.fn();
    const manager = new AnchorPositionManager({ onChange });
    const cleanup = manager.connect();

    try {
      const host = manager.getHostElement();
      expect(host?.nextElementSibling).toBe(firstButton);
      expect(host?.style.display).toBe('inline-flex');

      onChange.mockClear();
      textarea.value = 'Review this draft';
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true }));
      await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
      expect(host?.style.display).toBe('inline-flex');

      const replacement = document.createElement('button');
      replacement.dataset.testid = 'send-button';
      markVisible(replacement);
      firstButton.replaceWith(replacement);
      await vi.waitFor(() => expect(host?.nextElementSibling).toBe(replacement));

      onChange.mockClear();
      textarea.value = '';
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true }));
      await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
      expect(host?.style.display).toBe('inline-flex');
    } finally {
      cleanup();
    }
  });

  it('keeps the same ChatGPT launcher mounted when the composer toolbar disappears', async () => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(chatGptAdapter);
    const manager = new AnchorPositionManager();
    const cleanup = manager.connect();

    try {
      const host = manager.getHostElement();
      expect(host?.parentElement).toBe(document.body);
      expect(host?.style.position).toBe('fixed');

      const form = document.createElement('form');
      form.innerHTML = '<textarea id="prompt-textarea"></textarea><button id="composer-submit-button"></button>';
      const editor = form.querySelector('textarea')!;
      const button = form.querySelector('button')!;
      markVisible(editor);
      markVisible(button);
      document.body.append(form);
      await vi.waitFor(() => expect(host?.nextElementSibling).toBe(button));
      expect(host?.style.position).toBe('relative');

      button.remove();
      await vi.waitFor(() => expect(host?.parentElement).toBe(document.body));
      expect(host?.style.position).toBe('fixed');
      expect(document.querySelectorAll('[data-propaar-anchor-host]')).toHaveLength(1);
    } finally {
      cleanup();
    }
  });

  it.each([true, false])('inserts ProPaar between the microphone and Send when the controls have labels: %s', (labelled) => {
    vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(chatGptAdapter);
    document.body.innerHTML = `
      <main>
        <button data-testid="send-button">Unrelated action</button>
        <section data-composer-surface>
          <form><textarea id="prompt-textarea">Build a library management system</textarea></form>
          <div id="actions" style="display:flex;align-items:center">
            <button id="think" type="button">Think</button>
            <span id="mic-wrap"><button id="mic" type="button" ${labelled ? 'aria-label="Dictate"' : ''}><svg></svg></button></span>
            <span id="send-wrap"><button id="send" type="button" ${labelled ? 'data-testid="send-button"' : ''}><svg></svg></button></span>
          </div>
        </section>
      </main>
    `;
    const positions = {
      'prompt-textarea': new DOMRect(55, 112, 600, 36),
      think: new DOMRect(730, 112, 90, 36),
      mic: new DOMRect(842, 112, 36, 36),
      send: new DOMRect(894, 108, 44, 44),
    };
    for (const [id, rect] of Object.entries(positions)) {
      document.getElementById(id)!.getBoundingClientRect = () => rect;
    }
    const manager = new AnchorPositionManager();
    const cleanup = manager.connect();
    try {
      const host = manager.getHostElement();
      expect(host?.parentElement?.id).toBe('actions');
      expect(host?.previousElementSibling?.id).toBe('mic-wrap');
      expect(host?.nextElementSibling?.id).toBe('send-wrap');
      expect(host?.style.alignSelf).toBe('center');
      expect(host?.hasAttribute('data-propaar-floating')).toBe(false);
    } finally {
      cleanup();
    }
  });
});
