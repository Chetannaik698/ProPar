"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthContext";

interface AuthGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * AuthGuard wraps content that requires authentication.
 * If the user is not signed in, they are redirected to /auth/login.
 * An optional fallback (e.g. a loading spinner) can be shown during the check.
 */
export default function AuthGuard({ children, fallback }: AuthGuardProps) {
  const router = useRouter();
  const { user, loading, error, refreshUser } = useAuth();

  useEffect(() => {
    if (!loading && !user && !error) {
      router.replace("/auth/login?redirect=" + encodeURIComponent(window.location.pathname));
    }
  }, [user, loading, router, error]);

  if (loading) {
    return (
      fallback ?? (
        <div className="flex min-h-screen items-center justify-center bg-[#FAFBFC]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0D12] border-t-transparent" />
        </div>
      )
    );
  }

  if (!user && error) {
    return <div role="alert" className="grid min-h-screen place-content-center gap-4 text-center">
      {error}<button className="text-accent" onClick={refreshUser}>Try again</button>
    </div>;
  }

  if (!user) {
    return null;
  }

  return <>{children}</>;
}
