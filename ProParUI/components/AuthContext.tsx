"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AuthUser, fetchCurrentUser, logout as apiLogout, setLoggedIn } from "@/lib/auth";

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  login: (user: AuthUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);

  const refreshUser = useCallback(async () => {
    const request = ++generation.current;
    try {
      const current = await fetchCurrentUser();
      if (request !== generation.current) return;
      setUser(current);
      setError(null);
    } catch {
      if (request === generation.current) setError("Couldn’t update your account. Check your connection and try again.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === "propar_logged_in") void refreshUser();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [refreshUser]);

  const login = (u: AuthUser) => {
    generation.current++;
    setLoggedIn(true);
    setUser(u);
    setError(null);
    setLoading(false);
    // Re-read server-owned fields such as style learning and owner access.
    void refreshUser();
  };

  const logout = () => {
    generation.current++;
    void apiLogout().then(() => setUser(null)).catch(() => {
      const message = "Sign-out failed. You may still be signed in. Check your connection and try again.";
      setError(message);
      window.alert(message);
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
