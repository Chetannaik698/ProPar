import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchorPositionManager } from './AnchorPositionManager';
import * as registry from '../adapters/registry';

class MockObserver {
  observe(): void {}
  disconnect(): void {}
}

function usePlatform(hostname: string): void {
  const adapter = registry.platformDetector.detect({ hostname } as Location);
  if (!adapter) throw new Error('Unknown fixture platform');
  vi.spyOn(registry, 'getActivePlatformAdapter').mockReturnValue(adapter);
}

describe('AnchorPositionManager', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', MockObserver);
    vi.stubGlobal('IntersectionObserver', MockObserver);
    const rect = new DOMRect(20, 100, 220, 36);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it.each([
    ['chatgpt.com', '<form><div id="prompt-textarea" contenteditable="true"></div><button id="composer-submit-button">Voice</button></form>'],
    ['gemini.google.com', '<form><rich-textarea><div id="editor" contenteditable="true"></div></rich-textarea><button aria-label="Microphone">Mic</button></form>'],
    ['mail.google.com', '<section role="dialog"><div id="editor" g_editable="true" contenteditable="true"></div><div class="toolbar"><button aria-label="Send">Send</button></div></section>'],
    ['claude.ai', '<form><div class="ProseMirror" contenteditable="true"></div><button aria-label="Send message">Send</button></form>'],
  ])('keeps the launcher available in an empty %s composer', (host, markup) => {
    usePlatform(host);
    document.body.innerHTML = markup;
    const manager = new AnchorPositionManager();
    const cleanup = manager.connect();

    expect(manager.getComposerElement()).toBe(document.querySelector('[contenteditable]'));
    expect(manager.getPortalElement()?.getRootNode()).toBe(manager.getHostElement()?.shadowRoot);
    expect(manager.getHostElement()?.isConnected).toBe(true);
    expect(manager.getHostElement()?.style.display).not.toBe('none');
    cleanup();
  });

  it('uses a floating fallback until ChatGPT renders its toolbar, then moves into the toolbar', async () => {
    usePlatform('chatgpt.com');
    document.body.innerHTML = '<form><textarea id="prompt-textarea"></textarea></form>';
    const manager = new AnchorPositionManager();
    const cleanup = manager.connect();
    const launcher = manager.getHostElement();
    expect(launcher?.parentElement).toBe(document.body);
    expect(launcher?.style.position).toBe('fixed');

    const button = document.createElement('button');
    button.id = 'composer-submit-button';
    document.querySelector('form')!.append(button);
    await vi.waitFor(() => expect(launcher?.nextElementSibling).toBe(button));
    expect(launcher?.style.position).toBe('relative');

    document.querySelector('form')!.remove();
    await vi.waitFor(() => expect(manager.getPortalElement()).toBeNull());
    cleanup();
  });
});
