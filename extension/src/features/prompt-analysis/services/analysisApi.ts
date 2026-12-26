import type { AnalysisResponse, ClarificationAnswer, HistoryItem } from '../types/analysis';
import type { BackendPlatformId } from '../../../platform/adapters/types';

const API_URL = __PROPAAR_ANALYSIS_API_URL__;
const TIMEOUT_MS = 75_000;
let lastReadyAt: number | undefined;

type AnalysisErrorCode = 'network' | 'timeout' | 'invalid' | 'unknown' | 'rate_limit' | 'provider';
export type LearningFeedbackReason =
  | 'too_long'
  | 'too_short'
  | 'missed_requirement'
  | 'added_details'
  | 'tone_mismatch'
  | 'format_mismatch';

export class AnalysisError extends Error {
  code: AnalysisErrorCode;
  constructor(message: string, code: AnalysisErrorCode = 'unknown') {
    super(message);
    this.code = code;
  }
}

const hasAnalysisPayload = (value: unknown): value is AnalysisResponse => {
  if (!isRecord(value) || value.success !== true || !isRecord(value.analysis)) return false;
  const analysis = value.analysis;
  if (typeof analysis.intent !== 'string' || !Array.isArray(analysis.missingContext) ||
      !Array.isArray(analysis.hiddenAssumptions) || !Array.isArray(analysis.suggestions)) return false;
  if (analysis.needsClarification === true) {
    const questions = analysis.clarificationQuestions;
    return Array.isArray(questions) && questions.length > 0 && questions.every((q: unknown) =>
      isRecord(q) && typeof q.id === 'string' && typeof q.question === 'string' &&
      (q.type === 'text' || (q.type === 'multiple-choice' && Array.isArray(q.options) &&
        q.options.length >= 2 && q.options.every((option: unknown) => typeof option === 'string'))));
  }
  return !analysis.needsClarification && typeof analysis.improvedPrompt === 'string' && !!analysis.improvedPrompt.trim();
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

interface BackgroundAnalyzeResponse {
  ok: boolean;
  data?: AnalysisResponse;
  error?: string;
  code?: AnalysisErrorCode;
}

function simplifyBackendMessage(message: string, providerCode?: string): string {
  if (providerCode === 'RATE_LIMIT' || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(message)) {
    return 'The analysis service has reached its request limit. Please try again later.';
  }

  return message || 'Backend analysis failed.';
}

async function readBackendError(response: Response): Promise<AnalysisError> {
  try {
    const payload = (await response.json()) as unknown;
    if (isRecord(payload) && isRecord(payload['error'])) {
      const error = payload['error'];
      const providerCode = typeof error['code'] === 'string' ? error['code'] : undefined;
      const message = typeof error['message'] === 'string' ? error['message'] : '';
      const code: AnalysisErrorCode = providerCode === 'RATE_LIMIT' || response.status === 429 ? 'rate_limit' : 'provider';
      return new AnalysisError(simplifyBackendMessage(message, providerCode), code);
    }
  } catch {
    // Fall through to generic status message.
  }

  return new AnalysisError(
    `Backend request failed with HTTP ${response.status}.`,
    response.status === 429 ? 'rate_limit' : 'network',
  );
}

function canUseExtensionMessaging(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id && chrome.runtime.sendMessage);
}

// A cold start plus generation can exceed Chrome's 30s worker fetch limit.
// Wake the hosted API from the tab without sending any of the draft.
async function prepareHostedApi(signal: AbortSignal): Promise<void> {
  const endpoint = new URL(API_URL);
  if (endpoint.origin !== 'https://propar-backend.onrender.com' || location.protocol !== 'https:') return;
  if (lastReadyAt !== undefined && Date.now() - lastReadyAt < 300_000) return;
  try {
    const response = await fetch(new URL('/', endpoint), {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(40_000)]),
    });
    if (response.ok) lastReadyAt = Date.now();
  } catch {
    // A host page may block this optional check. The worker has host permission.
    signal.throwIfAborted();
  }
}

