import { ProPaarMark } from './ProPaarMark';
import type { ReactNode } from 'react';
import type { ActivePlatformAdapter } from '../../../platform/adapters/types';

interface AnalysisShellProps {
  isDark?: boolean;
  onClose: () => void;
  children: ReactNode;
  platform: ActivePlatformAdapter;
}

export function AnalysisShell({ isDark = false, onClose, children, platform }: AnalysisShellProps) {
  const title = platform.id === 'linkedin' ? 'Communication Review' : 'Think before you send.';
  const eyebrow = platform.id === 'linkedin' ? 'ProPaar Coach' : 'ProPaar';

  const openDashboard = () => {
    const dashboardUrl = typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:3000/dashboard'
      : 'https://propaar.com/dashboard';
    window.open(dashboardUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <aside className="analysis-shell" aria-label={`ProPaar ${platform.platformName} ${title}`} role="dialog">
      <header className="analysis-shell-header">
        <div
          className="analysis-shell-title-group"
          onClick={openDashboard}
          style={{ cursor: 'pointer' }}
          title="Open ProPaar Profile & Dashboard"
        >
          <ProPaarMark className="h-6 w-6 shrink-0" isDark={isDark} />
          <div>
            <p className="analysis-shell-eyebrow">{eyebrow}</p>
            <h1 className="analysis-shell-title">{title}</h1>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            className="icon-button"
            onClick={openDashboard}
            aria-label="Open ProPaar Profile & Dashboard"
            title="Open ProPaar Profile & Dashboard"
            style={{ fontSize: '13px' }}
          >
            👤
          </button>
          <button className="icon-button" onClick={onClose} aria-label="Close ProPaar">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
      </header>
      <div className="analysis-shell-body">{children}</div>
    </aside>
  );
}