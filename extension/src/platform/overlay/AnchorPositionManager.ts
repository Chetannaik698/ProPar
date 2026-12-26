import { getActivePlatformAdapter } from '../adapters/registry';

export interface AnchorPoint {
  top: number;
  left: number;
}

export interface AnchorPositionManagerOptions {
  resolveAnchor?: () => HTMLElement | null;
  resolveContainer?: () => HTMLElement | null;
  onChange?: (snapshot: { anchorRect: DOMRect | null; containerRect: DOMRect | null; position: AnchorPoint | null }) => void;
}

export class AnchorPositionManager {
  private anchor: HTMLElement | null = null;
  private container: HTMLElement | null = null;
  private hostElement: HTMLElement | null = null;
  private portalElement: HTMLElement | null = null;
  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private listeners = new Set<() => void>();
  private scheduledFrame: number | null = null;
  private lastPosition: AnchorPoint | null = null;

  constructor(private readonly options: AnchorPositionManagerOptions = {}) {}

  connect(): () => void {
    this.resolveElements();
    this.startObserving();
    this.sync('connect');

    return () => {
      this.destroy();
      this.listeners.clear();
    };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    listener();
    return () => this.listeners.delete(listener);
  }

  getHostElement(): HTMLElement | null {
    return this.hostElement;
  }

  getPortalElement(): HTMLElement | null {
    return this.portalElement;
  }

  getAnchorElement(): HTMLElement | null {
    return this.anchor;
  }

  getContainerElement(): HTMLElement | null {
    return this.container;
  }

  refresh(reason = 'refresh'): void {
    this.scheduleSync(reason);
  }

  getAnchorRect(): DOMRect | null {
    return this.anchor?.getBoundingClientRect() ?? null;
  }

  getContainerRect(): DOMRect | null {
    return this.container?.getBoundingClientRect() ?? null;
  }

  getRelativePosition(): AnchorPoint | null {
    const anchorRect = this.getAnchorRect();
    const containerRect = this.getContainerRect();

    if (!anchorRect || !containerRect) return null;

    return {
      top: anchorRect.top - containerRect.top,
      left: anchorRect.left - containerRect.left,
    };
  }

  private resolveElements(): void {
    try {
      const adapter = getActivePlatformAdapter();
      console.debug('[ProPaar][Anchor] resolveElements for platform:', adapter.id);

      let nextAnchor = this.options.resolveAnchor?.() ?? null;
      let nextContainer = this.options.resolveContainer?.() ?? null;
      let nextComposer: HTMLElement | null = null;
      console.debug('[ProPaar][Anchor] Options resolution - nextAnchor:', nextAnchor, 'nextContainer:', nextContainer);

      // Fallback to platform adapter detection if constructor options did not resolve
      if (!nextAnchor) {
        nextComposer = adapter.getComposerCandidates()[0] ?? null;
        console.debug('[ProPaar][Anchor] Fallback check - nextComposer:', nextComposer);
        if (nextComposer) {
          nextAnchor = adapter.getAnchorElement?.(nextComposer) ?? null;
          console.debug('[ProPaar][Anchor] Fallback check - nextAnchor:', nextAnchor);
          if (!nextContainer) {
            nextContainer = nextAnchor?.parentElement ?? adapter.getComposerContainer?.(nextComposer) ?? null;
            console.debug('[ProPaar][Anchor] Fallback check - nextContainer:', nextContainer);
          }
        }
      }


      // Resolve the direct subelement wrapper of the horizontal actions toolbar
      // ChatGPT, LinkedIn, and Gmail adapters resolve their own toolbar anchors.
      if (nextAnchor && adapter.id !== 'chatgpt' && adapter.id !== 'linkedin' && adapter.id !== 'gmail') {
        nextAnchor = this.findToolbarSubelement(nextAnchor);
      }

      // Ensure that container is the immediate parent of the anchor for inline sibling insertion
      if (nextAnchor && nextAnchor.parentElement) {
        nextContainer = nextAnchor.parentElement;
      }

      console.debug('[ProPaar][Anchor] Final resolved - nextAnchor:', nextAnchor, 'nextContainer:', nextContainer);

      let changed = false;
      if (nextAnchor !== this.anchor) {
        this.anchor = nextAnchor;
        changed = true;
      }
      if (nextContainer !== this.container) {
        this.container = nextContainer;
        changed = true;
      }

      if (changed) {
        this.updateObservers();
      }

      if (this.anchor && this.container) {
        this.ensureHost();
      } else if (adapter.id === 'chatgpt') {
        this.ensureHost(nextComposer?.getBoundingClientRect() ?? null);
      } else {
        console.debug('[ProPaar][Anchor] Missing anchor or container. Removing host if attached.');
        if (this.hostElement && this.hostElement.parentElement) {
          this.hostElement.parentElement.removeChild(this.hostElement);
        }
      }
    } catch (err) {
      console.error('[ProPaar][Anchor] Errors:', err);
    }
  }

