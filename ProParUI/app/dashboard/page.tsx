"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, CheckCircle2, ChevronDown, Chrome, Coins, Info, LockKeyhole,
  RefreshCw, Sparkles, Star, TrendingUp, X, Send,
} from "lucide-react";
import UserLayout from "@/components/UserLayout";
import { useAuth } from "@/components/AuthContext";
import { useExtensionStatus } from "@/hooks/useExtensionStatus";
import { CHROME_STORE_URL } from "@/lib/constants";
import { productApi } from "@/lib/product-api";
import type { ReviewPlatform, Usage } from "@/lib/auth";
import s from "./dashboard.module.css";

const platforms: Record<ReviewPlatform, { title: string; color: string }> = {
  chatgpt: { title: "ChatGPT", color: "#079875" },
  claude: { title: "Claude", color: "#d36d46" },
  gemini: { title: "Gemini", color: "#536ded" },
  gmail: { title: "Gmail", color: "#d44e5a" },
  linkedin: { title: "LinkedIn", color: "#176cbd" },
};
const ids = Object.keys(platforms) as ReviewPlatform[];

function ScoreTrend({ activity }: Pick<Usage, "activity">) {
  const chronological = [...activity].reverse();
  const points = chronological.map(({ score }, index) => ({
    x: activity.length === 1 ? 150 : 6 + (288 * index) / (activity.length - 1),
    y: 68 - (score * 0.6),
    score,
  }));
  const line = points.map(({ x, y }) => x + "," + y).join(" ");
  return (
    <svg viewBox="0 0 300 76" className={s.chart} role="img" aria-label={"Scores from oldest to newest, " + chronological.map(r => r.score).join(", ")}>
      <defs><linearGradient id="scoreFade" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#4165ef" stopOpacity=".2" /><stop offset="1" stopColor="#4165ef" stopOpacity="0" />
      </linearGradient></defs>
      {[8, 38, 68].map(y => <path key={y} d={`M6 ${y}H294`} stroke="#e5e9ef" strokeDasharray="4 4" />)}
      {points.length > 1 && <>
        <polygon points={`6,74 ${line} 294,74`} fill="url(#scoreFade)" />
        <polyline points={line} stroke="#3c5de3" strokeWidth="2.5" strokeLinejoin="round" fill="none" />
      </>}
      {points.map(({ x, y, score }, i) => (
        <circle key={i} cx={x} cy={y} r="4" fill="white" stroke="#3c5de3" strokeWidth="2.5">
          <title>{`Review ${i + 1} · ${score} / 100`}</title>
        </circle>
      ))}
    </svg>
  );
}

