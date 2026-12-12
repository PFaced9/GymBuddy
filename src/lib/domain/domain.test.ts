import { describe, expect, it } from "vitest";
import { e1rm } from "./e1rm";
import { setVolume, totalVolume } from "./volume";
import { findPrEvents, type PrInput } from "./pr";
import { nextUpDayId } from "./next-up";
import { currentStreakWeeks } from "./streak";

describe("e1rm (Epley)", () => {
  it("treats a single rep as its own 1RM", () => expect(e1rm(100, 1)).toBe(100));
  it("applies w*(1+reps/30)", () => expect(e1rm(100, 10)).toBeCloseTo(133.333, 3));
  it("returns 0 for zero weight or invalid reps", () => {
    expect(e1rm(0, 10)).toBe(0);
    expect(e1rm(100, 0)).toBe(0);
  });
});

describe("volume", () => {
  it("is weight x reps", () => expect(setVolume({ weight: 60, reps: 10 })).toBe(600));
  it("sums sets", () =>
    expect(totalVolume([{ weight: 60, reps: 10 }, { weight: 60, reps: 9 }])).toBe(1140));
  it("is 0 for no sets", () => expect(totalVolume([])).toBe(0));
});

const set = (id: string, day: string, n: number, weight: number, reps: number): PrInput => ({
  id, startedAt: `2026-12-${day}T18:00:00.000Z`, setNumber: n, weight, reps,
});

describe("findPrEvents", () => {
  it("never flags the first set ever logged", () => {
    expect(findPrEvents([set("a", "01", 1, 100, 5)])).toEqual([]);
  });
  it("flags a set that beats the best e1RM so far", () => {
    const ev = findPrEvents([set("a", "01", 1, 100, 5), set("b", "08", 1, 100, 6)]);
    expect(ev).toEqual([{ setId: "b", type: "e1rm" }]);
  });
  it("does not flag a tie or a worse set", () => {
    const ev = findPrEvents([set("a", "01", 1, 100, 5), set("b", "08", 1, 100, 5), set("c", "15", 1, 90, 5)]);
    expect(ev).toEqual([]);
  });
  it("flags a heavier single as a weight PR even if e1RM is lower", () => {
    // 100x10 => e1RM 133; 105x1 => e1RM 105 but heavier than 100
    const ev = findPrEvents([set("a", "01", 1, 100, 10), set("b", "08", 1, 105, 1)]);
    expect(ev).toEqual([{ setId: "b", type: "weight" }]);
  });
  it("compares against earlier sets within the same session", () => {
    const ev = findPrEvents([set("a", "01", 1, 80, 5), set("b", "08", 1, 80, 6), set("c", "08", 2, 80, 8)]);
    expect(ev.map((e) => e.setId)).toEqual(["b", "c"]);
  });
  it("is independent of input order", () => {
    const ev = findPrEvents([set("b", "08", 1, 100, 6), set("a", "01", 1, 100, 5)]);
    expect(ev).toEqual([{ setId: "b", type: "e1rm" }]);
  });
});

describe("nextUpDayId", () => {
  const days = [
    { id: "pull", position: 1 },
    { id: "push", position: 0 },
    { id: "legs", position: 2 },
  ];
  it("starts at the first day with no history", () => expect(nextUpDayId(days, [])).toBe("push"));
  it("returns the day after the last finished one", () =>
    expect(nextUpDayId(days, [{ splitDayId: "push", startedAt: "2026-12-01T10:00:00Z" }])).toBe("pull"));
  it("wraps from the last day to the first", () =>
    expect(nextUpDayId(days, [{ splitDayId: "legs", startedAt: "2026-12-01T10:00:00Z" }])).toBe("push"));
  it("uses the most recent session, not the first listed", () =>
    expect(
      nextUpDayId(days, [
        { splitDayId: "legs", startedAt: "2026-12-05T10:00:00Z" },
        { splitDayId: "push", startedAt: "2026-12-01T10:00:00Z" },
      ]),
    ).toBe("push"));
  it("ignores sessions from other splits and empty-day (ad hoc) sessions", () =>
    expect(
      nextUpDayId(days, [
        { splitDayId: "other-split-day", startedAt: "2026-12-09T10:00:00Z" },
        { splitDayId: null, startedAt: "2026-12-08T10:00:00Z" },
        { splitDayId: "pull", startedAt: "2026-12-01T10:00:00Z" },
      ]),
    ).toBe("legs"));
  it("returns null for a split with no days", () => expect(nextUpDayId([], [])).toBeNull());
});

describe("currentStreakWeeks", () => {
  // 2026-12-12 is a Saturday; its Monday-based week starts 2026-12-07.
  const now = new Date(2026, 11, 12, 12, 0);
  const d = (m: number, day: number) => new Date(2026, m, day, 18, 0);
  it("counts consecutive weeks including the current one", () =>
    expect(currentStreakWeeks([d(11, 8), d(11, 1), d(10, 25)], now)).toBe(3));
  it("does not break when the current week has no session yet", () =>
    expect(currentStreakWeeks([d(11, 2), d(10, 25)], now)).toBe(2));
  it("breaks on a fully empty week", () =>
    expect(currentStreakWeeks([d(11, 8), d(10, 25)], now)).toBe(1));
  it("is 0 when last week and this week are both empty", () =>
    expect(currentStreakWeeks([d(10, 25)], now)).toBe(0));
  it("counts a week once regardless of sessions in it", () =>
    expect(currentStreakWeeks([d(11, 7), d(11, 8), d(11, 9)], now)).toBe(1));
});
