import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gmailAdapter } from './adapter';
import { appendComposerContext } from '../adapters/dom';

describe('gmailAdapter', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 220, 36));
    document.body.innerHTML = '';
  });

  it('keeps the focused inline reply paired with its own send button', () => {
    document.body.innerHTML = `
      <section role="dialog"><div contenteditable="true" aria-label="Message Body"></div><button aria-label="Send">Send</button></section>
      <section id="reply"><div g_editable="true" contenteditable="true" tabindex="0"></div><div class="aoO" role="button">Send</div></section>
    `;
    const reply = document.querySelector<HTMLElement>('#reply [contenteditable]')!;
    reply.focus();
    expect(gmailAdapter.getComposerCandidates()[0]).toBe(reply);
    reply.blur();
    expect(gmailAdapter.getComposerCandidates()[0]).toBe(reply);
    expect(gmailAdapter.getPrimaryActionButton(reply)).toBe(document.querySelector('#reply .aoO'));
    document.querySelector('#reply .aoO')?.remove();
    expect(gmailAdapter.getPrimaryActionButton(reply)).toBeNull();
  });

  it('matches mail.google.com and subdomains', () => {
    const loc1 = { hostname: 'mail.google.com' } as Location;
    const loc2 = { hostname: 'inbox.mail.google.com' } as Location;
    const loc3 = { hostname: 'google.com' } as Location;

    expect(gmailAdapter.matches(loc1)).toBe(true);
    expect(gmailAdapter.matches(loc2)).toBe(true);
    expect(gmailAdapter.matches(loc3)).toBe(false);
  });

  it('reads content from the compose body editor', () => {
    const composer = document.createElement('div');
    composer.setAttribute('aria-label', 'Message Body');
    composer.setAttribute('contenteditable', 'true');
    composer.innerText = 'Hello, this is a draft email.';
    document.body.append(composer);

    expect(gmailAdapter.readComposer()).toBe('Hello, this is a draft email.');
  });

  it('adds context before the signature and quoted mail while preserving their markup', () => {
    document.body.innerHTML = '<div contenteditable="true"><b>Draft</b><div data-smartmail="gmail_signature">Signed</div><blockquote class="gmail_quote">Earlier email</blockquote></div>';
    const editor = document.querySelector<HTMLElement>('[contenteditable]')!;
    const signature = editor.querySelector<HTMLElement>('[data-smartmail]')!;
    const quote = editor.querySelector('.gmail_quote');

    expect(appendComposerContext(editor, 'The vendor needs another day.', signature)).toBe(true);
    expect(editor.innerHTML).toContain('<b>Draft</b><br><br>The vendor needs another day.<br><br>');
    expect(editor.querySelector('[data-smartmail]')).toBe(signature);
    expect(editor.querySelector('.gmail_quote')).toBe(quote);
  });

  it('replaces content, sets subject and formats body when brackets are present', () => {
    const form = document.createElement('form');
    const composer = document.createElement('div');
    composer.setAttribute('aria-label', 'Message Body');
    composer.setAttribute('contenteditable', 'true');

    const subjectInput = document.createElement('input');
    subjectInput.name = 'subjectbox';
    subjectInput.value = '';

    form.append(subjectInput, composer);
    document.body.append(form);

    const emailContent = `[SUBJECT] Project Update
[GREETING] Dear Client,
[BODY] The project is complete.
[CLOSING] Best regards,
[SIGNATURE] Engineering Team`;

    const success = gmailAdapter.replaceComposer(emailContent);

    expect(success).toBe(true);
    expect(subjectInput.value).toBe('Project Update');
    expect(composer.textContent).toContain('Dear Client');
    expect(composer.textContent).toContain('The project is complete.');
    expect(composer.textContent).toContain('Best regards');
    expect(composer.textContent).toContain('Engineering Team');
  });

  it('replaces content directly when no bracket separators are present', () => {
    const composer = document.createElement('div');
    composer.setAttribute('aria-label', 'Message Body');
    composer.setAttribute('contenteditable', 'true');
    document.body.append(composer);

    const success = gmailAdapter.replaceComposer('Just a plain message body');

    expect(success).toBe(true);
    expect(composer.textContent).toBe('Just a plain message body');
  });
});
