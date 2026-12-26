import type { ActivePlatformAdapter, ConversationMessage } from '../adapters/types';
import { isVisibleElement, readElementText, replaceElementText, uniqueVisibleElements } from '../adapters/dom';

export const CHATGPT_COMPOSER_SELECTORS = [
  '#prompt-textarea',
  '[data-testid="composer-text-input"]',
  'textarea[placeholder*="Message"]',
  'div[contenteditable="true"][data-virtualkeyboard="true"]',
  '[contenteditable="true"][role="textbox"]',
  '.ProseMirror[contenteditable="true"]',
] as const;

const SEND_BUTTON_SELECTORS = [
  '#composer-submit-button',
  'button[data-testid*="send" i]',
  'button[aria-label^="send" i]',
  'button[title^="send" i]',
  'button[type="submit"]',
] as const;

const MICROPHONE_BUTTON_SELECTORS = [
  'button[data-testid="composer-speech-button"]',
  'button[data-testid*="microphone" i]',
  'button[data-testid*="dictat" i]',
  'button[aria-label*="dictat" i]',
  'button[title*="dictat" i]',
  'button[aria-label*="microphone" i]',
  'button[aria-label="Voice input" i]',
] as const;

const VOICE_BUTTON_SELECTORS = [
  'button[data-testid="voice-mode-button"]',
  'button[aria-label*="voice mode" i]',
] as const;

function queryComposerCandidates(): HTMLElement[] {
  return uniqueVisibleElements(
    CHATGPT_COMPOSER_SELECTORS.flatMap((selector) => Array.from(document.querySelectorAll<HTMLElement>(selector))),
  ).filter((element) => {
    const editable = element instanceof HTMLTextAreaElement
      ? !element.disabled && !element.readOnly
      : element.getAttribute('contenteditable') === 'true' || element.getAttribute('contenteditable') === 'plaintext-only';
    return editable && isVisibleElement(element);
  });
}

function pickBottomRightButton(buttons: HTMLElement[]): HTMLElement | null {
  return buttons
    .filter(isVisibleElement)
    .map((button) => ({ button, rect: button.getBoundingClientRect() }))
    .sort((a, b) => b.rect.top - a.rect.top || b.rect.left - a.rect.left)[0]?.button ?? null;
}

function composerScopes(composer: HTMLElement | null): HTMLElement[] {
  const scopes: HTMLElement[] = [];
  for (let scope = composer?.parentElement; scope && scopes.length < 10; scope = scope.parentElement) {
    if (scope.matches('main, [role="main"], body, html')) break;
    scopes.push(scope);
    if (scope.id === 'thread-bottom-container') break;
  }
  return scopes;
}

function findActionButton(scopes: HTMLElement[], selectors: readonly string[]): HTMLElement | null {
  const selector = selectors.join(',');
  for (const scope of scopes) {
    const button = pickBottomRightButton([...scope.querySelectorAll<HTMLElement>(selector)]);
    if (button) return button;
  }
  return null;
}

function findTrailingIconPair(composer: HTMLElement, scopes: HTMLElement[]) {
  const editor = composer.getBoundingClientRect();
  for (const scope of scopes) {
    const icons = [...scope.querySelectorAll<HTMLElement>('button, [role="button"]')]
      .filter((button) => isVisibleElement(button)
        && Boolean(composer.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING))
      .map((button) => ({ button, rect: button.getBoundingClientRect() }))
      .filter(({ rect }) => {
        const centerY = rect.top + rect.height / 2;
        return rect.width <= rect.height + 12 && rect.left >= editor.left + editor.width / 2
          && centerY >= editor.top && centerY <= editor.bottom + 64;
      })
      .sort((a, b) => b.rect.left - a.rect.left);

    const [last, previous] = icons;
    if (!last || !previous) continue;
    const centerYDifference = Math.abs(last.rect.top + last.rect.height / 2 - previous.rect.top - previous.rect.height / 2);
    // The gap includes the launcher once it has been inserted between the controls.
    if (centerYDifference <= 8 && last.rect.left >= previous.rect.right - 2 && last.rect.left - previous.rect.right <= 96) {
      return { end: last.button, microphone: previous.button };
    }
  }
  return null;
}

