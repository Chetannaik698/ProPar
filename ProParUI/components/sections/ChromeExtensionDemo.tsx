"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Check, ChevronDown, Copy, MousePointer2 } from "lucide-react";
import { CHROME_STORE_URL } from "@/lib/constants";

const examples = [
  {
    name: "AI chats",
    where: "ChatGPT, Claude or Gemini",
    start: "Type a draft in ChatGPT, Claude or Gemini. Leave it unsent.",
    review: <>Click <strong>Review prompt</strong> below your draft or press <kbd>Alt + P</kbd>. Answer any follow-up questions.</>,
    before: "Help me prepare for my interview.",
    after: "Act as a hiring manager for a junior design role. Ask me one question at a time, then give feedback on each answer.",
    action: "Replace Prompt",
  },
  {
    name: "Gmail",
    where: "Gmail",
    start: <>Open Gmail and click <strong>Compose</strong>. Look for the ProPaar icon in the compose window.</>,
    review: <>Click the icon, choose your goal and fill in the details. Select <strong>Generate Email</strong>.</>,
    before: "Ask my professor for a two-day extension.",
    after: "Dear Professor Rao, could I submit my report on Friday instead of Wednesday? I need two more days to verify the results.",
    action: "Insert into Gmail",
  },
  {
    name: "LinkedIn",
    where: "LinkedIn",
    start: <>Open LinkedIn and choose <strong>Start a post</strong>. Look for the ProPaar icon in the post editor.</>,
    review: <>Click the icon, choose a goal and add the details. Select <strong>Generate &amp; Review Post</strong>.</>,
    before: "Share a lesson from our first product launch.",
    after: "Our first five testers all paused at the same step. Replacing one vague button label fixed it. What did your first testers teach you?",
    action: "Replace Post",
  },
];

export default function ChromeExtensionDemo() {
  const [active, setActive] = useState(0);
  const example = examples[active];
  const steps = [
    {
      title: "Set up desktop Chrome",
      detail: <><a className="focus-ring font-medium text-accent underline underline-offset-2" href="/auth/login?redirect=/dashboard">Sign in to ProPaar</a>, then select <a className="focus-ring font-medium text-accent underline underline-offset-2" href={CHROME_STORE_URL} target="_blank" rel="noopener noreferrer">Add to Chrome<ArrowUpRight className="inline" size={14} aria-hidden /></a> in the same profile. Confirm with <strong>Add extension</strong>.</>,
    },
    { title: active === 0 ? "Write your prompt" : "Open the editor", detail: example.start },
    { title: "Get a review", detail: example.review },
    {
      title: "Check the suggestion",
      detail: <>Choose <strong>{example.action}</strong> to update the draft or <strong>Copy</strong> to use it elsewhere. Edit it before you {active === 2 ? "post" : "send"}.</>,
    },
  ];

  return (
    <section id="how-to-use" aria-labelledby="guide-heading" className="scroll-mt-20 border-y border-line bg-mist/60 py-14 md:py-20">
      <div className="container-content">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow mb-3 text-accent-deep">How to use ProPaar</p>
            <h2 id="guide-heading" className="section-heading">Your first review, <em>step by step.</em></h2>
          </div>
          <div role="group" aria-label="Choose where you write" className="inline-flex w-fit max-w-full rounded-full border border-line bg-white p-1 shadow-soft">
            {examples.map(({ name }, index) => (
              <button type="button" key={name} aria-pressed={active === index} aria-controls="guide-example"
                onClick={() => setActive(index)}
                className={`focus-ring rounded-full px-3 py-2.5 text-sm font-medium sm:px-5 ${active === index ? "bg-ink text-white" : "text-ink-soft hover:bg-mist"}`}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div id="guide-example" className="mt-8 grid items-center gap-9 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
          <ol className="space-y-6">
            {steps.map(({ title, detail }, index) => (
              <li key={index} className="relative flex gap-4">
                {index < 3 && <span aria-hidden className="absolute -bottom-6 left-4 top-8 w-px bg-accent/20" />}
                <span aria-hidden className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-sm text-white">{index + 1}</span>
                <div>
                  <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <figure aria-label={example.where + " review example"} className="rounded-[1.75rem] border border-accent/10 bg-accent-soft p-4 sm:p-8">
            <figcaption className="mb-5 flex items-center justify-between gap-3 text-[13px] font-medium text-accent-deep">
              <span>{example.where}</span><span className="text-xs uppercase tracking-widest">Example</span>
            </figcaption>
            <div className="rounded-2xl border border-white bg-white p-5 shadow-soft">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#616773]">{active === 0 ? "Your draft" : "Your goal"}</div>
              <p className="text-[15px] leading-relaxed">{example.before}</p>
              <div className="relative mt-4 flex w-fit items-center gap-2 rounded-full bg-ink py-2 pl-3 pr-5 text-sm font-medium text-white">
                <Image src="/logo.png" width={18} height={18} alt="" className="brightness-0 invert" />
                {active === 0 ? "Review prompt" : "ProPaar"}
                {active === 0 && <kbd className="rounded border border-white/30 px-1.5 text-xs">Alt + P</kbd>}
                <MousePointer2 aria-hidden className="absolute -bottom-2 -right-1 fill-accent text-white drop-shadow" size={24} />
              </div>
            </div>
            <ArrowDown size={22} aria-hidden className="mx-auto my-2 text-accent" />
            <div className="rounded-2xl border border-accent/10 bg-white p-5 shadow-card">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-deep">
                <Check size={16} aria-hidden /> Suggested {["prompt", "email", "post"][active]}
              </div>
              <p className="text-[15px] leading-relaxed text-ink">{example.after}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] font-medium">
                <span className="rounded-lg bg-accent px-3 py-2 text-white">{example.action}</span>
                <span className="flex items-center gap-1 text-ink-soft"><Copy aria-hidden size={14} /> Copy</span>
              </div>
            </div>
            <p className="mt-5 text-center text-sm text-ink-soft">Only you can send or post your draft.</p>
          </figure>
        </div>
        <details className="group mt-8 border-t border-line pt-5">
          <summary className="focus-ring flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-accent-deep">
            <ChevronDown size={17} className="group-open:rotate-180" aria-hidden /> Can’t find the ProPaar button?
          </summary>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-soft">
            Refresh tabs that were open during installation. In Chrome’s Extensions menu, check that ProPaar is enabled and has access to this site. Sign in with the same Chrome profile. In an AI chat, type a few words before looking for the review bar.
          </p>
        </details>
      </div>
    </section>
  );
}
