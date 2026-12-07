import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ProPaarExtension } from './app/ProPaarExtension';
import { platformDetector } from './platform/adapters/registry';
import styles from './styles/index.css?inline';

function mount(): void {
  // Announce extension presence to host webpage (ProParUI)
  const announce = () => window.postMessage({ type: 'PROPAR_EXTENSION_INSTALLED', version: '0.1.0' }, window.location.origin);
  announce();
  window.addEventListener('message', (event) => {
    const data: unknown = event.data;
    if (event.source === window && typeof data === 'object' && data !== null && 'type' in data && data.type === 'PROPAR_EXTENSION_PING') {
      announce();
    }
  });

  if (!platformDetector.detect()) return;

  if (document.getElementById('propaar-extension-root')) {
    console.debug('[ProPaar] Content script already mounted');
    return;
  }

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
