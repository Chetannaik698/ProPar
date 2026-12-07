import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUp, Mic } from 'lucide-react';
import { ProPaarExtension } from '../src/app/ProPaarExtension';
import '../src/styles/index.css';

export function Preview() {
  return (
    <div className="min-h-screen bg-canvas p-8 font-sans text-ink">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-end justify-center">
        <form className="relative mb-10 w-full max-w-3xl rounded-[28px] border border-line bg-white p-4 shadow-sm">
          <textarea id="prompt-textarea" aria-label="Draft" defaultValue="Build me a gym website" className="m-0 min-h-20 w-full text-sm leading-6 text-zinc-700" />
          <div className="flex items-center justify-end gap-1">
            <button aria-label="Voice input" className="flex h-9 w-9 items-center justify-center rounded-xl bg-transparent" type="button">
              <Mic className="h-5 w-5" />
            </button>
            <button aria-label="Send prompt" className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-white" type="button">
              <ArrowUp className="h-5 w-5" />
            </button>
          </div>
        </form>
      </div>
      <div className="pointer-events-none fixed inset-0 z-50"><ProPaarExtension /></div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
