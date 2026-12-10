// Streak bookkeeping for every practice submit (daily coding, concept drill, speaking).
import { getUserDoc, recordPracticeDay } from "@/lib/data";
import { currentStreak, istDate, lastDays } from "@/lib/engine/streak";
import type { Streak } from "@/lib/schemas";

/** Records a practice day; never fails the caller. */
export async function safeRecordPractice(uid: string): Promise<Streak | null> {
  try {
    return await recordPracticeDay(uid);
  } catch (error) {
    console.error("[streak] could not record practice", error);
    return null;
  }
}

export type StreakView = {
  current: number;
  longest: number;
  practisedToday: boolean;
  week: Array<{ date: string; done: boolean }>;
};

export function streakView(streak: Streak | undefined | null, now = new Date()): StreakView {
  const today = istDate(now);
  return {
    current: currentStreak(streak ?? undefined, today),
    longest: streak?.longest ?? 0,
    practisedToday: streak?.lastDate === today,
    week: lastDays(streak ?? undefined, today, 7),
  };
}

export async function getStreakView(uid: string): Promise<StreakView> {
  return streakView((await getUserDoc(uid))?.streak);
}