  private ensureHost(composerRect: DOMRect | null = null): void {
    if (!this.hostElement) {
      console.debug('[ProPaar][Anchor] Creating hostElement element');
      this.hostElement = document.createElement('div');
      this.hostElement.setAttribute('data-propaar-anchor-host', '');
      this.hostElement.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        flex: 0 0 auto;
        vertical-align: middle;
        position: relative;
        pointer-events: auto;
        z-index: 2147483647;
      `;

      const shadowRoot = this.hostElement.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        :host {
          all: initial;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
        }
        #propaar-anchor-portal {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          pointer-events: auto;
          position: relative;
        }
        .propaar-icon {
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          width: 36px !important;
          height: 36px !important;
          border: none !important;
          border-radius: 50% !important;
          background: transparent !important;
          color: inherit !important;
          cursor: pointer !important;
          padding: 0 !important;
          margin: 0 !important;
          box-shadow: none !important;
          outline: none !important;
          pointer-events: auto !important;
          transition: background-color 0.15s ease, transform 0.15s ease !important;
        }
        .propaar-icon:hover {
          background: rgba(125, 125, 125, 0.18) !important;
        }
        :host([data-propaar-floating]) .propaar-icon {
          background: #f5f5f5 !important;
          border: 1px solid #d4d4d4 !important;
        }
        :host([data-propaar-floating]) .propaar-icon[data-theme="dark"] {
          background: #262626 !important;
          border-color: #555 !important;
        }
        .propaar-icon:focus-visible {
          outline: 2px solid #0b57d0 !important;
          outline-offset: 2px !important;
        }
        .propaar-icon img,
        .propaar-icon svg {
          display: block !important;
          width: 20px !important;
          height: 20px !important;
          max-width: 20px !important;
          max-height: 20px !important;
          object-fit: contain !important;
        }
      `;
      this.portalElement = document.createElement('div');
      this.portalElement.id = 'propaar-anchor-portal';
      shadowRoot.append(style, this.portalElement);
    }

    if (!this.container || !this.anchor) {
      this.hostElement.setAttribute('data-propaar-floating', '');
      const left = composerRect ? composerRect.right - 36 : window.innerWidth - 52;
      const top = composerRect ? composerRect.top - 44 : window.innerHeight - 120;
      this.hostElement.style.setProperty('position', 'fixed', 'important');
      this.hostElement.style.setProperty('left', `${Math.max(8, Math.min(left, window.innerWidth - 44))}px`, 'important');
      this.hostElement.style.setProperty('top', `${Math.max(8, Math.min(top, window.innerHeight - 44))}px`, 'important');
      this.hostElement.style.setProperty('display', 'inline-flex', 'important');
      this.hostElement.style.removeProperty('margin-left');
      this.hostElement.style.removeProperty('margin-right');
      if (this.hostElement.parentElement !== document.body) document.body.append(this.hostElement);
      return;
    }

    if (this.hostElement.hasAttribute('data-propaar-floating')) {
      this.hostElement.removeAttribute('data-propaar-floating');
      this.hostElement.style.removeProperty('left');
      this.hostElement.style.removeProperty('top');
    }

    // Unwrap any leftover stack wrappers if present
    const existingStack = this.container.querySelector('[data-propaar-send-stack]');
    if (existingStack && existingStack.parentElement) {
      while (existingStack.firstChild) {
        existingStack.parentElement.insertBefore(existingStack.firstChild, existingStack);
      }
      existingStack.parentElement.removeChild(existingStack);
    }

    this.hostElement.style.setProperty('position', 'relative');
    this.hostElement.style.setProperty('align-self', 'center');

    // Insert as inline sibling directly before the anchor button
    if (this.hostElement.parentElement !== this.container || this.hostElement.nextElementSibling !== this.anchor) {
      console.debug('[ProPaar][Anchor] Inserting hostElement before anchor into container');
      this.container.insertBefore(this.hostElement, this.anchor);
    }
  }

