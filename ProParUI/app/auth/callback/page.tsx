"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { verifyMagicToken, verifyEmailToken } from "@/lib/auth";
import { useAuth } from "@/components/AuthContext";
import Logo from "@/components/Logo";
import { redirectAfterAuth } from "@/lib/authRedirect";

type CallbackStatus = "confirm" | "loading" | "success" | "error";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<CallbackStatus>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const { login } = useAuth();

  const [link, setLink] = useState<{ token: string; type: "verify" | "email" }>();
  const [password, setPassword] = useState("");
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("token") || searchParams.get("token");
    const type = fragment.get("type") || searchParams.get("type");
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!token || (type !== "verify" && type !== "email")) {
      setStatus("error");
      setErrorMsg("This link is incomplete. Please request a new one.");
      return;
    }
    setLink({ token, type });
    setStatus("confirm");
  }, [searchParams]);

  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!link || status !== "confirm") return;
    setStatus("loading");
    setErrorMsg("");
    try {
      const response = link.type === "email"
        ? await verifyMagicToken(link.token)
        : await verifyEmailToken(link.token, password);
      setPassword("");
      setLink(undefined);
      login(response.user);
      setStatus("success");
      redirectAfterAuth(null, (path) => router.replace(path));
    } catch (err) {
      setPassword("");
      setStatus("confirm");
      setErrorMsg(err instanceof Error ? err.message : "Please request a new link.");
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAFBFC] px-5 py-12">
      {/* Background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-[#2F5DE0]/8 to-[#2F5DE0]/2 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-[#2F5DE0]/6 to-transparent blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[420px]"
      >
        {/* Logo */}
        <div className="mb-10 flex justify-center">
          <Logo size={24} wordmarkClassName="font-display text-xl tracking-tight text-[#0B0D12]" />
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-[#E7E9EC] bg-white px-8 py-10 shadow-[0_1px_2px_rgba(11,13,18,0.04),0_12px_40px_-8px_rgba(11,13,18,0.10)]">
          {status === "confirm" && link && (
            <form onSubmit={confirm} className="space-y-5">
              <h1 className="font-display text-[22px] text-[#0B0D12]">
                {link.type === "verify" ? "Verify your email" : "Sign in to ProPaar"}
              </h1>
              {link.type === "verify" && (
                <label className="block text-sm text-[#3B3F46]">
                  Enter the password you chose when signing up.
                  <input required type="password" autoComplete="current-password" maxLength={256}
                    value={password} onChange={e => setPassword(e.target.value)}
                    className="mt-3 w-full rounded-xl border border-[#E7E9EC] px-4 py-3" />
                </label>
              )}
              <p className="text-sm text-[#3B3F46]">Only continue if you requested this email.</p>
              {errorMsg && <p role="alert" className="text-sm text-red-600">{errorMsg}</p>}
              <button className="w-full rounded-xl bg-[#0B0D12] px-4 py-3 text-white" type="submit">
                {link.type === "verify" ? "Verify and sign in" : "Sign in"}
              </button>
              <Link href="/auth/login" className="block text-sm text-[#2F5DE0]">Back to sign in</Link>
            </form>
          )}
          {status === "loading" && (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-10 w-10 animate-spin text-[#2F5DE0]" />
              <h1 className="font-display text-[22px] italic text-[#0B0D12]">
                Signing you in…
              </h1>
              <p className="text-[14px] text-[#8A8F98]">
                Please wait while we verify your identity.
              </p>
            </div>
          )}

          {status === "success" && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50">
                <CheckCircle2 className="h-7 w-7 text-green-500" />
              </div>
              <h1 className="font-display text-[22px] italic text-[#0B0D12]">
                You&apos;re in!
              </h1>
              <p className="text-[14px] text-[#8A8F98]">
                Redirecting you to ProPaar…
              </p>
            </motion.div>
          )}

          {status === "error" && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
                <XCircle className="h-7 w-7 text-red-500" />
              </div>
              <h1 className="font-display text-[22px] italic text-[#0B0D12]">
                Something went wrong
              </h1>
              <p className="text-center text-[14px] leading-relaxed text-[#8A8F98]">
                {errorMsg}
              </p>
              <a
                href="/auth/login"
                className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#0B0D12] px-6 py-3 text-[14px] font-medium text-white transition-all hover:bg-[#1a1d24] active:scale-[0.99]"
              >
                Try again
              </a>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Auth callback page — handles magic link verification and OAuth redirects.
 * Wrapped in Suspense because useSearchParams requires it in Next.js 15+.
 */
export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAFBFC]">
          <Loader2 className="h-8 w-8 animate-spin text-[#2F5DE0]" />
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}
