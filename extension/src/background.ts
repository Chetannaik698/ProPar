import type { AnalysisResponse, ClarificationAnswer, HistoryItem } from './features/prompt-analysis/types/analysis';
import type { BackendPlatformId } from './platform/adapters/types';
import type { AccountState } from './features/account/profile';

const API_URL = __PROPAAR_ANALYSIS_API_URL__;
const TIMEOUT_MS = 75_000;

async function readProfile(): Promise<AccountState> {
  try {
    const response = await fetch(new URL('./auth/me', API_URL), {
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });
    if (response.status === 401 || response.status === 404) return 'signed-out';
    if (!response.ok) return 'unavailable';
    const data = await response.json() as { user?: {
      name: string; avatarUrl?: string; usage?: { remaining: number; total: number; unlimited?: boolean }; style?: { enabled?: boolean };
    } };
    const user = data.user;
    if (!user?.usage || !Number.isInteger(user.usage.remaining) || !Number.isInteger(user.usage.total)) return 'unavailable';
    const photo = user.avatarUrl;
    return {
      name: user.name,
      avatarUrl: photo && /^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com\//i.test(photo) ? photo : null,
      remaining: user.usage.remaining,
      total: user.usage.total,
      styleEnabled: user.style?.enabled === true,
      ...(user.usage.unlimited ? { unlimited: true } : {}),
    };
  } catch {
    return 'unavailable';
  }
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, respond: (profile: AccountState) => void) => {
  if (typeof message !== 'object' || !message || !('type' in message) || message.type !== 'PROPAR_GET_PROFILE') return false;
  void readProfile().then(respond);
  return true;
});

type AnalyzeFailureCode = 'network' | 'timeout' | 'invalid' | 'unknown' | 'rate_limit' | 'provider';

interface AnalyzeRequestMessage {
  type: 'PROPAR_ANALYZE';
  prompt: string;
  platform: BackendPlatformId;
  clarificationAnswers?: ClarificationAnswer[];
  history?: HistoryItem[];
}

interface AnalyzeSuccessMessage {
  ok: true;
  data: AnalysisResponse;
}

interface AnalyzeFailureMessage {
  ok: false;
  error: string;
  code: AnalyzeFailureCode;
}

type AnalyzeResponseMessage = AnalyzeSuccessMessage | AnalyzeFailureMessage;

type LearningReason = 'too_long' | 'too_short' | 'missed_requirement' | 'added_details' | 'tone_mismatch' | 'format_mismatch';
interface LearningFeedbackRequestMessage {
  type: 'PROPAR_LEARNING_FEEDBACK';
  requestId: string;
  rating: 'helpful' | 'needs_work';
  reason?: LearningReason;
}
type LearningFeedbackResponseMessage = { ok: true } | { ok: false; error: string };

interface BackendErrorPayload {
  error?: {
    message?: string;
    code?: string;
    statusCode?: number;
  };
}

function isAnalyzeRequestMessage(message: unknown): message is AnalyzeRequestMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as { type?: unknown }).type === 'PROPAR_ANALYZE' &&
    typeof (message as { prompt?: unknown }).prompt === 'string'
  );
}

function isLearningFeedbackRequestMessage(message: unknown): message is LearningFeedbackRequestMessage {
  if (!isRecord(message) || message['type'] !== 'PROPAR_LEARNING_FEEDBACK') return false;
  const reasons: LearningReason[] = ['too_long', 'too_short', 'missed_requirement', 'added_details', 'tone_mismatch', 'format_mismatch'];
  return typeof message['requestId'] === 'string' &&
    (message['rating'] === 'helpful' || message['rating'] === 'needs_work') &&
    (message['reason'] === undefined || reasons.includes(message['reason'] as LearningReason));
}

