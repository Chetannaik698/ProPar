import { useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { submitLearningFeedback, type LearningFeedbackReason } from '../services/analysisApi';

const reasons: { id: LearningFeedbackReason; label: string }[] = [
  { id: 'too_long', label: 'Too long' },
  { id: 'too_short', label: 'Too short' },
  { id: 'missed_requirement', label: 'Missed a requirement' },
  { id: 'added_details', label: 'Added things I did not ask for' },
  { id: 'tone_mismatch', label: 'Wrong tone' },
  { id: 'format_mismatch', label: 'Wrong format' },
];

interface LearningFeedbackProps {
  requestId?: string;
  enabled: boolean;
}

export function LearningFeedback({ requestId, enabled }: LearningFeedbackProps) {
  const [state, setState] = useState<'idle' | 'choosing' | 'saving' | 'saved' | 'error'>('idle');
  const [rating, setRating] = useState<'helpful' | 'needs_work'>();
  const [reason, setReason] = useState<LearningFeedbackReason>();
  const [error, setError] = useState('');

  if (!enabled || !requestId) return null;

  const save = async (nextRating: 'helpful' | 'needs_work', nextReason?: LearningFeedbackReason) => {
    setRating(nextRating);
    setReason(nextReason);
    setState('saving');
    setError('');
    try {
      await submitLearningFeedback(requestId, nextRating, nextReason);
      setState('saved');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your feedback.');
      setState('error');
    }
  };

  return (
    <section className="learning-feedback" aria-live="polite">
      {state === 'saved' ? (
        <p className="learning-feedback-thanks">Thanks. This will guide your future ProPaar reviews.</p>
      ) : (
        <>
          <div className="learning-feedback-heading">
            <div>
              <p className="learning-feedback-title">Teach ProPaar what works for you</p>
              <p className="learning-feedback-caption">Your rating and a short category are saved. The prompt text is not.</p>
            </div>
            {state === 'saving' && <span className="learning-feedback-caption">Saving...</span>}
          </div>
          {state === 'idle' && (
            <div className="learning-feedback-actions">
              <button type="button" className="learning-feedback-button" onClick={() => void save('helpful')}>
                <ThumbsUp size={14} /> Helpful
              </button>
              <button type="button" className="learning-feedback-button" onClick={() => setState('choosing')}>
                <ThumbsDown size={14} /> Needs work
              </button>
            </div>
          )}
          {state === 'choosing' && (
            <div className="learning-feedback-reasons">
              <p className="learning-feedback-caption">What should improve?</p>
              <div className="learning-feedback-actions">
                {reasons.map((item) => (
                  <button key={item.id} type="button" className="learning-feedback-button" onClick={() => void save('needs_work', item.id)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {state === 'error' && (
            <div className="learning-feedback-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => rating && void save(rating, reason)}>Try again</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

