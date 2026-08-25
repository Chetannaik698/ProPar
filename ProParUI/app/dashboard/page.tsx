"use client";

import UserLayout from "@/components/UserLayout";
import { useAuth } from "@/components/AuthContext";
import { useExtensionStatus } from "@/hooks/useExtensionStatus";
import { FileText, CheckCircle2, Clock, ShieldCheck } from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const { isInstalled, browserName } = useExtensionStatus();

  return (
    <UserLayout>
      <div className="space-y-8">
        {/* Welcome */}
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B0D12]">
            Welcome back, <span className="italic">{user?.name}</span>
          </h1>
          <p className="text-[15px] text-[#8A8F98] mt-1">
            Here is an overview of your writing analytics and active integrations.
          </p>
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
              <span className="text-[14px] font-medium text-[#8A8F98]">Clarity Score</span>
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <p className="mt-2 text-3xl font-semibold text-[#0B0D12]">92%</p>
            <p className="mt-1 text-[12px] text-[#8A8F98]">Highly readable</p>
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

        {/* Extensions status */}
        <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
          <h2 className="text-[16px] font-semibold text-[#0B0D12] mb-4">
            {browserName} Extension Status
          </h2>
          {isInstalled ? (
            <div className="flex items-center gap-4 rounded-xl bg-green-50/70 border border-green-200/80 p-5">
              <div className="rounded-full bg-green-100 p-2 text-green-600">
                <ShieldCheck className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-green-950 flex items-center gap-2">
                  <span>ProPaar Alpha is Active & Connected</span>
                  <span className="rounded-full bg-green-200 px-2 py-0.5 text-[11px] font-bold text-green-800 uppercase">
                    Live
                  </span>
                </p>
                <p className="text-[13px] text-green-800 mt-0.5">
                  Installed in {browserName}. Protecting your composer windows on ChatGPT, Claude, Gemini, & Gmail.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-gradient-to-r from-blue-50/50 to-indigo-50/30 border border-blue-100/80 p-5">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="rounded-full bg-blue-100 p-2 text-[#2F5DE0]">
                  <CheckCircle2 className="h-5 w-5 text-[#2F5DE0]" />
                </div>
                <div>
                  <p className="text-[14.5px] font-semibold text-[#0B0D12]">
                    ProPaar Alpha Extension is not detected
                  </p>
                  <p className="text-[13px] text-[#8A8F98] mt-0.5">
                    Install the extension to start scanning your prompts directly inside {browserName}.
                  </p>
                </div>
              </div>
              <a
                href={process.env.NEXT_PUBLIC_CHROME_STORE_URL || "https://chromewebstore.google.com/detail/propaar-alpha"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0B0D12] px-5 py-2.5 text-[13.5px] font-medium text-white shadow-sm transition-all hover:bg-gray-800 active:scale-[0.98]"
              >
                Add to {browserName} →
              </a>
            </div>
          )}
        </div>

        {/* Recent scan logs */}
        <div className="rounded-2xl border border-[#E7E9EC] bg-white p-6 shadow-sm">
          <h2 className="text-[16px] font-semibold text-[#0B0D12] mb-4">Recent Scans</h2>
          <div className="divide-y divide-[#E7E9EC]">
            {[
              { title: "LinkedIn Outreach to Product Lead", date: "2 hours ago", status: "Clean" },
              { title: "Email draft to CEO about roadmap updates", date: "Yesterday", status: "Missing context" },
              { title: "ChatGPT Prompt for code review assistance", date: "3 days ago", status: "Clean" },
            ].map((scan, i) => (
              <div key={i} className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-[14.5px] font-medium text-[#0B0D12]">{scan.title}</p>
                  <p className="text-[12px] text-[#8A8F98] mt-0.5">{scan.date}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  scan.status === "Clean"
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}>
                  {scan.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </UserLayout>
  );
}
