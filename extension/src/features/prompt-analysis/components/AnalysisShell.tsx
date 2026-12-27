import { ProPaarMark } from './ProPaarMark';
import { useState, type ReactNode } from 'react';
import { dashboardUrl, type Profile } from '../../account/profile';
import type { ActivePlatformAdapter } from '../../../platform/adapters/types';

interface AnalysisShellProps {
  onClose: () => void;
  children: ReactNode;
  platform: ActivePlatformAdapter;
  profile: Profile | null;
  remaining?: number;
}

export function AnalysisShell({ onClose, children, platform, profile, remaining = profile?.remaining }: AnalysisShellProps) {
  const title = platform.id === 'linkedin' ? 'Communication Review' : 'Think before you send.';
  const eyebrow = platform.id === 'linkedin' ? 'ProPaar Coach' : 'ProPaar';

  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);

  return (
    <aside className="analysis-shell" aria-label={`ProPaar ${platform.platformName} ${title}`} role="dialog">
      <header className="analysis-shell-header">
        <a
          className="analysis-shell-title-group"
          href={dashboardUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open ProPaar Profile & Dashboard"
        >
          <ProPaarMark className="h-6 w-6 shrink-0" />
          <div>
            <p className="analysis-shell-eyebrow">{eyebrow}</p>
            <h1 className="analysis-shell-title">{profile?.unlimited ? 'Unlimited reviews' : remaining === undefined ? title : remaining + (remaining === 1 ? ' credit left' : ' credits left')}</h1>
          </div>
        </a>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {profile && (
            <a className="propaar-avatar" href={dashboardUrl} target="_blank" rel="noopener noreferrer"
              aria-label="Open ProPaar Profile & Dashboard" title={profile.name + ' · Open dashboard'}>
              {profile.avatarUrl && failedPhoto !== profile.avatarUrl
                ? <img src={profile.avatarUrl} referrerPolicy="no-referrer" alt="" onError={() => setFailedPhoto(profile.avatarUrl)} />
                : profile.name.slice(0, 1).toUpperCase()}
            </a>
          )}
          <button className="icon-button" onClick={onClose} aria-label="Close ProPaar">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
      </header>
      <div className="analysis-shell-body">{children}</div>
    </aside>
  );
}
