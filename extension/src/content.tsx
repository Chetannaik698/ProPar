import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ProPaarExtension } from './app/ProPaarExtension';
import { platformDetector, usesReviewBar } from './platform/adapters/registry';
import styles from './styles/index.css?inline';

function mount(): void {
  // Announce extension presence to host webpage (ProParUI)
  const announce = () => window.postMessage({ type: 'PROPAR_EXTENSION_INSTALLED', version: chrome.runtime.getManifest().version }, window.location.origin);
  announce();
  window.addEventListener('message', (event) => {
    const data: unknown = event.data;
    if (event.source === window && typeof data === 'object' && data !== null && 'type' in data && data.type === 'PROPAR_EXTENSION_PING') {
      announce();
    }
  });

  const platform = platformDetector.detect();
  if (!platform) return;

  if (document.getElementById('propaar-extension-root')) {
    console.debug('[ProPaar] Content script already mounted');
    return;
  }

  // Mount ProPaar extension to document body
  // The extension uses an overlay architecture and does NOT modify ChatGPT's DOM
  const rootElement = document.createElement('div');
  rootElement.id = 'propaar-extension-root';
  rootElement.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 2147483647;
  `;
  document.body.appendChild(rootElement);

  if (!usesReviewBar(platform.id)) addInlineIconStyles();

  mountOverlay(rootElement);
}

function addInlineIconStyles(): void {
  const globalStyle = document.createElement('style');
  globalStyle.id = 'propaar-extension-global-styles';
  globalStyle.textContent = `
    .propaar-popup,
    .analysis-shell,
    .analysis-shell-body,
    .propaar-icon {
      pointer-events: auto !important;
    }
    .propaar-icon {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      outline: none !important;
    }
    .propaar-icon:hover {
      background: rgba(0, 0, 0, 0.06) !important;
    }
    [data-theme="dark"] .propaar-icon:hover {
      background: rgba(255, 255, 255, 0.12) !important;
    }

    /* Inline flex anchor host styles for single horizontal row alignment */
    [data-propaar-anchor-host] {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 36px !important;
      height: 36px !important;
      flex: 0 0 auto !important;
      flex-shrink: 0 !important;
      position: relative !important;
      top: 0 !important;
      left: 0 !important;
      vertical-align: middle !important;
      align-self: center !important;
      pointer-events: auto !important;
      z-index: 2147483647 !important;
    }
    [data-propaar-anchor-host] .propaar-icon {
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
      transition: background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), transform 0.15s ease !important;
    }
    [data-propaar-anchor-host] .propaar-icon:hover {
      background: rgba(125, 125, 125, 0.18) !important;
    }
    [data-propaar-anchor-host] .propaar-icon img {
      width: 20px !important;
      height: 20px !important;
      max-width: 20px !important;
      max-height: 20px !important;
      display: block !important;
      object-fit: contain !important;
    }
    [data-propaar-anchor-host] .propaar-icon:focus-visible {
      outline: 2px solid #0b57d0 !important;
      outline-offset: 2px !important;
    }
  `;
  document.head.appendChild(globalStyle);
}

function mountOverlay(rootElement: HTMLElement): void {
  const shadowRoot = rootElement.attachShadow({ mode: 'open' });

  // Expose isContentEditable and closest overrides on host element to prevent host page scripts from focus-redirecting keyboard events
  Object.defineProperty(rootElement, 'isContentEditable', {
    get() {
      const active = shadowRoot.activeElement;
      return Boolean(
        active &&
          (active.tagName === 'INPUT' ||
            active.tagName === 'TEXTAREA' ||
            (active as HTMLElement).isContentEditable)
      );
    },
    configurable: true,
    enumerable: true,
  });

  const originalClosest = rootElement.closest ? rootElement.closest.bind(rootElement) : null;
  rootElement.closest = function (selector: string) {
    const active = shadowRoot.activeElement;
    const isEditingInShadow = Boolean(
      active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          (active as HTMLElement).isContentEditable)
    );
    if (
      isEditingInShadow &&
      typeof selector === 'string' &&
      (selector.includes('contenteditable') ||
        selector.includes('textarea') ||
        selector.includes('input') ||
        selector.includes('[contenteditable]'))
    ) {
      return rootElement;
    }
    return originalClosest ? originalClosest(selector) : null;
  };

  // Stop keyboard events from bubbling past shadowRoot to the host document/window
  // This allows React inside shadowRoot to process all input/change events first,
  // while preventing global hotkey listeners on host pages (e.g. Claude) from stealing focus.
  const stopOuterPropagation = (e: Event) => {
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') {
      e.stopImmediatePropagation();
    }
  };

  shadowRoot.addEventListener('keydown', stopOuterPropagation, false);
  shadowRoot.addEventListener('keyup', stopOuterPropagation, false);
  shadowRoot.addEventListener('keypress', stopOuterPropagation, false);

  const style = document.createElement('style');
  style.textContent = styles;
  const root = document.createElement('div');
  shadowRoot.append(style, root);

  createRoot(root).render(
    <StrictMode>
      <ProPaarExtension />
    </StrictMode>,
  );
}

console.log('[ProPaar] Content script loaded on URL:', window.location.href);

// Mount when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount);
} else {
  mount();
}