function Insights({ usage }: { usage: Usage }) {
  const { total, remaining, activity, averageScore } = usage;
  const reviewCount = activity.length;
  const [filter, setFilter] = useState<ReviewPlatform | "all">("all");
  const list = filter === "all" ? activity : activity.filter(item => item.platform === filter);
  const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <>
      <section className={s.summary} aria-label="Usage">
        <article className={s.balance}>
          <div className={s.orbits} aria-hidden="true" />
          <div className={s.row}>
            <h2><Coins size={18} /> Credits left</h2>
            <span className={s.tag}>{usage.unlimited ? "Unlimited" : `${total} per day`}</span>
          </div>
          <div className={s.value}>{usage.unlimited ? "Unlimited" : <>{remaining} <span>/ {total}</span></>}</div>
          {!usage.unlimited && <div className={s.meter} aria-hidden="true">
            {Array.from({ length: total }, (_, index) => <i key={index} className={index < remaining ? s.available : ""} />)}
          </div>}
          <p>{usage.unlimited ? "This account can run unlimited reviews." : remaining === 0 ? "All credits used. Your balance resets at midnight Pacific time." : "One credit per completed review. Resets at midnight Pacific time."}</p>
        </article>
        <article className={s.panel}>
          <div className={s.row}>
            <h2><TrendingUp size={18} /> Average prompt score</h2>
            <details className={s.tip}>
              <summary aria-label="About the prompt score"><Info size={16} /></summary>
              <p>ProPaar rates the clarity and context of your original draft on a scale of 0 to 100. This is the mean of the completed reviews in your saved activity.</p>
            </details>
          </div>
          <div className={s.value}>{averageScore ?? "—"} <span>/ 100</span></div>
          {reviewCount ? <ScoreTrend activity={activity} /> : <p>Review a draft to see your first score.</p>}
        </article>
      </section>
      <section className={s.details} aria-label="Review activity">
        <article className={s.panel}>
          <div className={s.row}>
            <h2>Recent reviews <span className={s.count}>{reviewCount}</span></h2>
            <div className={s.select}>
              <select aria-label="Filter reviews by platform" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
                <option value="all">All platforms</option>
                {ids.map(id => <option key={id} value={id}>{platforms[id].title}</option>)}
              </select>
              <ChevronDown size={13} />
            </div>
          </div>
          {list.length ? (
            <ul className={s.activity}>
              {list.map(({ platform, completedAt, score }, index) => (
                <li key={completedAt + index}>
                  <span className={s.dot} style={{ backgroundColor: platforms[platform].color }} />
                  <div><strong>{platforms[platform].title}</strong><time dateTime={completedAt}>{date.format(new Date(completedAt))}</time></div>
                  <span className={s.score} aria-label={score + " out of 100"}>{score} <small>/ 100</small></span>
                </li>
              ))}
            </ul>
          ) : (
            <div className={s.empty}>
              <Sparkles size={24} />
              <strong>{reviewCount ? "No reviews on this platform" : "Your first review starts in the extension"}</strong>
              {reviewCount ? <button onClick={() => setFilter("all")}>Show all reviews</button> :
                <p>Type a draft in ChatGPT, Claude or Gemini and choose <b>Review prompt</b> or press <kbd>Alt+P</kbd>.</p>}
            </div>
          )}
          <p className={s.note}><LockKeyhole size={13} /> Your draft text stays out of this history.</p>
        </article>
        <article className={s.panel}>
          <div className={s.row}><h2>Reviews by platform</h2></div>
          <p>{usage.unlimited ? "Activity shows the latest 1,000 reviews." : `${reviewCount} ${reviewCount === 1 ? "review" : "reviews"} across all platforms`}</p>
          <div className={s.platforms}>
            {ids.map(id => {
              const count = activity.filter(review => review.platform === id).length;
              return (
                <button key={id} aria-pressed={filter === id} onClick={() => setFilter(filter === id ? "all" : id)}>
                  <span className={s.row}>{platforms[id].title}<b>{count}</b></span>
                  <span className={s.track}><span style={{ background: platforms[id].color, width: (reviewCount ? count / reviewCount * 100 : 0) + "%" }} /></span>
                </button>
              );
            })}
          </div>
        </article>
      </section>
    </>
  );
}

