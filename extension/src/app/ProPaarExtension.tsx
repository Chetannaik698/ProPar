import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ProPaarIcon } from '../features/overlay/components/ProPaarIcon';
import { ProPaarPopup } from '../features/overlay/components/ProPaarPopup';
import { OverlayManager, type PopupPosition } from '../platform/overlay/OverlayManager';
import { getActivePlatformAdapter } from '../platform/adapters/registry';

type IconPosition = { top: number; left: number };

function near(first: number | undefined, second: number | undefined): boolean {
  if (first === undefined || second === undefined) return first === second;
  return Math.abs(first - second) < 0.5;
}

function samePosition(first: PopupPosition | null, second: PopupPosition): boolean {
  return first !== null && near(first.top, second.top) && near(first.bottom, second.bottom)
    && near(first.left, second.left) && near(first.width, second.width);
}

export function ProPaarExtension() {
  const [overlay] = useState(() => new OverlayManager());
  const popupHeightRef = useRef(0);
  const [composer, setComposer] = useState<HTMLElement | null>(null);
  const [popupComposer, setPopupComposer] = useState<HTMLElement | null>(null);
  const [iconPosition, setIconPosition] = useState<IconPosition | null>(null);
  const [popupPosition, setPopupPosition] = useState<PopupPosition | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);
  const platform = getActivePlatformAdapter();
  const isPopupOpen = popupComposer !== null && popupComposer === composer;

  useEffect(() => {
    overlay.mount();

    const sync = () => {
      const nextComposer = overlay.getComposerElement();
      setComposer(nextComposer);
      setPopupComposer((current) => current === nextComposer ? current : null);
      setPortalElement(overlay.getPortalElement());
      const position = overlay.getIconPosition();
      setIconPosition((previous) => previous && position && near(previous.top, position.top) && near(previous.left, position.left)
        ? previous : position);
      setIsDark(overlay.getThemeState().isDark);
    };

    sync();
    const unsubscribe = overlay.subscribeToUpdates(sync);
    const handleMessage = (message: unknown) => {
      if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'PROPAR_TOGGLE_POPUP') {
        const activeComposer = overlay.getComposerElement();
        if (activeComposer) setPopupComposer((current) => current === activeComposer ? null : activeComposer);
      }
    };

    if (typeof chrome !== 'undefined') chrome.runtime?.onMessage?.addListener(handleMessage);

    return () => {
      if (typeof chrome !== 'undefined') chrome.runtime?.onMessage?.removeListener(handleMessage);
      unsubscribe();
      overlay.unmount();
    };
  }, [overlay]);

  useEffect(() => {
    if (!isPopupOpen || !iconPosition) {
      popupHeightRef.current = 0;
      setPopupPosition(null);
      return;
    }

    const height = popupHeightRef.current || Math.min(window.innerHeight * 0.8, 360);
    const position = overlay.getPopupPosition(iconPosition.top, iconPosition.left, height);
    setPopupPosition((previous) => samePosition(previous, position) ? previous : position);
  }, [iconPosition, isPopupOpen, overlay]);

  const handlePopupMeasure = useCallback((height: number) => {
    if (!iconPosition || !isPopupOpen || height <= 0) return;
    if (Math.abs(height - popupHeightRef.current) < 4) return;

    popupHeightRef.current = height;
    const position = overlay.getPopupPosition(iconPosition.top, iconPosition.left, height);
    setPopupPosition((previous) => samePosition(previous, position) ? previous : position);
  }, [iconPosition, isPopupOpen, overlay]);

  if (!portalElement || !composer || !iconPosition) return null;

  return (
    <>
      {createPortal(
        <ProPaarIcon
          isDark={isDark}
          isOpen={isPopupOpen}
          onClick={() => setPopupComposer((current) => current === composer ? null : composer)}
        />,
        portalElement,
      )}
      <ProPaarPopup
        composer={composer}
        isOpen={isPopupOpen}
        isDark={isDark}
        onClose={() => setPopupComposer(null)}
        position={popupPosition}
        platform={platform}
        onMeasure={handlePopupMeasure}
      />
    </>
  );
}