function sendAnalyzeMessage(
  prompt: string,
  platform: BackendPlatformId,
  signal: AbortSignal,
  clarificationAnswers?: ClarificationAnswer[],
  history?: HistoryItem[],
): Promise<AnalysisResponse> {
  console.debug('[ProPaar] Message sent to background', { platform, promptLength: prompt.length });

  signal.throwIfAborted();
  return new Promise<AnalysisResponse>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Analysis stopped', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    chrome.runtime.sendMessage(
      {
        type: 'PROPAR_ANALYZE',
        prompt,
        platform,
        ...(clarificationAnswers?.length ? { clarificationAnswers } : {}),
        ...(history?.length ? { history } : {}),
      },
      (response: BackgroundAnalyzeResponse | undefined) => {
        const runtimeError = chrome.runtime.lastError;
        signal.removeEventListener('abort', onAbort);
        if (signal.aborted) return;
        if (runtimeError) {
          console.error('[ProPaar] Background message failed', runtimeError.message);
          reject(new AnalysisError('ProPaar lost its connection. Retry, or refresh this tab if the problem continues.', 'network'));
          return;
        }

        if (!response) {
          console.error('[ProPaar] Background returned no response');
          reject(new AnalysisError('Unable to connect to ProPaar Background.', 'network'));
          return;
        }

        if (!response.ok) {
          console.error('[ProPaar] Background analysis failed', response);
          reject(new AnalysisError(response.error || 'Unable to connect to ProPaar Backend.', response.code ?? 'unknown'));
          return;
        }

        if (!hasAnalysisPayload(response.data)) {
          reject(new AnalysisError('Unexpected server response. Please retry.', 'invalid'));
          return;
        }

        console.debug('[ProPaar] Background response received', { platform });
        resolve(response.data);
      },
    );
  });
}

async function fetchAnalyzeDirect(
  prompt: string,
  platform: BackendPlatformId,
  signal: AbortSignal,
  clarificationAnswers?: ClarificationAnswer[],
  history?: HistoryItem[],
): Promise<AnalysisResponse> {
  console.debug('[ProPaar] Backend request started', { platform, promptLength: prompt.length });
  const res = await fetch(API_URL, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      platform,
      ...(clarificationAnswers?.length ? { clarificationAnswers } : {}),
      ...(history?.length ? { history } : {}),
    }),
    signal,
  });

  if (!res.ok) {
    console.error('[ProPaar] Backend request failed', { status: res.status, statusText: res.statusText });
    throw await readBackendError(res);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    console.error('[ProPaar] Backend response JSON parsing failed');
    throw new AnalysisError('Unexpected server response.', 'invalid');
  }

  if (!hasAnalysisPayload(json)) {
    console.error('[ProPaar] Backend response missing analysis payload');
    throw new AnalysisError('Unexpected server response.', 'invalid');
  }

  console.debug('[ProPaar] Backend response received', { platform });
  return json;
}

export async function analyzePrompt(
  prompt: string,
  platform: BackendPlatformId = 'chatgpt',
  signal?: AbortSignal,
  clarificationAnswers?: ClarificationAnswer[],
  history?: HistoryItem[],
): Promise<AnalysisResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

  const mergedSignal = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;

  try {
    mergedSignal.throwIfAborted();
    if (canUseExtensionMessaging()) {
      await prepareHostedApi(mergedSignal);
      return await sendAnalyzeMessage(prompt, platform, mergedSignal, clarificationAnswers, history);
    }

    return await fetchAnalyzeDirect(prompt, platform, mergedSignal, clarificationAnswers, history);
  } catch (err: unknown) {
    if (signal?.aborted) throw err;
    if (controller.signal.aborted) {
      console.error('[ProPaar] Backend request timed out');
      throw new AnalysisError('Analysis timed out. Please try again.', 'timeout');
    }
    if (err instanceof AnalysisError) throw err;
    console.error('[ProPaar] Backend request failed before response', err);
    throw new AnalysisError('Unable to connect to ProPaar Backend.', 'network');
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function submitLearningFeedback(
  requestId: string,
  rating: 'helpful' | 'needs_work',
  reason?: LearningFeedbackReason,
): Promise<void> {
  const payload = { requestId, rating, ...(reason ? { reason } : {}) };
  if (canUseExtensionMessaging()) {
    await new Promise<void>((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'PROPAR_LEARNING_FEEDBACK', ...payload },
        (response: { ok?: boolean; error?: string } | undefined) => {
          const runtimeError = chrome.runtime.lastError;
          if (runtimeError) {
            reject(new AnalysisError('ProPaar could not save your feedback. Please try again.', 'network'));
            return;
          }
          if (!response?.ok) {
            reject(new AnalysisError(response?.error || 'ProPaar could not save your feedback.', 'provider'));
            return;
          }
          resolve();
        },
      );
    });
    return;
  }

  const response = await fetch(new URL('/api/v1/learning-feedback', API_URL), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw await readBackendError(response);
}
