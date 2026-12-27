export interface Profile {
  name: string;
  avatarUrl: string | null;
  remaining: number;
  total: number;
  styleEnabled?: boolean;
  unlimited?: boolean;
}

export type AccountState = Profile | 'signed-out' | 'unavailable' | 'loading';

export const dashboardUrl = __PROPAAR_WEBSITE_URL__ + '/dashboard';
export const loginUrl = __PROPAAR_WEBSITE_URL__ + '/auth/login?redirect=/dashboard';

export async function getProfile(): Promise<AccountState> {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
      return await chrome.runtime.sendMessage<{ type: string }, AccountState>({ type: 'PROPAR_GET_PROFILE' }) ?? 'unavailable';
    }
    // Standalone development preview, without a Chrome service worker.
    const response = await fetch(new URL('./auth/me', __PROPAAR_ANALYSIS_API_URL__), {
      credentials: 'include', cache: 'no-store',
    });
    if (response.status === 401) return 'signed-out';
    const { user } = await response.json() as {
      user: Omit<Profile, 'remaining' | 'total' | 'styleEnabled'> & {
        usage: Pick<Profile, 'remaining' | 'total' | 'unlimited'>;
        style?: { enabled?: boolean };
      };
    };
    return { name: user.name, avatarUrl: user.avatarUrl, remaining: user.usage.remaining, total: user.usage.total, styleEnabled: user.style?.enabled === true, ...(user.usage.unlimited ? { unlimited: true } : {}) };
  } catch {
    return 'unavailable';
  }
}
