export interface DailyQuotaStatus {
  used: number;
  total: number;
  remaining: number;
  percentage: number;
  resetDate: string;
}

const DAILY_LIMIT = 15;
const STORAGE_KEY = "propar_daily_usage_v1";

function getTodayKey(): string {
  return new Date().toISOString().split("T")[0]; // YYYY-MM-DD
}

export function getDailyQuotaStatus(): DailyQuotaStatus {
  if (typeof window === "undefined") {
    return {
      used: 0,
      total: DAILY_LIMIT,
      remaining: DAILY_LIMIT,
      percentage: 0,
      resetDate: getTodayKey(),
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const today = getTodayKey();

    if (raw) {
      const data = JSON.parse(raw);
      if (data.date === today && typeof data.used === "number") {
        const used = Math.min(data.used, DAILY_LIMIT);
        const remaining = Math.max(DAILY_LIMIT - used, 0);
        const percentage = Math.round((used / DAILY_LIMIT) * 100);
        return { used, total: DAILY_LIMIT, remaining, percentage, resetDate: today };
      }
    }

    // Default or new day reset
    const initialData = { date: today, used: 0 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData));
    return { used: 0, total: DAILY_LIMIT, remaining: DAILY_LIMIT, percentage: 0, resetDate: today };
  } catch {
    return { used: 0, total: DAILY_LIMIT, remaining: DAILY_LIMIT, percentage: 0, resetDate: getTodayKey() };
  }
}

export function recordQuotaUsage(): DailyQuotaStatus {
  if (typeof window === "undefined") return getDailyQuotaStatus();

  try {
    const current = getDailyQuotaStatus();
    const newUsed = Math.min(current.used + 1, DAILY_LIMIT);
    const today = getTodayKey();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ date: today, used: newUsed }));
    return getDailyQuotaStatus();
  } catch {
    return getDailyQuotaStatus();
  }
}
