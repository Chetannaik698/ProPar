import { beforeEach, describe, expect, it, vi } from 'vitest';
import manifest from '../../../public/manifest.json';
import { activePlatformAdapters, platformDetector } from './registry';
import { appendComposerContext } from './dom';

const cases = [
  ['chatgpt', 'chatgpt.com', '<div id="prompt-textarea" contenteditable="true">Draft text</div>'],
  ['claude', 'claude.ai', '<div class="ProseMirror" contenteditable="true">Draft text</div>'],
  ['gemini', 'gemini.google.com', '<rich-textarea><div contenteditable="true">Draft text</div></rich-textarea>'],
  ['gmail', 'mail.google.com', '<div aria-label="Message Body" contenteditable="true">Draft text</div>'],
  ['linkedin', 'www.linkedin.com', '<div role="dialog" aria-label="Create a post"><div role="textbox" aria-label="What do you want to talk about?" contenteditable="true">Draft text</div><button>Post</button></div>'],
] as const;

describe('extension platform routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    const rect = new DOMRect(0, 0, 220, 36);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
  });

  it('registers the same platforms as the review fixtures', () => {
    expect(activePlatformAdapters.map(({ id }) => id).sort()).toEqual(cases.map(([id]) => id).sort());
    expect(platformDetector.detect(new URL('https://propaar.netlify.app/') as unknown as Location)).toBeNull();
  });

  it.each(cases)('loads %s and reads and replaces its draft', (id, hostname, markup) => {
    const matchesHost = (pattern: string) => {
      const host = pattern.split('/')[2];
      return host === hostname || (host.startsWith('*.') && (hostname === host.slice(2) || hostname.endsWith(host.slice(1))));
    };
    expect(manifest.content_scripts.some(({ matches }) => matches.some(matchesHost))).toBe(true);
    expect(manifest.web_accessible_resources.some(({ matches }) => matches.some(matchesHost))).toBe(true);

    document.body.innerHTML = markup;
    const adapter = platformDetector.detect({ hostname } as Location);
    expect(adapter?.id).toBe(id);
    expect(adapter?.backendPlatform).toBe(id);
    expect(adapter?.readComposer()).toBe('Draft text');
    expect(adapter?.replaceComposer('Improved text')).toBe(true);
    expect(document.querySelector('[contenteditable]')?.textContent).toBe('Improved text');
  });

  it.each(cases)('appends context to %s without rewriting rich text', (_id, hostname, markup) => {
    document.body.innerHTML = markup;
    const [editor] = platformDetector.detect({ hostname } as Location)!.getComposerCandidates();
    editor.innerHTML = '<strong>Existing draft</strong>';
    const original = editor.firstElementChild;
    const onInput = vi.fn();
    editor.addEventListener('input', onInput);

    expect(appendComposerContext(editor, 'Extra background\nA constraint')).toBe(true);
    expect(editor.firstElementChild).toBe(original);
    expect(editor.innerHTML).toBe('<strong>Existing draft</strong><br><br>Extra background<br>A constraint');
    expect(onInput).toHaveBeenCalledOnce();
  });
});
