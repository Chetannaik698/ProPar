"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fadeUp, viewportOnce } from "@/animations/variants";
import type { Platform, PlatformContent } from "@/types";

const TABS: PlatformContent[] = [
  {
    id: "chatgpt",
    label: "ChatGPT",
    before: "write a plan to grow our newsletter",
    after: "The audience is B2B. We have around 4,000 subscribers and a 31% open rate. Our priority is referrals over paid acquisition.",
    findings: ["Goal detected: subscriber growth", "Missing context: audience size, open rate", "Blind spot: budget assumption unstated"],
  },
  {
    id: "claude",
    label: "Claude",
    before: "summarize this contract for me",
    after: "I’m a non-lawyer founder. The termination and liability clauses matter most to this decision.",
    findings: ["Goal detected: risk-focused summary", "Missing context: reader's legal background", "Blind spot: which clauses matter most"],
  },
  {
    id: "gemini",
    label: "Gemini",
    before: "help me plan a product launch",
    after: "We’re launching a Chrome extension for knowledge workers. Product Hunt is the primary channel and the launch window is two weeks.",
    findings: ["Goal detected: launch sequencing", "Missing context: product type, channel", "Blind spot: pre-launch prep window"],
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    before: "Excited to share I'm joining a new company as Head of Design!",
    after: "I’ll be at Fieldstone, leading a team of six across product and brand.",
    findings: ["Missing context: company, role scope", "Blind spot: no acknowledgment of past team", "Context to add: size of new team"],
  },
  {
    id: "email",
    label: "Gmail",
    before: "Hey, can we push the deadline?",
    after: "The vendor assets are late. Tuesday would give us time to finish, and the rest of the schedule is on track.",
    findings: ["Missing context: reason for delay", "Blind spot: no proposed new date", "Context to add: effect on the rest of the schedule"],
  },
];

export default function ProductPreview() {
  const [active, setActive] = useState<Platform>("chatgpt");
  const activeTab = TABS.find((t) => t.id === active)!;

  return (
    <section id="platforms" className="py-24 md:py-32">
      <div className="container-content">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          variants={fadeUp}
          className="mb-14 max-w-[56ch]"
        >
          <p className="eyebrow mb-5">Product preview</p>
          <h2 className="section-heading">Add relevant context wherever you write.</h2>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          variants={fadeUp}
          className="rounded-[1.5rem] border border-line bg-white shadow-lift"
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-line px-3 py-2.5">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActive(tab.id)}
                className={`focus-ring shrink-0 rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors ${
                  active === tab.id
                    ? "bg-ink text-white"
                    : "text-ink-faint hover:bg-mist hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="min-h-[320px] p-4 sm:p-6 md:p-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="grid gap-8 md:grid-cols-2"
              >
                <div>
                  <p className="mb-2.5 text-[12px] font-medium uppercase tracking-wide text-ink-faint">
                    Original draft
                  </p>
                  <div className="rounded-xl border border-line bg-mist/50 p-4 font-mono text-[14px] leading-relaxed text-ink-soft">
                    {activeTab.before}
                  </div>
                  <div className="mt-4 space-y-2">
                    {activeTab.findings.map((f) => (
                      <div key={f} className="text-[12.5px] leading-snug text-ink-faint">
                        · {f}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2.5 text-[12px] font-medium uppercase tracking-wide text-accent">
                    Context to add
                  </p>
                  <div className="rounded-xl border border-accent/25 bg-accent-soft/60 p-4 font-mono text-[14px] leading-relaxed text-ink">
                    {activeTab.after}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
