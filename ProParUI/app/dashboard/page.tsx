"use client";

import { useState, useEffect } from "react";
import UserLayout from "@/components/UserLayout";
import { useAuth } from "@/components/AuthContext";
import { useExtensionStatus } from "@/hooks/useExtensionStatus";
import { CHROME_STORE_URL } from "@/lib/constants";
import { getDailyQuotaStatus, type DailyQuotaStatus } from "@/lib/quotaManager";
import {
  FileText,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Zap,
  Trash2,
  ExternalLink,
  Info,
  X,
  Sparkles,
  Search,
} from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const { isInstalled, browserName, canInstall } = useExtensionStatus();
  const [quota, setQuota] = useState<DailyQuotaStatus>({
    used: 3,
    total: 15,
    remaining: 12,
    percentage: 20,
    resetDate: new Date().toISOString().split("T")[0],
  });
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    setQuota(getDailyQuotaStatus());
  }, []);

  const sampleScans = [
    {
      id: "1",
      title: "LinkedIn Outreach to Product Lead",
      platform: "LinkedIn",
      date: "2 hours ago",
      status: "Clean",
      score: "96%",
    },
    {
      id: "2",
      title: "Email draft to CEO about roadmap updates",
      platform: "Gmail",
      date: "Yesterday",
      status: "Missing Context",
      score: "78%",
    },
    {
      id: "3",
      title: "ChatGPT Prompt for code review assistance",
      platform: "ChatGPT",
      date: "3 days ago",
      status: "Clean",
      score: "94%",
    },
    {
      id: "4",
      title: "Claude.ai prompt for marketing copy generation",
      platform: "Claude",
      date: "4 days ago",
      status: "Tone Alert",
      score: "82%",
    },
  ];

  const filteredScans = sampleScans.filter((scan) =>
    scan.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    scan.platform.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <UserLayout>
      <div className="space-y-8 pb-12" id="extension-settings">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50/60 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
              <Sparkles size={12} />
              Alpha Tier · 15 Requests / Day
            </div>
            <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B0D12]">
              Welcome back, <span className="italic">{user?.name || "User"}</span>
            </h1>
            <p className="text-[15px] text-[#8A8F98] mt-1">
              Track your daily writing analytics, extension connection status, and scans.
            </p>
          </div>
          {isInstalled && (
            <button
              onClick={() => setShowRemoveModal(true)}
              className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50/50 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100/70"
            >
              <Trash2 size={14} />
              Remove / Manage Extension
            </button>
          )}
        </div>

        {/* Daily Request Quota Meter (15 Requests/Day) */}
        <div className="rounded-2xl border border-line bg-gradient-to-br from-ink via-slate-900 to-gray-900 p-6 text-white shadow-lift relative overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-accent/20 blur-3xl" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                <Zap size={14} className="fill-accent" />
                Daily Analysis Quota
              </div>
              <h2 className="text-2xl font-semibold text-white">
                {quota.used} <span className="text-base font-normal text-gray-400">/ {quota.total} requests used today</span>
              </h2>
              <p className="text-xs text-gray-400">
                Resets daily at 00:00 UTC · {quota.remaining} remaining analysis requests available today.
              </p>
            </div>

            <div className="w-full md:w-72 space-y-2">
              <div className="flex justify-between text-xs font-medium text-gray-300">
                <span>Usage Progress</span>
                <span className="font-semibold text-white">{quota.percentage}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-white/10 p-0.5 backdrop-blur-sm">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${Math.max(quota.percentage, 5)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-gray-400">
                <span>0</span>
                <span>15 / day limit</span>
              </div>
            </div>
          </div>
        </div>

        {/* Extension Connection Status */}
        <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
          <h2 className="text-[16px] font-semibold text-[#0B0D12] mb-4">
            {browserName} Extension Status
          </h2>
          {!canInstall ? (
            <p className="rounded-xl bg-blue-50 p-5 text-[14px] text-[#0B0D12]">
              Open ProPaar in desktop Chrome to install the extension.
            </p>
          ) : isInstalled ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-green-50/70 border border-green-200/80 p-5">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="rounded-full bg-green-100 p-2.5 text-green-600 shrink-0">
                  <ShieldCheck className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-[15px] font-semibold text-green-950 flex items-center gap-2">
                    <span>ProPaar Alpha is Active & Installed</span>
                    <span className="rounded-full bg-green-200 px-2 py-0.5 text-[10px] font-bold text-green-900 uppercase">
                      Live
                    </span>
                  </p>
                  <p className="text-[13px] text-green-800 mt-0.5">
                    Ready to review drafts in ChatGPT, Claude, Gemini, Gmail, and LinkedIn on {browserName}.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRemoveModal(true)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-all"
              >
                <Trash2 size={13} />
                Remove Extension
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-gradient-to-r from-blue-50/50 to-indigo-50/30 border border-blue-100/80 p-5">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="rounded-full bg-blue-100 p-2.5 text-[#2F5DE0] shrink-0">
                  <Info className="h-6 w-6 text-[#2F5DE0]" />
                </div>
                <div>
                  <p className="text-[14.5px] font-semibold text-[#0B0D12]">
                    Extension is not installed in {browserName}
                  </p>
                  <p className="text-[13px] text-[#8A8F98] mt-0.5">
                    Add ProPaar Alpha to {browserName} to find missing details and add context to your drafts.
                  </p>
                </div>
              </div>
              <a
                href={CHROME_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0B0D12] px-5 py-2.5 text-[13.5px] font-medium text-white shadow-sm transition-all hover:bg-gray-800 active:scale-[0.98]"
              >
                Add to {browserName} →
              </a>
            </div>
          )}
        </div>

        {/* Quick Stats Grid */}
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#8A8F98]">Total Scans</span>
              <FileText className="h-5 w-5 text-[#2F5DE0]" />
            </div>
            <p className="mt-2 text-3xl font-semibold text-[#0B0D12]">48</p>
            <p className="mt-1 text-[12px] text-green-600">↑ 12% from last week</p>
          </div>

          <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#8A8F98]">Average Clarity Score</span>
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <p className="mt-2 text-3xl font-semibold text-[#0B0D12]">92%</p>
            <p className="mt-1 text-[12px] text-[#8A8F98]">Highly readable & concise</p>
          </div>

          <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#8A8F98]">Saved Drafts</span>
              <Clock className="h-5 w-5 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-semibold text-[#0B0D12]">7</p>
            <p className="mt-1 text-[12px] text-[#8A8F98]">Ready to send</p>
          </div>
        </div>

        {/* Recent Scan History */}
        <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <h2 className="text-[16px] font-semibold text-[#0B0D12]">Recent Prompt Scans</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search scans..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="rounded-full border border-line bg-mist/50 pl-8 pr-3 py-1 text-xs text-ink placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>

          <div className="divide-y divide-[#E7E9EC]">
            {filteredScans.length > 0 ? (
              filteredScans.map((scan) => (
                <div key={scan.id} className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0">
                  <div className="space-y-0.5">
                    <p className="text-[14.5px] font-medium text-[#0B0D12]">{scan.title}</p>
                    <div className="flex items-center gap-2 text-[12px] text-[#8A8F98]">
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                        {scan.platform}
                      </span>
                      <span>·</span>
                      <span>{scan.date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-semibold text-gray-700">{scan.score}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        scan.status === "Clean"
                          ? "bg-green-50 text-green-700 border border-green-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {scan.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-gray-400">No prompt scans found matching your search.</p>
            )}
          </div>
        </div>

        {/* Remove Extension Guidance Modal */}
        {showRemoveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-lift relative">
              <button
                onClick={() => setShowRemoveModal(false)}
                className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 text-red-600 mb-3">
                <Trash2 size={22} />
                <h3 className="text-lg font-semibold text-ink">How to Remove ProPaar Extension</h3>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed mb-4">
                You can easily remove or turn off ProPaar from your browser extensions manager:
              </p>

              <ol className="space-y-3 text-xs text-gray-700 mb-6">
                <li className="flex items-start gap-2.5 rounded-xl border border-line bg-mist/50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-white font-bold text-[10px]">
                    1
                  </span>
                  <div>
                    <span className="font-semibold">Open Extension Manager:</span> Type{" "}
                    <code className="rounded bg-gray-200 px-1 py-0.5 font-mono text-[11px]">chrome://extensions</code>{" "}
                    in your address bar, or right-click the ProPaar icon in your browser toolbar.
                  </div>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-line bg-mist/50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-white font-bold text-[10px]">
                    2
                  </span>
                  <div>
                    <span className="font-semibold">Click Remove:</span> Locate <strong>ProPaar Alpha</strong> and click{" "}
                    <span className="font-semibold text-red-600">Remove</span> (or toggle off the switch to disable).
                  </div>
                </li>
              </ol>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowRemoveModal(false)}
                  className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
