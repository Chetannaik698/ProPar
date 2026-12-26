import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ProPaarIcon } from '../features/overlay/components/ProPaarIcon';
import { ProPaarPopup } from '../features/overlay/components/ProPaarPopup';
import { ReviewBar } from '../features/overlay/components/ReviewBar';
import { OverlayManager, type PopupPosition } from '../platform/overlay/OverlayManager';
import { getActivePlatformAdapter, usesReviewBar } from '../platform/adapters/registry';

type IconPosition = { top: number; left: number };

function isSameIconPosition(first: IconPosition | null, second: IconPosition | null): boolean {
  if (first === second) return true;
  if (!first || !second) return false;
  return Math.abs(first.top - second.top) < 0.5 && Math.abs(first.left - second.left) < 0.5;
}

function isSameOptionalNumber(first: number | undefined, second: number | undefined): boolean {
  if (first === undefined || second === undefined) return first === second;
  return Math.abs(first - second) < 0.5;
}

function isSamePopupPosition(first: PopupPosition | null, second: PopupPosition | null): boolean {
  if (first === second) return true;
  if (!first || !second) return false;
  return (
    isSameOptionalNumber(first.top, second.top) &&
    isSameOptionalNumber(first.bottom, second.bottom) &&
    Math.abs(first.left - second.left) < 0.5 &&
    Math.abs(first.width - second.width) < 0.5
  );
}

export function ProPaarExtension() {
  const [manager] = useState(() => new OverlayManager());
  const platform = getActivePlatformAdapter();
  const showBar = usesReviewBar(platform.id);
  const popupHeightRef = useRef(0);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [iconPosition, setIconPosition] = useState<IconPosition | null>(null);
  const [popupPosition, setPopupPosition] = useState<PopupPosition | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);
  const [hasPromptText, setHasPromptText] = useState(false);

  const closePopup = useCallback(() => {
    setIsPopupOpen(false);
    popupHeightRef.current = 0;
  }, []);

  const syncDraft = useCallback(() => {
    const hasDraft = platform.readComposer().trim().length > 0;
    setHasPromptText(hasDraft);
    if (!hasDraft) {
      closePopup();
      setPopupPosition(null);
    }
    return hasDraft;
  }, [platform, closePopup]);

  const toggleReview = useCallback(() => {
    if (!syncDraft()) return;
    popupHeightRef.current = 0;
    setIsPopupOpen((open) => !open);
  }, [syncDraft]);

  useEffect(() => {
    manager.mount();
    const update = () => {
      if (!showBar) {
        setPortalElement(manager.getPortalElement());
        const iconPos = manager.getIconPosition();
        setIconPosition((previous) => (isSameIconPosition(previous, iconPos) ? previous : iconPos));
      }
      setIsDark(manager.getThemeState().isDark);
      syncDraft();
    };

    update();
    const unsubscribe = manager.subscribeToUpdates(update);

    // Chrome can deliver both the command and a DOM key event. Opening is
    // idempotent so one gesture never closes the panel or starts two reviews.
    const openReview = () => {
      if (syncDraft()) setIsPopupOpen(true);
    };
    const shortcut = (event: KeyboardEvent) => {
      if (!event.isTrusted || event.isComposing || !event.altKey || event.shiftKey ||
          event.ctrlKey || event.metaKey || (event.code !== 'KeyP' && event.key.toLowerCase() !== 'p')) return;
      if (!platform.readComposer().trim()) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) openReview();
    };
    if (showBar) window.addEventListener('keydown', shortcut, true);

    const handleMessage = (msg: unknown) => {
      if (typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === 'PROPAR_TOGGLE_POPUP') {
        if (showBar) openReview();
        else toggleReview();
      }
    };

    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(handleMessage);
    }

    return () => {
      if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.removeListener(handleMessage);
      }
      window.removeEventListener('keydown', shortcut, true);
      unsubscribe();
      manager.unmount();
    };
  }, [manager, platform, showBar, syncDraft, toggleReview]);

  useEffect(() => {
    if (isPopupOpen && iconPosition) {
      const estimatedPopupHeight = Math.min(window.innerHeight * 0.8, 520);
      const effectiveHeight = popupHeightRef.current || estimatedPopupHeight;
      const popupPos = manager.getPopupPosition(iconPosition.top, iconPosition.left, effectiveHeight);
      setPopupPosition((previous) => (isSamePopupPosition(previous, popupPos) ? previous : popupPos));
    }
  }, [manager, isPopupOpen, iconPosition]);

  const handlePopupMeasure = useCallback((height: number) => {
    if (!iconPosition || !isPopupOpen || height <= 0) return;
    if (Math.abs(height - popupHeightRef.current) < 4) return;

    popupHeightRef.current = height;
    const nextPosition = manager.getPopupPosition(iconPosition.top, iconPosition.left, height);
    setPopupPosition((previous) => (isSamePopupPosition(previous, nextPosition) ? previous : nextPosition));
  }, [manager, iconPosition, isPopupOpen]);

  if (!hasPromptText) return null;

  const popup = (
    <ProPaarPopup
      isOpen={isPopupOpen}
      onClose={closePopup}
      position={showBar ? 'above-bar' : popupPosition}
      platform={platform}
      autoAnalyze
      onMeasure={showBar ? undefined : handlePopupMeasure}
    />
  );

  if (showBar) {
    return (
      <div className="propaar-review-dock">
        <ReviewBar isDark={isDark} isOpen={isPopupOpen} onClick={toggleReview} />
        {popup}
      </div>
    );
  }

  if (!portalElement) return null;

  return (
    <>
      {createPortal(
        <ProPaarIcon
          isDark={isDark}
          isOpen={isPopupOpen}
          isVisible={hasPromptText}
          onClick={toggleReview}
          position={iconPosition}
        />,
        portalElement,
      )}
      {popup}
    </>
  );
}
