import { useCallback, useEffect, useRef, useState } from 'react';
import { analysisSteps, type AnalysisPhase } from '../model/analysis';
import type { Analysis, ClarificationAnswer, HistoryItem } from '../types/analysis';
import { analyzePrompt, AnalysisError } from '../services/analysisApi';
import { getActivePlatformAdapter } from '../../../platform/adapters/registry';
import type { ActivePlatformAdapter } from '../../../platform/adapters/types';

const STEP_INTERVAL_MS = 1_500 / analysisSteps.length;

export function useAnalysisFlow(platform: ActivePlatformAdapter = getActivePlatformAdapter()) {
  const [phase, setPhase] = useState<AnalysisPhase>('idle');
  const [completedStepCount, setCompletedStepCount] = useState(0);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [reviewId, setReviewId] = useState<string>();
  const [creditsRemaining, setCreditsRemaining] = useState<number>();
  const [error, setError] = useState<null | { code: string; message: string }>(null);
  const [isOriginalPromptEmpty, setIsOriginalPromptEmpty] = useState(false);
  const timersRef = useRef<number[]>([]);
  const inFlightRef = useRef<AbortController | null>(null);
  const promptRef = useRef('');
  const historyRef = useRef<HistoryItem[]>([]);
  const includeConversationContextRef = useRef(false);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  }, []);

  const clearInFlight = useCallback(() => {
    if (inFlightRef.current) {
      inFlightRef.current.abort();
      inFlightRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearTimers();
    clearInFlight();
  }, [clearTimers, clearInFlight]);

  const runLoadingTimers = useCallback(() => {
    clearTimers();
    setCompletedStepCount(0);
    // Keep the final step pending until the response actually arrives.
    analysisSteps.slice(0, -1).forEach((_, index) => {
      const timer = window.setTimeout(() => {
        setCompletedStepCount(index + 1);
      }, STEP_INTERVAL_MS * (index + 1));
      timersRef.current.push(timer);
    });
  }, [clearTimers]);

  const start = useCallback(async (customPrompt?: string, includeConversationContext = false) => {
    if (inFlightRef.current) return;
    console.debug('[ProPaar] Review button clicked', { platform: platform.id });
    setError(null);
    setAnalysis(null);
    setReviewId(undefined);
    setPhase('analyzing');
    runLoadingTimers();

    const controller = new AbortController();
    inFlightRef.current = controller;

    try {
      const prompt = customPrompt ?? platform.readComposer();
      promptRef.current = prompt;
      setIsOriginalPromptEmpty(prompt.trim().length === 0);
      includeConversationContextRef.current = includeConversationContext;
      const conversation = includeConversationContext ? platform.readConversationHistory?.().slice(-6) ?? [] : [];
      historyRef.current = [...conversation, { role: 'user', content: prompt }];
      const res = await analyzePrompt(prompt, platform.backendPlatform, controller.signal, [], historyRef.current);
      if (controller.signal.aborted) return;
      setAnalysis(res.analysis);
      setReviewId(res.meta?.requestId);
      if (res.meta?.creditsRemaining !== undefined) setCreditsRemaining(res.meta.creditsRemaining);
      if (res.analysis.improvedPrompt) {
        historyRef.current.push({ role: 'assistant', content: res.analysis.improvedPrompt });
      }
      console.debug('[ProPaar] Render started', { platform: platform.id });

      clearTimers();
      setCompletedStepCount(analysisSteps.length);
      setPhase(res.analysis.needsClarification ? 'clarifying' : 'complete');
      console.debug('[ProPaar] Render completed', { platform: platform.id, phase: res.analysis.needsClarification ? 'clarifying' : 'complete' });
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      console.error('[ProPaar] AI analysis failed; showing error instead of fallback analysis', err);

      clearTimers();
      setCompletedStepCount(0);
      setPhase('error');
      if (err instanceof AnalysisError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({ code: 'unknown', message: 'Unexpected error' });
      }
    } finally {
      if (inFlightRef.current === controller) inFlightRef.current = null;
    }
  }, [clearTimers, platform, runLoadingTimers]);

  const submitClarifications = useCallback(async (answers: ClarificationAnswer[]) => {
    if (inFlightRef.current) return;
    setError(null);
    setPhase('analyzing');
    runLoadingTimers();

    const controller = new AbortController();
    inFlightRef.current = controller;

    try {
      const res = await analyzePrompt(promptRef.current, platform.backendPlatform, controller.signal, answers, historyRef.current);
      if (controller.signal.aborted) return;
      setAnalysis(res.analysis);
      setReviewId(res.meta?.requestId);
      if (res.meta?.creditsRemaining !== undefined) setCreditsRemaining(res.meta.creditsRemaining);
      if (res.analysis.improvedPrompt) {
        historyRef.current.push({ role: 'assistant', content: res.analysis.improvedPrompt });
      }
      clearTimers();
      setCompletedStepCount(analysisSteps.length);
      setPhase(res.analysis.needsClarification ? 'clarifying' : 'complete');
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      clearTimers();
      setCompletedStepCount(0);
      setPhase('clarifying');
      if (err instanceof AnalysisError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({ code: 'unknown', message: 'Unexpected error' });
      }
    } finally {
      if (inFlightRef.current === controller) inFlightRef.current = null;
    }
  }, [clearTimers, platform, runLoadingTimers]);

  const retry = useCallback(() => {
    setError(null);
    void start(promptRef.current || undefined, includeConversationContextRef.current);
  }, [start]);

  const dismissError = useCallback(() => {
    setError(null);
    setPhase('idle');
  }, []);

  const cancel = useCallback(() => {
    clearInFlight();
    clearTimers();
    setPhase('idle');
    setCompletedStepCount(0);
  }, [clearInFlight, clearTimers]);

  return {
    creditsRemaining,
    completedStepCount,
    phase,
    start,
    analysis,
    reviewId,
    error,
    retry,
    dismissError,
    cancel,
    submitClarifications,
    isOriginalPromptEmpty,
  };
}
