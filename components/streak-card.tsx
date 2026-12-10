// Daily practice streak: flame, current and best streak, last 7 days. Pure display.
import { Flame } from "lucide-react";
import type { StreakView } from "@/lib/server/streak";

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "narrow", timeZone: "UTC" });

export function StreakCard({ streak, compact = false }: { streak: StreakView; compact?: boolean }) {
  const active = streak.current > 0;
  const message = streak.practisedToday
    ? "Done for today. Come back tomorrow to keep it going."
    : active
      ? "Practise today to keep your streak alive."
      : "Solve one problem, drill or speaking topic to start a streak.";
  return (
    <section
      aria-label="Practice streak"
      className={`bg-card flex flex-wrap items-center gap-5 rounded-xl border p-4 ${compact ? "" : "sm:p-5"}`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex size-12 items-center justify-center rounded-full ${
            active ? "bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400" : "bg-muted text-muted-foreground"
          }`}
        >
          <Flame className="size-6" aria-hidden />
        </div>
        <div>
          <p className="text-2xl leading-none font-semibold tabular-nums">
            {streak.current} <span className="text-base font-medium">day{streak.current === 1 ? "" : "s"}</span>
          </p>
          <p className="text-muted-foreground mt-1 text-xs">Best: {streak.longest} days</p>
        </div>
      </div>
      <ol className="flex gap-1.5" aria-label="Last 7 days">
        {streak.week.map((d) => (
          <li key={d.date} className="flex flex-col items-center gap-1">
            <span
              title={`${d.date}: ${d.done ? "practised" : "no practice"}`}
              className={`size-6 rounded-md ${d.done ? "bg-orange-500" : "bg-muted"}`}
            />
            <span className="text-muted-foreground text-[10px]">
              {WEEKDAY.format(new Date(`${d.date}T00:00:00Z`))}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground min-w-48 flex-1 text-sm">{message}</p>
    </section>
  );
}
