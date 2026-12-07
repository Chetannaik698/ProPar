import { useEffect, useRef, useState } from 'react';
import { appendComposerContext, readElementText } from '../../platform/adapters/dom';
import type { ActivePlatformAdapter } from '../../platform/adapters/types';
import { ProPaarMark } from '../prompt-analysis/components/ProPaarMark';
import { findContextQuestions } from '../prompt-analysis/services/analysisApi';

interface ContextPanelProps {
  composer: HTMLElement;
  isDark: boolean;
  platform: ActivePlatformAdapter;
  onClose: () => void;
}

export function ContextPanel({ composer, isDark, platform, onClose }: ContextPanelProps) {
  const [context, setContext] = useState('');
  const [questions, setQuestions] = useState<string[] | null>(null);
  const [status, setStatus] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const isMessage = platform.id === 'gmail' || platform.id === 'linkedin';
  const footer = () => platform.id === 'gmail'
    ? composer.querySelector<HTMLElement>('[data-smartmail="gmail_signature"], .gmail_quote')
    : null;

  useEffect(() => () => requestRef.current?.abort(), []);

  async function checkDraft() {
    const draft = readElementText(composer).replace(/\u200b/g, '').trim();
    if (draft.length < 3) {
      setStatus('Write a little in your draft to check which details are missing.');
      return;
    }
    if (draft.length > 10_000) {
      setStatus('Context suggestions support drafts up to 10,000 characters. You can still add your own context.');
      return;
    }

    const request = new AbortController();
    requestRef.current = request;
    setIsChecking(true);
    setQuestions(null);
    setStatus('');
    try {
      const suggested = await findContextQuestions(draft, platform.backendPlatform, request.signal);
      if (!request.signal.aborted) setQuestions(suggested);
    } catch {
      if (!request.signal.aborted) setStatus('Context suggestions are unavailable. You can still add your own context.');
    } finally {
      if (!request.signal.aborted) setIsChecking(false);
    }
  }

  function addContext() {
    const details = context.trim();
    if (!details) return;

    if (appendComposerContext(composer, isMessage ? details : `Context:\n${details}`, footer())) {
      onClose();
      return;
    }
    setStatus('This draft is unavailable. Copy your context before closing this panel.');
  }

  return (
    <section
      className="analysis-shell context-panel"
      aria-label={`ProPaar context for ${platform.platformName}`}
      role="dialog"
      onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
    >
      <header className="analysis-shell-header">
        <div className="analysis-shell-title-group">
          <ProPaarMark className="h-6 w-6" isDark={isDark} />
          <h1 className="context-panel-title">Add context</h1>
        </div>
        <button className="icon-button" type="button" aria-label="Close ProPaar" onClick={onClose}>&times;</button>
      </header>
      <div className="analysis-shell-body context-panel-body">
        <button type="button" className="context-check" onClick={() => { void checkDraft(); }} disabled={isChecking}>
          {isChecking ? 'Checking draft…' : 'Find missing context'}
        </button>
        {questions && (questions.length > 0 ? (
          <ul className="context-questions" aria-label="Suggested context questions">
            {questions.map((question) => <li key={question}>{question}</li>)}
          </ul>
        ) : <p role="status">No essential details appear to be missing.</p>)}
        <label htmlFor="propaar-context-details">Details to add</label>
        <textarea
          id="propaar-context-details"
          rows={4}
          placeholder="Add background, constraints, or references"
          value={context}
          onChange={(event) => setContext(event.target.value)}
        />
        {status && <p role="status">{status}</p>}
        <button type="button" className="context-add" onClick={addContext} disabled={!context.trim()}>Add to draft</button>
      </div>
    </section>
  );
}
