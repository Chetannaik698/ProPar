"use client";

import { useState } from "react";
import { BrainCircuit, CircleCheck, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import UserLayout from "@/components/UserLayout";
import { useAuth } from "@/components/AuthContext";
import { productApi } from "@/lib/product-api";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const learnedStyle = user?.style;
  const feedbackCount = learnedStyle?.feedbackCount ?? 0;
  const corrections = learnedStyle?.corrections ?? [];

  async function updateStyle(action: "enable" | "disable" | "reset") {
    setBusy(true);
    setError("");
    try {
      await productApi("/style", { method: "PUT", body: JSON.stringify({ action }) });
      await refreshUser();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your writing style setting.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <UserLayout>
      <div className="space-y-7">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.16em] text-[#4966c8]">Your account</p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B0D12]">Settings</h1>
          <p className="mt-1 text-[14px] text-[#788398]">Choose whether ProPar should personalize future reviews from your usage and feedback.</p>
        </div>

        <section className="rounded-2xl border border-[#E7E9EC] bg-white p-5 shadow-sm sm:p-7" aria-labelledby="style-title">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-2xl">
              <h2 id="style-title" className="flex items-center gap-2 text-[16px] font-semibold text-[#0B0D12]"><BrainCircuit size={18} className="text-[#2F5DE0]" /> Learn from my usage</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#737d8e]">When enabled, ProPaar can use up to six recent messages from the currently open ChatGPT, Claude, or Gemini conversation to understand references and your style. You can rate improved prompts as helpful or choose what needs work. ProPaar saves compact style tags and feedback categories to personalize your future reviews; it does not save prompt or response text in this learning profile. This updates your private ProPaar preferences; it does not retrain the external AI model. Your current request always takes priority. Turn this off or reset it to clear the learned profile.</p>
              {learnedStyle?.enabled && <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-[#52617a]"><Sparkles size={14} className="mt-0.5 shrink-0 text-[#4966c8]" />{learnedStyle.samples} recent review{learnedStyle.samples === 1 ? "" : "s"} considered and {feedbackCount} feedback rating{feedbackCount === 1 ? "" : "s"} learned{learnedStyle.traits.length ? `: ${learnedStyle.traits.join(", ")}` : ". Your preferences will become clearer as you use ProPaar."}{corrections.length ? ` Repeated adjustments: ${corrections.slice(0, 2).map(({ reason }) => reason.replaceAll("_", " ")).join(", ")}.` : ""}</p>}
              {error && <p className="mt-3 text-[12px] text-red-600" role="alert">{error}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {learnedStyle?.enabled && <button type="button" disabled={busy} onClick={() => void updateStyle("reset")} className="inline-flex items-center gap-1.5 rounded-xl border border-[#e1e5ed] px-3 py-2.5 text-xs font-medium text-[#556176] transition hover:bg-[#f8f9fb] disabled:opacity-50"><RotateCcw size={13} /> Reset learning</button>}
              <button type="button" disabled={busy} onClick={() => void updateStyle(learnedStyle?.enabled ? "disable" : "enable")} className={`inline-flex min-w-[112px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition disabled:opacity-50 ${learnedStyle?.enabled ? "bg-[#52617a] hover:bg-[#3d4a60]" : "bg-[#172746] hover:bg-[#263e6c]"}`}>
                {busy ? <LoaderCircle size={14} className="animate-spin" /> : learnedStyle?.enabled ? <CircleCheck size={14} /> : null}
                {learnedStyle?.enabled ? "Turn off" : "Turn on"}
              </button>
            </div>
          </div>
          <div className="mt-6 rounded-xl bg-[#f7f8fb] px-4 py-3.5">
            <p className="text-[12px] font-semibold text-[#35435d]">Use ProPar while you write</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#778398]">On ChatGPT, Claude, and Gemini, type a draft, then select <b>Review prompt</b> or press <kbd className="rounded border border-[#dce2ed] bg-white px-1.5 py-0.5 font-mono text-[10px]">Alt+P</kbd>. Your message is not sent until you send it from the AI site.</p>
          </div>
        </section>
      </div>
    </UserLayout>
  );
}
