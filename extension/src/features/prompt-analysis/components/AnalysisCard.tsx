import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { dashboardUrl, getProfile, loginUrl, type AccountState } from '../../account/profile';
import { useAnalysisFlow } from '../hooks/useAnalysisFlow';
import { AnalysisShell } from './AnalysisShell';
import { LoadingState, ErrorState, EmptyState } from './ResultCards';
import { ResultsView } from './ResultsView';
import { ClarificationView } from './ClarificationView';
import { GmailComposeFlow } from './GmailComposeFlow';
import { LinkedInComposeFlow } from './LinkedInComposeFlow';
import type { ActivePlatformAdapter } from '../../../platform/adapters/types';

interface AnalysisCardProps {
  onClose: () => void;
  autoAnalyze?: boolean;
  hasDraft?: boolean;
  platform: ActivePlatformAdapter;
}

export function AnalysisCard({ onClose, autoAnalyze = false, hasDraft = true, platform }: AnalysisCardProps) {
  const reduceMotion = useReducedMotion();
  const [account, setAccount] = useState<AccountState>('loading');
  const [attempt, setAttempt] = useState(0);
  const {
    creditsRemaining,
    completedStepCount,
    phase,
    start,
    analysis,
    reviewId,
    error,
    retry,
    dismissError,
    submitClarifications,
    isOriginalPromptEmpty,
  } = useAnalysisFlow(platform);

  useEffect(() => {
    let active = true;
    void getProfile().then((value) => { if (active) setAccount(value); });
    return () => { active = false; };
  }, [attempt]);

  const profile = typeof account === 'object' ? account : null;
  const remaining = creditsRemaining ?? profile?.remaining;
  const canReview = !!profile && (profile.unlimited === true || (remaining ?? 0) > 0);
  useEffect(() => {
    if (canReview && autoAnalyze && phase === 'idle' && !error) {
      void start(undefined, profile?.styleEnabled === true);
    }
  }, [canReview, autoAnalyze, error, phase, profile?.styleEnabled, start]);

  if (!profile || (remaining === 0 && !profile.unlimited && phase === 'idle')) {
    const signedOut = account === 'signed-out';
    const unavailable = account === 'unavailable';
    return (
      <AnalysisShell onClose={onClose} platform={platform} profile={profile}>
        <section className="state-view empty-state" role="status">
          {account === 'loading' ? <p className="state-description">Checking your credits…</p> : (
            <>
              <h2 className="state-title">{signedOut ? 'Sign in to ProPaar' : unavailable ? 'Account unavailable' : `You’ve used all ${profile?.total} credits today`}</h2>
              <p className="state-description">
                {signedOut ? 'Sign in on the ProPaar website in this Chrome profile. Then return here to review your draft.'
                  : unavailable ? 'We couldn’t check your balance. Your draft hasn’t been sent.'
                  : 'Your credits reset at midnight Pacific time. You can still view your scores and activity in the dashboard.'}
              </p>
              {!unavailable && <a className="primary-action" target="_blank" rel="noopener noreferrer" href={signedOut ? loginUrl : dashboardUrl}>
                {signedOut ? 'Sign in' : 'View dashboard'}
              </a>}
              {(signedOut || unavailable) && <button type="button" className="secondary-action" onClick={() => {
                setAccount('loading');
                setAttempt((value) => value + 1);
              }}>{signedOut ? 'I’ve signed in' : 'Try again'}</button>}
            </>
          )}
        </section>
      </AnalysisShell>
    );
  }

  const clarificationQuestions = analysis?.clarificationQuestions ?? [];
  const contentTransition = { duration: reduceMotion ? 0 : 0.16, ease: [0.2, 0, 0, 1] } as const;
  const contentInitial = { opacity: 0, y: reduceMotion ? 0 : 6 };
  const contentAnimate = { opacity: 1, y: 0 };
  const contentExit = { opacity: 0, y: reduceMotion ? 0 : 6 };

  return (
    <AnalysisShell onClose={onClose} platform={platform} profile={profile} remaining={remaining}>
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'idle' && !autoAnalyze && (
          <motion.div animate={contentAnimate} exit={contentExit} key="idle" transition={contentTransition}>
            {platform.id === 'gmail' ? (
              <GmailComposeFlow
                onStartAnalysis={(promptText) => { void start(promptText); }}
                onClose={onClose}
              />
            ) : platform.id === 'linkedin' ? (
              <LinkedInComposeFlow
                onStartAnalysis={(promptText: string) => { void start(promptText); }}
                onClose={onClose}
              />
            ) : (
              <EmptyState disabled={platform.id === 'chatgpt' && !hasDraft} labels={platform.labels} onStart={() => { void start(); }} />
            )}
          </motion.div>
        )}

        {phase === 'analyzing' && (
          <motion.div animate={contentAnimate} exit={contentExit} key="analyzing" transition={contentTransition}>
            <LoadingState completedStepCount={completedStepCount} />
          </motion.div>
        )}

        {error && phase !== 'clarifying' && (
          <motion.div animate={contentAnimate} exit={contentExit} key="error" transition={contentTransition}>
            <ErrorState message={error.message} onRetry={retry} onDismiss={autoAnalyze ? onClose : dismissError} />
          </motion.div>
        )}

        {phase === 'clarifying' && clarificationQuestions.length > 0 && (
          <motion.div animate={contentAnimate} initial={contentInitial} key="clarifying" transition={contentTransition}>
            <ClarificationView
              errorMessage={error?.message}
              onSubmit={(answers) => { void submitClarifications(answers); }}
              questions={clarificationQuestions}
            />
          </motion.div>
        )}

        {phase === 'complete' && analysis && (
          <motion.div animate={contentAnimate} initial={contentInitial} key="complete" transition={contentTransition}>
            <ResultsView
              analysis={analysis}
              reviewId={reviewId}
              learningEnabled={profile?.styleEnabled === true && ['chatgpt', 'claude', 'gemini'].includes(platform.backendPlatform)}
              onClose={onClose}
              platform={platform}
              isOriginalPromptEmpty={isOriginalPromptEmpty}
              onRegenerate={canReview ? retry : undefined}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </AnalysisShell>
  );
}
