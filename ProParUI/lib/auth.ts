/**
 * Client-side authentication utilities
 *
 * Handles session state, cookie-based authentication, and API calls
 * for the ProPaar authentication system.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "https://propar-backend.onrender.com";
const LOGGED_IN_KEY = "propar_logged_in";

// ============================================
// Session Management
// ============================================

/**
 * Set the client-side logged in indicator
 */
export const setLoggedIn = (value: boolean): void => {
  if (typeof window === "undefined") return;
  if (value) {
    localStorage.setItem(LOGGED_IN_KEY, "true");
  } else {
    localStorage.removeItem(LOGGED_IN_KEY);
  }
};

/**
 * Check if the user is logged in
 */
export const isAuthenticated = (): boolean => {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(LOGGED_IN_KEY) === "true";
};

export type ReviewPlatform = "chatgpt" | "claude" | "gemini" | "gmail" | "linkedin";

export interface Usage {
  total: number;
  remaining: number;
  used: number;
  unlimited?: boolean;
  averageScore: number | null;
  activity: { completedAt: string; platform: ReviewPlatform; score: number }[];
}

export interface AuthUser {
  usage?: Usage;
  owner?: boolean;
  style?: { enabled: boolean; samples: number; feedbackCount?: number; traits: string[]; corrections?: { reason: string; count: number }[] };
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: "google" | "apple" | "microsoft" | "email";
  isEmailVerified?: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  user: AuthUser;
}

async function post<T>(path: string, body: object): Promise<T> {
  const response = await fetch(API_BASE + "/api/v1/auth/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    credentials: "include", cache: "no-store", body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.message || (typeof data.error === "string" ? data.error : "Please try again.");
    throw Object.assign(new Error(message), { errorType: data.error });
  }
  return data;
}

async function signIn(path: string, body: object): Promise<AuthResponse> {
  const { user } = await post<AuthResponse>(path, body);
  // The extension and dashboard must see the same HttpOnly API cookie.
  const current = await readSession();
  if (!current || current.id !== user.id) {
    throw new Error("ProPaar could not save your session. Allow cookies for ProPaar and try again.");
  }
  setLoggedIn(true);
  return { user: current };
}

type EmailResponse = { message: string; email: string };
export const registerUser = (email: string, name: string, password: string) =>
  post<EmailResponse>("signup", { email, name, password });
export const loginUser = (email: string, password: string) => signIn("login", { email, password });
export const verifyEmailToken = (token: string, password: string) => signIn("verify-email", { token, password });
export const sendMagicLink = (email: string) => post<EmailResponse>("email/send", { email });
export const verifyMagicToken = (token: string) => signIn("email/verify", { token });
export const googleLogin = (idToken: string) => signIn("google", { idToken });
export const requestPasswordReset = (email: string) => post<EmailResponse>("forgot-password", { email });

export async function resetPasswordWithToken(token: string, password: string) {
  const data = await post<{ message: string }>("reset-password", { token, password });
  setLoggedIn(false);
  return data;
}

async function readSession(): Promise<AuthUser | null> {
  const response = await fetch(API_BASE + "/api/v1/auth/me", {
    credentials: "include", cache: "no-store",
  });
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new Error("Could not refresh your account.");
  return (await response.json()).user;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  localStorage.removeItem("propar_token");
  if (!isAuthenticated() && !window.location.pathname.startsWith("/dashboard")) return null;
  const current = await readSession();
  setLoggedIn(Boolean(current));
  return current;
}

export async function logout(): Promise<void> {
  await post("logout", {});
  setLoggedIn(false);
  localStorage.removeItem("propar_token");
  localStorage.removeItem("propar_added_to_chrome");
  window.location.replace("/");
}