  private startObserving(): void {
    this.stopObserving();

    // 1. Observe general body changes to dynamically mount when composer/anchor is created or swapped
    this.mutationObserver = new MutationObserver((mutations) => {
      const hasExternalMutation = mutations.some((m) => {
        const target = m.target as HTMLElement;
        if (this.hostElement && (target === this.hostElement || this.hostElement.contains(target))) {
          return false;
        }
        const rootEl = document.getElementById('propaar-extension-root');
        if (rootEl && (target === rootEl || rootEl.contains(target))) {
          return false;
        }
        return true;
      });
      if (hasExternalMutation) {
        this.scheduleSync('mutation');
      }
    });
    this.mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'disabled', 'hidden', 'data-testid', 'aria-label'],
    });

    // 2. Element specific observers
    this.resizeObserver = new ResizeObserver(() => this.scheduleSync('resize'));
    this.updateObservers();

    if (getActivePlatformAdapter().id === 'chatgpt') {
      document.addEventListener('input', this.handleChatGptInput, true);
    }
    window.addEventListener('resize', this.handleWindowChange, { passive: true });
    window.addEventListener('scroll', this.handleWindowChange, { capture: true, passive: true });
    window.addEventListener('propaar:platform-recover', this.handleWindowChange);
  }

  private updateObservers(): void {
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();

    if (this.resizeObserver) {
      if (this.container) this.resizeObserver.observe(this.container);
      if (this.anchor) this.resizeObserver.observe(this.anchor);
    }

    if (this.anchor) {
      this.intersectionObserver = new IntersectionObserver(() => this.scheduleSync('intersection'), {
        root: null,
        threshold: [0, 0.25, 0.5, 0.75, 1],
      });
      this.intersectionObserver.observe(this.anchor);
    }
  }

  private stopObserving(): void {
    this.mutationObserver?.disconnect();
    this.mutationObserver = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    document.removeEventListener('input', this.handleChatGptInput, true);
    window.removeEventListener('resize', this.handleWindowChange);
    window.removeEventListener('scroll', this.handleWindowChange, { capture: true });
    window.removeEventListener('propar:platform-recover', this.handleWindowChange);

    if (this.scheduledFrame !== null) {
      window.cancelAnimationFrame(this.scheduledFrame);
      this.scheduledFrame = null;
    }
  }

  private destroy(): void {
    this.stopObserving();
    if (this.hostElement && this.hostElement.parentElement) {
      this.hostElement.parentElement.removeChild(this.hostElement);
    }
    this.hostElement = null;
    this.portalElement = null;
    this.anchor = null;
    this.container = null;
  }

  private readonly handleWindowChange = (): void => {
    this.scheduleSync('window');
  };

  private readonly handleChatGptInput = (event: Event): void => {
    if (event.target instanceof Node && getActivePlatformAdapter().getComposerCandidates()[0]?.contains(event.target)) {
      this.scheduleSync('input');
    }
  };

  private scheduleSync(reason: string): void {
    if (this.scheduledFrame !== null) return;

    this.scheduledFrame = window.requestAnimationFrame(() => {
      this.scheduledFrame = null;
      this.sync(reason);
    });
  }

  private sync(reason = 'sync'): void {
    void reason;
    this.resolveElements();

    if (this.anchor && this.container && this.hostElement) {
      const adapter = getActivePlatformAdapter();
      const isFlowPlatform =
        adapter.id === 'chatgpt' ||
        adapter.id === 'gemini' ||
        adapter.id === 'claude' ||
        adapter.id === 'linkedin' ||
        adapter.id === 'perplexity' ||
        adapter.id === 'gmail';

      if (isFlowPlatform) {
        const showLauncher = adapter.id === 'chatgpt' || adapter.readComposer().trim().length > 0;

        if (!showLauncher) {
          this.hostElement.style.setProperty('display', 'none', 'important');
          return;
        }

        // Relative inline-flex layout for all flow platforms to sit naturally in toolbar
        if (this.hostElement.style.position !== 'relative') {
          this.hostElement.style.position = 'relative';
        }
        if (this.hostElement.style.top !== '') {
          this.hostElement.style.top = '';
        }
        if (this.hostElement.style.left !== '') {
          this.hostElement.style.left = '';
        }

        if (adapter.id === 'claude') {
          if (this.container) {
            this.container.style.setProperty('display', 'flex', 'important');
            this.container.style.setProperty('align-items', 'center', 'important');
            this.container.style.setProperty('gap', '10px', 'important');
            this.container.style.removeProperty('justify-content');
          }
          this.hostElement.style.setProperty('margin-left', '6px', 'important');
          this.hostElement.style.setProperty('margin-right', '0', 'important');
          this.hostElement.style.setProperty('align-self', 'center', 'important');
          this.hostElement.style.setProperty('flex-shrink', '0', 'important');
          this.hostElement.style.setProperty('display', 'inline-flex', 'important');

          const composerCandidates = adapter.getComposerCandidates();
          const secondary = adapter.getSecondaryActionButton?.(composerCandidates[0] ?? null);
          if (secondary) {
            secondary.style.setProperty('margin', '0', 'important');
            secondary.style.setProperty('align-self', 'center', 'important');
          }
          if (this.anchor) {
            this.anchor.style.setProperty('margin', '0', 'important');
            this.anchor.style.setProperty('align-self', 'center', 'important');
          }
        } else {
          let marginLeft = '6px';
          let marginRight = '6px';
          if (adapter.id === 'gemini') {
            marginLeft = '6px';
            marginRight = '6px';
          } else if (adapter.id === 'chatgpt' || adapter.id === 'perplexity') {
            marginLeft = '4px';
            marginRight = '4px';
          } else if (adapter.id === 'linkedin' || adapter.id === 'gmail') {
            marginLeft = '6px';
            marginRight = '6px';
          }

          this.hostElement.style.setProperty('margin-left', marginLeft, 'important');
          this.hostElement.style.setProperty('margin-right', marginRight, 'important');

          // Ensure hostElement stays perfectly aligned in serial flow and stays visible
          this.hostElement.style.setProperty('align-self', 'center');
          this.hostElement.style.setProperty('flex-shrink', '0');
          this.hostElement.style.setProperty('display', 'inline-flex', 'important');
        }
      }

      if (isFlowPlatform && adapter.id !== 'chatgpt') {
        return;
      }
    }

    this.emitPosition();
  }

  private emitPosition(): void {
    const position = this.getRelativePosition();
    if (position && (this.lastPosition?.top !== position.top || this.lastPosition?.left !== position.left)) {
      this.lastPosition = position;
    }

    const payload = {
      anchorRect: this.getAnchorRect(),
      containerRect: this.getContainerRect(),
      position,
    };

    this.options.onChange?.(payload);
    this.listeners.forEach((listener) => listener());
  }

  private isElementVisible(el: HTMLElement): boolean {
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  private findToolbarSubelement(element: HTMLElement): HTMLElement {
    let current = element;
    while (current.parentElement) {
      const parent = current.parentElement;
      
      // Stop traversing up if we reach the form or body
      if (parent.tagName === 'FORM' || parent.tagName === 'BODY' || parent.getAttribute('role') === 'presentation') {
        break;
      }
      
      const buttons = parent.querySelectorAll('button, [role="button"], g-icon-button, [aria-haspopup="true"]');
      const visibleButtons = Array.from(buttons).filter((el) => {
        if (!(el instanceof HTMLElement)) return false;
        return this.isElementVisible(el);
      });
      
      if (visibleButtons.length > 1) {
        return current;
      }
      current = parent;
    }
    return element;
  }
}


