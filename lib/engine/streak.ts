// Daily practice streaks. Pure. A "day" is a calendar day in India (Asia/Kolkata).
import type { Streak } from "../schemas/index.ts";

const RECENT_LIMIT = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD for `date` in Asia/Kolkata. */
export function istDate(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Whole days from `a` to `b` (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/** The streak after practising on `today`. */
export function nextStreak(prev: Streak | undefined, today: string): Streak {
  if (!prev) return { current: 1, longest: 1, lastDate: today, recentDays: [today] };
  const gap = daysBetween(prev.lastDate, today);
  if (gap <= 0) return prev; // same day (or a clock skew): nothing changes
  const current = gap === 1 ? prev.current + 1 : 1;
  const recentDays = [...prev.recentDays.filter((d) => d !== today), today].slice(-RECENT_LIMIT);
  return { current, longest: Math.max(prev.longest, current), lastDate: today, recentDays };
}

/** The streak as it stands on `today`: 0 if the last practice was before yesterday. */
export function currentStreak(streak: Streak | undefined, today: string): number {
  if (!streak) return 0;
  return daysBetween(streak.lastDate, today) <= 1 ? streak.current : 0;
}

/** The last `n` days ending today, oldest first, with whether each was practised. */
export function lastDays(
  streak: Streak | undefined,
  today: string,
  n = 7,
): Array<{ date: string; done: boolean }> {
  const done = new Set(streak?.recentDays ?? []);
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(end - (n - 1 - i) * DAY_MS).toISOString().slice(0, 10);
    return { date, done: done.has(date) };
  });
}
