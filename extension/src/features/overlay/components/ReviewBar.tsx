import { ProPaarMark } from '../../prompt-analysis/components/ProPaarMark';

interface ReviewBarProps {
  isDark: boolean;
  isOpen: boolean;
  onClick: () => void;
}

export function ReviewBar({ isDark, isOpen, onClick }: ReviewBarProps) {
  return (
    <button
      type="button"
      className="propaar-review-bar"
      data-theme={isDark ? 'dark' : 'light'}
      aria-label="Review prompt with ProPaar"
      aria-keyshortcuts="Alt+P"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls={isOpen ? 'propaar-popup' : undefined}
      onClick={onClick}
    >
      <ProPaarMark className="propaar-review-mark" isDark={isDark} />
      <span>Review prompt</span>
      <kbd aria-hidden="true">Alt+P</kbd>
    </button>
  );
}