function FeedbackForm() {
  const [category, setCategory] = useState<"Idea" | "Issue" | "Experience">("Idea");
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await productApi<{ sent: boolean }>("/feedback", {
        method: "POST",
        body: JSON.stringify({ category, rating, message }),
      });
      setMessage("");
      setStatus("Thanks. Your feedback has been sent to the ProPar team.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send feedback. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.panel} aria-labelledby="feedback-title">
      <div className={s.row}>
        <div><h2 id="feedback-title">Send feedback</h2><p>Share an idea, report an issue, or tell us how ProPar is working for you.</p></div>
      </div>
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-[minmax(160px,.8fr)_1.2fr]">
        <label className="grid content-start gap-2 text-xs font-semibold text-[#526078]">
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)} className="rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm font-normal text-[#27334a] outline-none focus:border-[#7188df]">
            <option>Idea</option><option>Issue</option><option>Experience</option>
          </select>
        </label>
        <fieldset className="grid content-start gap-2">
          <legend className="text-xs font-semibold text-[#526078]">How would you rate ProPar?</legend>
          <div className="flex gap-1" role="radiogroup" aria-label="Product rating">
            {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} out of 5 stars`} onClick={() => setRating(value)} className="rounded-lg p-1.5 text-[#d49a25] hover:bg-[#fff8e7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7188df]"><Star size={19} fill={rating >= value ? "currentColor" : "none"} /></button>)}
          </div>
        </fieldset>
        <label className="grid gap-2 text-xs font-semibold text-[#526078] sm:col-span-2">
          Feedback
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} required minLength={1} maxLength={1200} rows={4} placeholder="What should we know?" className="resize-y rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm font-normal leading-relaxed text-[#27334a] outline-none placeholder:text-[#9aa3b1] focus:border-[#7188df]" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <p className="text-[11px] text-[#7b8493]">Your feedback is associated with your account. Draft text is not attached.</p>
          <button type="submit" disabled={!message.trim() || busy} className="inline-flex items-center gap-2 rounded-xl bg-[#172746] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#263e6c] disabled:cursor-not-allowed disabled:opacity-50"><Send size={13} />{busy ? "Sending…" : "Send feedback"}</button>
        </div>
        {status && <p role="status" className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 sm:col-span-2"><CheckCircle2 size={15} />{status}</p>}
        {error && <p role="alert" className="text-xs text-red-600 sm:col-span-2">{error}</p>}
      </form>
    </section>
  );
}

function Dashboard() {
  const { user, refreshUser, error } = useAuth();
  const { isInstalled, canInstall, browserName } = useExtensionStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [manage, setManage] = useState(false);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void refreshUser(); };
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(interval);
    };
  }, [refreshUser]);

  return (
    <div className={s.dashboard}>
      <header className={s.intro}>
        <div>
          <p className={s.kicker}>Dashboard</p>
          <h1>Welcome, <em>{user?.name.trim().split(/\s+/)[0]}</em></h1>
        </div>
        <button className={s.refresh} disabled={refreshing} onClick={async () => {
          setRefreshing(true);
          try { await refreshUser(); } finally { setRefreshing(false); }
        }}><RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh</button>
      </header>
      {(error || !user?.usage) && <p className={s.warning} role="alert">{error || "Usage is unavailable. Refresh to check your balance."}</p>}
      {user?.usage && <Insights key={user.id} usage={user.usage} />}
      <section id="extension-settings" className={s.extension}>
        <div className={s.chrome}><Chrome size={21} /></div>
        <div>
          <h2>{isInstalled ? <>{browserName} extension installed <CheckCircle2 size={16} color="#078865" /></> : "Get the ProPaar extension"}</h2>
          <p>{isInstalled ? "Use your credits in ChatGPT, Claude, Gemini, LinkedIn and Gmail." : canInstall ? "Install it in this browser to review your drafts." : "Open this dashboard in Chrome to install ProPaar."}{" "}
            <Link href="/#how-to-use" className="font-medium text-accent underline underline-offset-2">See the step-by-step guide</Link>
          </p>
          {manage && <p>Open <code>chrome://extensions</code> and find ProPaar. You can disable it, change its site access or select Remove.</p>}
        </div>
        {isInstalled ? <button aria-expanded={manage} onClick={() => setManage(!manage)}>{manage ? <>Close <X size={14} /></> : "Manage"}</button>
          : canInstall && <a href={CHROME_STORE_URL} target="_blank" rel="noopener noreferrer">Add to Chrome <ArrowUpRight size={15} /></a>}
      </section>
      <FeedbackForm />
      <footer className={s.footer}><Link href="/profile">View profile <ArrowUpRight size={14}/></Link><Link href="/privacy">Privacy</Link></footer>
    </div>
  );
}

export default function DashboardPage() {
  return <UserLayout><Dashboard /></UserLayout>;
}