function hasAnalysisPayload(value: unknown): value is AnalysisResponse {
  return typeof value === 'object' && value !== null && 'analysis' in value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function simplifyBackendMessage(message: string, providerCode?: string): string {
  if (providerCode === 'RATE_LIMIT' || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(message)) {
    return 'The analysis service has reached its request limit. Please try again later.';
  }

  return message || 'Backend analysis failed.';
}

async function readBackendError(response: Response): Promise<AnalyzeFailureMessage> {
  if (response.status === 401) return { ok: false, code: 'invalid', error: 'Your session expired. Sign in to ProPaar and reopen the review.' };
  try {
    const payload = (await response.json()) as unknown;
    if (isRecord(payload) && isRecord(payload['error'])) {
      const error = payload['error'] as BackendErrorPayload['error'];
      const providerCode = typeof error?.code === 'string' ? error.code : undefined;
      const message = typeof error?.message === 'string' ? error.message : '';

      return {
        ok: false,
        code: providerCode === 'RATE_LIMIT' || response.status === 429 ? 'rate_limit' : 'provider',
        error: simplifyBackendMessage(message, providerCode),
      };
    }
  } catch {
    // Fall through to the generic status message below.
  }

  return {
    ok: false,
    code: response.status === 429 ? 'rate_limit' : 'network',
    error: `Backend request failed with HTTP ${response.status}.`,
  };
}

chrome.runtime.onInstalled.addListener(() => {
  // Reserved for extension lifecycle migrations. Milestone 1 stores no data.
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse: (response: AnalyzeResponseMessage | LearningFeedbackResponseMessage) => void) => {
  if (isLearningFeedbackRequestMessage(message)) {
    void fetch(new URL('/api/v1/learning-feedback', API_URL), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: message.requestId,
        rating: message.rating,
        ...(message.reason ? { reason: message.reason } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    }).then(async (response) => {
      if (!response.ok) {
        const error = await readBackendError(response);
        sendResponse({ ok: false, error: error.error });
        return;
      }
      sendResponse({ ok: true });
    }).catch(() => {
      sendResponse({ ok: false, error: 'ProPaar could not save your feedback. Please try again.' });
    });
    return true;
  }
  if (!isAnalyzeRequestMessage(message)) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  console.debug('[ProPaar] Message sent to background', {
    platform: message.platform,
    promptLength: message.prompt.length,
  });
  console.debug('[ProPaar] Backend request started', {
    platform: message.platform,
    promptLength: message.prompt.length,
  });

  const draft = {
    prompt: message.prompt,
    platform: message.platform,
    ...(message.clarificationAnswers?.length ? { clarificationAnswers: message.clarificationAnswers } : {}),
  };

  const requestId = crypto.randomUUID();
  const performFetch = async () => {
    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        // Preferences can change while a review is open or waiting to retry.
        const context = Array.isArray(message.history) && message.history.length &&
          ['chatgpt', 'claude', 'gemini'].includes(message.platform) ? message.history.slice(-6) : [];
        const profile = context.length ? await readProfile() : undefined;
        const include = typeof profile === 'object' && profile.styleEnabled === true;
        response = await fetch(API_URL, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Request-Id': requestId },
          body: JSON.stringify(include ? { ...draft, history: context } : draft),
          signal: controller.signal,
        });
        if (response.ok) break;
        if (response.status >= 500 && attempt < 2) {
          console.warn(`[ProPaar] Backend returned ${response.status}, retrying (attempt ${attempt + 1})...`);
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        break;
      } catch (err) {
        if (attempt < 2 && !(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn(`[ProPaar] Network fetch failed, retrying (attempt ${attempt + 1})...`);
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      console.error('[ProPaar] Backend request failed before response');
      sendResponse({ ok: false, code: 'network', error: 'Unable to connect to ProPaar Backend.' });
      return;
    }

    if (!response.ok) {
      console.error('[ProPaar] Backend request failed', { status: response.status });
      sendResponse(await readBackendError(response));
      return;
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      console.error('[ProPaar] Backend response JSON parsing failed');
      sendResponse({ ok: false, code: 'invalid', error: 'Unexpected server response.' });
      return;
    }

    if (!hasAnalysisPayload(json)) {
      console.error('[ProPaar] Backend response missing analysis payload');
      sendResponse({ ok: false, code: 'invalid', error: 'Unexpected server response.' });
      return;
    }

    console.debug('[ProPaar] Backend response received', { platform: message.platform });
    sendResponse({ ok: true, data: json });
  };

  void performFetch()
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') {
        console.error('[ProPaar] Backend request timed out');
        sendResponse({ ok: false, code: 'timeout', error: 'Analysis timed out. Please try again.' });
        return;
      }

      console.error('[ProPaar] Backend request failed before response', error);
      sendResponse({ ok: false, code: 'network', error: 'Unable to connect to ProPaar Backend.' });
    })
    .finally(() => clearTimeout(timeout));

  return true;
});

chrome.commands?.onCommand?.addListener((command, tab) => {
  if (command !== 'analyze_prompt') return;
  const open = (id?: number) => {
    if (id === undefined) return;
    void chrome.tabs.sendMessage(id, { type: 'PROPAR_TOGGLE_POPUP' }).catch(() => {
      // This tab may not have a ProPaar composer.
    });
  };
  if (tab?.id !== undefined) open(tab.id);
  else chrome.tabs.query({ active: true, currentWindow: true }, tabs => open(tabs[0]?.id));
});

// External listener for ProParUI website health check / status detection
chrome.runtime.onMessageExternal?.addListener((message: unknown, _sender, sendResponse: (response: unknown) => void) => {
  if (typeof message === 'object' && message !== null && (message as { type?: string }).type === 'PROPAR_PING') {
    sendResponse({ ok: true, version: chrome.runtime.getManifest().version, installed: true });
  }
});

