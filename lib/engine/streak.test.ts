import { describe, expect, it } from "vitest";
import { currentStreak, daysBetween, istDate, lastDays, nextStreak } from "./streak.ts";

describe("istDate", () => {
  it("uses India time, not UTC", () => {
    // 20:00 UTC on 9 Dec is 01:30 on 10 Dec in India.
    expect(istDate(new Date("2026-12-09T20:00:00Z"))).toBe("2026-12-10");
    expect(istDate(new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-09");
  });
});

describe("nextStreak", () => {
  it("starts at 1", () => {
    expect(nextStreak(undefined, "2026-12-09")).toEqual({
      current: 1,
      longest: 1,
      lastDate: "2026-12-09",
      recentDays: ["2026-12-09"],
    });
  });

  it("does not change on a second practice the same day", () => {
    const s = nextStreak(undefined, "2026-12-09");
    expect(nextStreak(s, "2026-12-09")).toBe(s);
  });

  it("grows on consecutive days, across a month boundary", () => {
    let s = nextStreak(undefined, "2026-11-30");
    s = nextStreak(s, "2026-12-01");
    s = nextStreak(s, "2026-12-02");
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
  });

  it("resets after a missed day but keeps the longest", () => {
    let s = nextStreak(undefined, "2026-12-01");
    s = nextStreak(s, "2026-12-02");
    s = nextStreak(s, "2026-12-04");
    expect(s.current).toBe(1);
    expect(s.longest).toBe(2);
  });

  it("keeps at most 30 recent days", () => {
    let s = nextStreak(undefined, "2026-01-01");
    for (let i = 2; i <= 40; i += 1) {
      s = nextStreak(s, `2026-02-${String(i % 28 || 28).padStart(2, "0")}`);
    }
    expect(s.recentDays.length).toBeLessThanOrEqual(30);
  });
});

describe("currentStreak", () => {
  const s = { current: 5, longest: 7, lastDate: "2026-12-08", recentDays: ["2026-12-08"] };
  it("is alive today and yesterday", () => {
    expect(currentStreak(s, "2026-12-08")).toBe(5);
    expect(currentStreak(s, "2026-12-09")).toBe(5);
  });
  it("is 0 once a day is missed", () => {
    expect(currentStreak(s, "2026-12-10")).toBe(0);
    expect(currentStreak(undefined, "2026-12-10")).toBe(0);
  });
});

describe("lastDays", () => {
  it("returns n days ending today, oldest first", () => {
    const days = lastDays(
      { current: 2, longest: 2, lastDate: "2026-12-09", recentDays: ["2026-12-08", "2026-12-09"] },
      "2026-12-09",
      3,
    );
    expect(days).toEqual([
      { date: "2026-12-07", done: false },
      { date: "2026-12-08", done: true },
      { date: "2026-12-09", done: true },
    ]);
    expect(daysBetween("2026-12-07", "2026-12-09")).toBe(2);
  });
});
