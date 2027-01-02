"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock, Mail, User } from "lucide-react";
import { googleLogin, loginUser, registerUser, requestPasswordReset } from "@/lib/auth";
import { useAuth } from "@/components/AuthContext";
import Logo from "@/components/Logo";
import { redirectAfterAuth } from "@/lib/authRedirect";

type Mode = "signin" | "signup" | "forgot";
const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const inputStyle = "w-full rounded-xl border border-[#DFE3EA] bg-white py-3 pl-10 pr-3 text-[16px] font-normal text-ink placeholder:text-[#8A8F98] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 sm:text-[14.5px]";
const iconStyle = "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8F98]";
const linkStyle = "focus-ring rounded-sm font-semibold text-accent hover:underline disabled:opacity-50";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const { login } = useAuth();
  const [mode, setMode] = useState<Mode>(
    redirect === "extension" || searchParams.get("mode") === "signup" ? "signup" : "signin"
  );
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);
  const signup = mode === "signup";
  const forgot = mode === "forgot";
  const heading = signup ? "Create your account" : forgot ? "Reset your password" : "Welcome back";
  const submitText = signup ? "Create account with email" : forgot ? "Send reset link" : "Sign in with email";

  function switchMode(next: Mode) {
    setError("");
    setResetMessage("");
    setPassword("");
    setMode(next);
  }

  const finishLogin = useCallback(() => {
    redirectAfterAuth(redirect, (path) => router.replace(path));
  }, [redirect, router]);

  const handleGoogle = useCallback(async ({ credential }: { credential: string }) => {
    setBusy(true);
    setError("");
    try {
      const result = await googleLogin(credential);
      login(result.user);
      finishLogin();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [finishLogin, login]);

  const renderGoogle = useCallback(() => {
    const container = googleButton.current;
    if (!container || !googleClientId || !window.google || container.childElementCount) return;
    try {
      const google = window.google.accounts.id;
      google.initialize({ client_id: googleClientId, callback: handleGoogle });
      google.renderButton(container, {
        theme: "outline", size: "large", text: "continue_with",
        width: Math.min(354, container.clientWidth || 300),
      });
    } catch {
      setGoogleUnavailable(true);
    }
  }, [handleGoogle]);

  useEffect(() => {
    if (!forgot) renderGoogle();
  }, [forgot, renderGoogle]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (signup && !name.trim()) {
      setError("Enter your name to create an account.");
      return;
    }
    const address = email.trim().toLowerCase();
    setError("");
    setBusy(true);
    try {
      if (forgot) {
        const result = await requestPasswordReset(address);
        setResetMessage(result.message);
        return;
      }
      if (signup) {
        await registerUser(address, name.trim(), password);
      } else {
        try {
          const result = await loginUser(address, password);
          login(result.user);
          finishLogin();
          return;
        } catch (cause) {
          if (!(cause instanceof Error && "errorType" in cause && cause.errorType === "Unverified email")) throw cause;
        }
      }
      setPassword("");
      sessionStorage.setItem("propar_verify_email", address);
      if (redirect) sessionStorage.setItem("propar_redirect_after_auth", redirect);
      router.push("/auth/verify");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAFBFC] px-5 py-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-[#2F5DE0]/8 to-transparent blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-[#2F5DE0]/6 to-transparent blur-3xl" />
        <div className="grain-veil absolute inset-0 opacity-30" />
      </div>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }} className="relative w-full max-w-[420px]">
        <div className="mb-7 flex justify-center">
          <Logo size={24} wordmarkClassName="font-display text-xl tracking-tight text-[#0B0D12]" />
        </div>
        <section aria-labelledby="auth-heading"
          className="rounded-2xl border border-[#E7E9EC] bg-white px-5 py-7 shadow-[0_1px_2px_rgba(11,13,18,0.04),0_12px_40px_-8px_rgba(11,13,18,0.10)] sm:px-8 sm:py-8">
          <h1 id="auth-heading" className="mb-6 text-center font-display text-[28px] italic leading-tight tracking-tight text-ink">
            {heading}
          </h1>

          {!forgot && googleClientId && (
            <>
              {googleUnavailable ? (
                <p role="status" className="mb-4 text-center text-sm text-ink-soft">
                  Google sign-in is unavailable. You can still use email.
                </p>
              ) : (
                <>
                  <div id="google-signin-button-container" ref={googleButton}
                    className={`flex min-h-10 w-full justify-center ${busy ? "pointer-events-none opacity-60" : ""}`} />
                  <div className="my-5 flex items-center gap-4 text-xs text-ink-soft" aria-hidden>
                    <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
                  </div>
                </>
              )}
            </>
          )}

          {resetMessage ? (
            <div role="status" className="space-y-3 text-center text-sm text-ink-soft">
              <CheckCircle2 className="mx-auto text-green-600" size={28} />
              <p>{resetMessage}</p>
            </div>
          ) : (
            <form key={mode} onSubmit={submit} className="space-y-4 text-sm font-medium text-ink">
              {signup && (
                <label className="block" htmlFor="auth-name-input">
                  Name
                  <span className="relative mt-1.5 block">
                    <User size={16} className={iconStyle} aria-hidden />
                    <input id="auth-name-input" type="text" name="name" required maxLength={100}
                      autoComplete="name" placeholder="Your name" className={inputStyle} disabled={busy}
                      value={name} onChange={event => setName(event.target.value)} />
                  </span>
                </label>
              )}
              <label className="block" htmlFor="auth-email-input">
                Email
                <span className="relative mt-1.5 block">
                  <Mail size={16} className={iconStyle} aria-hidden />
                  <input id="auth-email-input" type="email" name="email" required maxLength={254}
                    autoComplete={forgot ? "email" : "username"} placeholder="you@example.com"
                    className={inputStyle} disabled={busy}
                    value={email} onChange={event => setEmail(event.target.value)} />
                </span>
              </label>
              {!forgot && (
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-password-input">Password</label>
                    {!signup && (
                      <button type="button" disabled={busy} onClick={() => switchMode("forgot")}
                        className={`text-xs ${linkStyle}`}>Forgot password?</button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <Lock size={16} className={iconStyle} aria-hidden />
                    <input id="auth-password-input" type="password" name="password" required
                      minLength={signup ? 8 : undefined} maxLength={256}
                      autoComplete={signup ? "new-password" : "current-password"}
                      placeholder={signup ? "At least 8 characters" : "Your password"}
                      className={inputStyle} disabled={busy}
                      value={password} onChange={event => setPassword(event.target.value)} />
                  </div>
                </div>
              )}
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-normal text-red-700">{error}</p>}
              <button id="auth-email-submit" type="submit"
                disabled={busy}
                className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3.5 text-white transition-colors hover:bg-[#242835] disabled:opacity-50">
                {submitText}
                {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} aria-hidden />}
              </button>
              {signup && <p className="text-center text-[13px] font-normal text-ink-soft">We’ll email you a verification link.</p>}
            </form>
          )}
          <div className="mt-5 text-center text-sm text-ink-soft">
            {signup ? "Already have an account? " : !forgot ? "New to ProPaar? " : null}
            <button type="button" disabled={busy} className={linkStyle}
              onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}>
              {forgot && <ArrowLeft className="mr-1 inline" size={14} aria-hidden />}
              {signup ? "Sign in" : forgot ? "Back to sign in" : "Create account with email"}
            </button>
          </div>
        </section>
        <p className="mt-5 text-center text-[13px] text-ink-soft">
          Learn how we use your data in our <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
        </p>
      </motion.div>
      {googleClientId && (
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
          onReady={renderGoogle} onError={() => setGoogleUnavailable(true)} />
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#FAFBFC]">
      <Loader2 className="animate-spin text-accent" aria-label="Loading" />
    </div>}>
      <LoginContent />
    </Suspense>
  );
}
