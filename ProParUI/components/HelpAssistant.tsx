"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { productApi } from "@/lib/product-api";

type ChatMessage = { role: "user" | "assistant"; text: string };
type HelpResponse = { answer: string };

const WELCOME: ChatMessage = {
  role: "assistant",
  text: "Hi, I’m the ProPaar guide. Ask me about installing the extension, reviewing a prompt, your account, or writing style settings.",
};

export default function HelpAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy, open]);

  async function send(text = question) {
    const clean = text.trim();
    if (!clean || busy) return;
    const previous = messages.slice(1);
    const history: { question: string; answer: string }[] = [];
    for (let index = 0; index < previous.length - 1; index += 1) {
      const user = previous[index];
      const answer = previous[index + 1];
      if (user?.role === "user" && answer?.role === "assistant") {
        history.push({ question: user.text, answer: answer.text });
      }
    }

    setMessages((current) => [...current, { role: "user", text: clean }]);
    setQuestion("");
    setError("");
    setBusy(true);
    try {
      const result = await productApi<HelpResponse>("/help", {
        method: "POST",
        body: JSON.stringify({ question: clean, history: history.slice(-3) }),
      });
      setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The help assistant is unavailable. Try again shortly.");
    } finally {
      setBusy(false);
      window.setTimeout(() => input.current?.focus(), 0);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[80] flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
      {open && (
        <section
          role="dialog"
          aria-label="ProPaar product help"
          className="flex h-[min(620px,calc(100dvh-110px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-[22px] border border-[#dfe4ed] bg-white shadow-[0_24px_80px_-28px_rgba(15,23,42,.35)]"
        >
          <header className="flex items-center gap-3 bg-[#101827] px-4 py-4 text-white">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/10"><Sparkles size={18} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">ProPaar help</h2>
              <p className="mt-0.5 text-xs text-white/65">Ask about the product and how to use it</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close help" className="rounded-full p-2 text-white/70 transition hover:bg-white/10 hover:text-white">
              <X size={17} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7f8fa] px-3.5 py-4" aria-live="polite">
            {messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${message.role === "user" ? "rounded-br-md bg-[#1c2b48] text-white" : "rounded-bl-md border border-[#e8ebf0] bg-white text-[#263248]"}`}>
                  {message.text}
                </p>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs text-[#778197]" role="status"><LoaderCircle size={14} className="animate-spin" /> ProPaar is checking the guide…</div>}
            {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <div ref={end} />
          </div>

          <form onSubmit={(event) => { event.preventDefault(); void send(); }} className="border-t border-[#e8ebf0] bg-white p-3">
            <div className="flex items-center gap-2 rounded-2xl border border-[#dfe4ed] bg-white p-1.5 pl-3 focus-within:border-[#7188df] focus-within:ring-2 focus-within:ring-[#7188df]/15">
              <input
                ref={input}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={600}
                placeholder="Ask a product question…"
                aria-label="Ask ProPaar a question"
                className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-[#172033] outline-none placeholder:text-[#929bad]"
              />
              <button type="submit" disabled={!question.trim() || busy} aria-label="Send question" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#1c2b48] text-white transition hover:bg-[#30456f] disabled:cursor-not-allowed disabled:opacity-40">
                <Send size={15} />
              </button>
            </div>
            <p className="mt-2 px-1 text-xs leading-snug text-[#59657b]">Gemini answers from the ProPaar product guide. Don’t include passwords or private information.</p>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close ProPaar help" : "Open ProPaar help"}
        aria-expanded={open}
        className="flex h-12 w-12 items-center justify-center gap-2.5 rounded-full bg-[#14223c] sm:h-14 sm:w-auto sm:px-4 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(20,34,60,.55)] transition hover:-translate-y-0.5 hover:bg-[#233a65] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7188df]"
      >
        {open ? <X size={18} /> : <MessageCircle size={19} />}
        <span className="hidden sm:inline">{open ? "Close help" : "Ask ProPaar"}</span>
      </button>
    </div>
  );
}
