import { beforeEach, describe, expect, it } from 'vitest';
import { readChatGptComposerPrompt, replaceChatGptComposerPrompt } from './readComposerPrompt';

describe('replaceChatGptComposerPrompt', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('replaces textarea text and leaves the caret at the end', () => {
    const composer = document.createElement('textarea');
    composer.id = 'prompt-textarea';
    composer.getBoundingClientRect = () => new DOMRect(0, 0, 240, 36);
    composer.value = 'Old prompt';
    document.body.append(composer);

    const didReplace = replaceChatGptComposerPrompt('Improved prompt');

    expect(didReplace).toBe(true);
    expect(composer.value).toBe('Improved prompt');
    expect(composer.selectionStart).toBe('Improved prompt'.length);
    expect(document.activeElement).toBe(composer);
  });

  it('ignores a hidden textarea when a visible editor owns the draft', () => {
    document.body.innerHTML = `
      <form>
        <textarea id="prompt-textarea" hidden>Stale draft</textarea>
        <div data-testid="composer-text-input" contenteditable="true">Visible draft</div>
      </form>
    `;
    const editor = document.querySelector<HTMLElement>('[data-testid="composer-text-input"]')!;
    editor.getBoundingClientRect = () => new DOMRect(0, 0, 240, 36);

    expect(readChatGptComposerPrompt()).toBe('Visible draft');
    expect(replaceChatGptComposerPrompt('Updated draft')).toBe(true);
    expect(editor.textContent).toBe('Updated draft');
    expect(document.querySelector('textarea')?.value).toBe('Stale draft');
  });
});
