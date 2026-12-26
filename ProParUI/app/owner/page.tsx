"use client";

import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, CircleAlert, RefreshCw, Users, Activity, MessageSquareText } from "lucide-react";
import UserLayout from "@/components/UserLayout";
import { useAuth } from "@/components/AuthContext";
import { productApi } from "@/lib/product-api";
import s from "./owner.module.css";

type OwnerData = {
  registered: number;
  signups: number;
  days: number;
  active: number;
  reviews: number;
  average: number | null;
  trend: { date: string; active: number; reviews: number }[];
  platforms: { platform: string; count: number }[];
  feedback: { _id: string; name: string; category: string; rating: number; message: string; createdAt: string }[];
  feedbackCount: number;
  pages: number;
};

const platformNames: Record<string, string> = {
  chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", gmail: "Gmail", linkedin: "LinkedIn",
};

function Stat({ label, value, note, icon: Icon }: { label: string; value: string | number; note: string; icon: typeof Users }) {
  return <article className={s.stat}><div className={s.statTop}><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><p>{note}</p></article>;
}

function OwnerContent() {
  const { user } = useAuth();
  const [days, setDays] = useState<7 | 30>(7);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OwnerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!user?.owner) return;
    let active = true;
    setLoading(true);
    setError("");
    void productApi<OwnerData>(`/owner?days=${days}&page=${page}`)
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load owner analytics."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, page, refreshCount, user?.owner]);

  if (!user?.owner) {
    return <div className={s.restricted}><CircleAlert size={22} /><h1>Owner access required</h1><p>This dashboard is available to the ProPar owner account only.</p></div>;
  }

  const maxReviews = Math.max(1, ...(data?.trend.map((day) => day.reviews) ?? []));
  const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div><p className={s.kicker}>Private workspace</p><h1>Owner analytics</h1><p className={s.subhead}>Product usage and user feedback, visible only to {user.email}.</p></div>
        <label className={s.range}><CalendarDays size={15} /><span className="sr-only">Analytics date range</span><select value={days} onChange={(event) => { setDays(Number(event.target.value) as 7 | 30); setPage(1); }}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label>
      </header>

      {error && <div className={s.error} role="alert"><CircleAlert size={16} />{error}<button type="button" onClick={() => setRefreshCount((value) => value + 1)} aria-label="Retry analytics"><RefreshCw size={14} /></button></div>}
      {loading && !data ? <div className={s.loading}><RefreshCw size={18} className="animate-spin" /> Loading usage data…</div> : data && <>
        <section className={s.stats} aria-label="Product usage summary">
          <Stat label="Registered users" value={data.registered.toLocaleString()} note="All accounts" icon={Users} />
          <Stat label="New users" value={data.signups.toLocaleString()} note={`Joined in the last ${days} days`} icon={Activity} />
          <Stat label="Active users" value={data.active.toLocaleString()} note="Completed at least one review in range" icon={BarChart3} />
          <Stat label="Completed reviews" value={data.reviews.toLocaleString()} note={data.average === null ? "No scores in this period" : `Average score ${data.average} / 100`} icon={MessageSquareText} />
        </section>

        <section className={s.panel}>
          <div className={s.panelHeading}><div><h2>Review activity</h2><p>Completed reviews per day. Draft content is not included.</p></div><span className={s.legend}><i /> Reviews</span></div>
          <div className={s.chart} role="img" aria-label={`${data.reviews} completed reviews over the last ${days} days`}>
            {data.trend.map((day, index) => <div className={s.chartDay} key={day.date} title={`${day.date}: ${day.reviews} reviews, ${day.active} active users`}>
              <div className={s.barTrack}><span className={s.bar} style={{ height: `${Math.max(day.reviews ? 5 : 0, day.reviews / maxReviews * 100)}%` }} /></div>
              {(days === 7 || index % 5 === 0 || index === data.trend.length - 1) && <span className={s.tick}>{dateFormat.format(new Date(`${day.date}T12:00:00Z`))}</span>}
            </div>)}
          </div>
        </section>

        <section className={s.lower}>
          <article className={s.panel}>
            <div className={s.panelHeading}><div><h2>Platform usage</h2><p>Reviews completed in this date range.</p></div></div>
            {data.platforms.length ? <ul className={s.platformList}>{data.platforms.map((item) => <li key={item.platform}><div><span>{platformNames[item.platform] ?? item.platform}</span><b>{item.count}</b></div><span className={s.platformTrack}><i style={{ width: `${data.reviews ? (item.count / data.reviews) * 100 : 0}%` }} /></span></li>)}</ul> : <p className={s.empty}>No completed reviews in this period.</p>}
          </article>

          <article className={s.panel}>
            <div className={s.panelHeading}><div><h2>User feedback</h2><p>{data.feedbackCount.toLocaleString()} submissions across ProPar.</p></div></div>
            {data.feedback.length ? <div className={s.feedbackList}>{data.feedback.map((item) => <article className={s.feedback} key={item._id}>
              <div className={s.feedbackTop}><strong>{item.name}</strong><time dateTime={item.createdAt}>{dateTimeFormat.format(new Date(item.createdAt))}</time></div>
              <div className={s.feedbackMeta}><span>{item.category}</span><span aria-label={`${item.rating} out of 5 stars`}>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</span></div>
              <p>{item.message}</p>
            </article>)}</div> : <p className={s.empty}>No feedback has been sent yet.</p>}
            {data.pages > 1 && <div className={s.pagination}><span>Page {page} of {data.pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Previous feedback page"><ChevronLeft size={16} /></button><button type="button" disabled={page >= data.pages} onClick={() => setPage((value) => Math.min(data.pages, value + 1))} aria-label="Next feedback page"><ChevronRight size={16} /></button></div></div>}
          </article>
        </section>
      </>}
    </div>
  );
}

export default function OwnerPage() {
  return <UserLayout><OwnerContent /></UserLayout>;
}