function getToolbarAnchor(composer: HTMLElement, end: HTMLElement, microphone: HTMLElement | null): HTMLElement {
  if (microphone && (microphone.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    for (let branch = end; branch.parentElement && !branch.parentElement.contains(composer); branch = branch.parentElement) {
      if (branch.parentElement.contains(microphone)) return branch;
    }
  }
  return end;
}

export const chatGptAdapter: ActivePlatformAdapter = {
  id: 'chatgpt',
  platformName: 'ChatGPT',
  backendPlatform: 'chatgpt',
  communicationStyle: 'Conversational assistant prompt with review-before-send composer behavior.',
  labels: {
    emptyTitle: 'Start typing in ChatGPT.',
    emptyDescription: 'ProPaar will analyze your thinking before you send.',
    analyzeAction: 'Analyze prompt',
    analysisCompleteTitle: 'Your improved prompt is ready.',
    goalCaption: 'The real objective behind the prompt.',
    thinkingCaption: 'These assumptions may affect the quality of the response.',
    recommendationsCaption: 'The most useful next changes for this prompt.',
    whatChangedCaption: 'The most important upgrades added to the final prompt.',
    finalCardLabel: 'Final Prompt',
    finalCardCaption: 'A clearer version, ready to use.',
    replaceAction: 'Replace Prompt',
    replacedAction: 'Replaced',
    successToast: 'Prompt Improved Successfully',
  },
  matches: (location) => location.hostname === 'chatgpt.com' || location.hostname.endsWith('.chatgpt.com'),
  getComposerCandidates: queryComposerCandidates,
  readComposer(): string {
    const [composer] = queryComposerCandidates();
    return composer ? readElementText(composer).replace(/\u200B/g, '').trim() : '';
  },
  readConversationHistory(): ConversationMessage[] {
    return Array.from(document.querySelectorAll<HTMLElement>('[data-message-author-role="user"], [data-message-author-role="assistant"]'))
      .map((element) => ({
        role: element.getAttribute('data-message-author-role') as ConversationMessage['role'],
        content: readElementText(element).replace(/\u200B/g, '').trim().slice(0, 1000),
      }))
      .filter(({ content }) => content.length > 0)
      .slice(-6);
  },
  replaceComposer(text: string): boolean {
    const [composer] = queryComposerCandidates();
    if (!composer) return false;

    return replaceElementText(composer, text);
  },
  getPrimaryActionButton: (composer) => findActionButton(composerScopes(composer), SEND_BUTTON_SELECTORS),
  getSecondaryActionButton: (composer) => findActionButton(composerScopes(composer), MICROPHONE_BUTTON_SELECTORS),
  getAnchorElement(composer: HTMLElement | null): HTMLElement | null {
    if (!composer?.isConnected) return null;
    const scopes = composerScopes(composer);
    const end = findActionButton(scopes, SEND_BUTTON_SELECTORS) ?? findActionButton(scopes, VOICE_BUTTON_SELECTORS);
    const microphone = end && findActionButton(scopes, MICROPHONE_BUTTON_SELECTORS);
    if (end && microphone) return getToolbarAnchor(composer, end, microphone);

    const pair = findTrailingIconPair(composer, scopes);
    if (pair && (!end || pair.end === end)) return getToolbarAnchor(composer, pair.end, pair.microphone);
    return end;
  },
  getComposerContainer(composer: HTMLElement | null): HTMLElement | null {
    if (!composer) return null;
    const anchor = this.getAnchorElement?.(composer);
    return anchor?.parentElement ?? composer.closest('form') ?? composer.parentElement;
  },
};


