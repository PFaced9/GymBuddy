import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DayProgress, Mover, WeekProgress } from "@/lib/analytics/progress";
import { compareTotals } from "@/lib/domain/compare";
import { DayCards } from "./day-cards";
import { Movers } from "./movers";
import { WeekCard } from "./week-card";
import { WeekList } from "./week-list";

const week = (o: Partial<WeekProgress> & { volume: number; base?: number; baseKey?: string }): WeekProgress => ({
  weekStart: "2026-12-14", sessions: 2, prs: 1, inProgress: false, ...o,
  compare: o.base === undefined ? null : { ...compareTotals(o.volume, o.base), baselineWeekStart: o.baseKey ?? "2026-12-07" },
});
const card = (w: WeekProgress) => renderToStaticMarkup(createElement(WeekCard, { week: w }));

describe("WeekCard", () => {
  it("shows an earned growth verdict with the total, change and percent", () => {
    const out = card(week({ volume: 1220, base: 1100, inProgress: true }));
    expect(out).toContain("1,220");
    expect(out).toContain("Growth");
    expect(out).toContain("+120 kg");
    expect(out).toContain("+10.9%");
    expect(out).toContain("1,100 kg"); // what it beat
  });

  it("while the week is open and below last week it only chases: kg to growth, never Down or Same", () => {
    const out = card(week({ volume: 800, base: 1100, inProgress: true }));
    expect(out).toContain("323 kg to growth");
    expect(out).toContain('role="progressbar"');
    expect(out).not.toContain("Down");
    expect(out).not.toContain("Same");
  });

  it("an empty open week still names a target", () => {
    const out = card(week({ volume: 0, sessions: 0, prs: 0, base: 1100, inProgress: true }));
    expect(out).toContain("1,123 kg to growth");
    expect(out).toContain("No workouts yet");
  });

  it("the first ever week has no baseline", () => {
    const out = card(week({ volume: 500, inProgress: true }));
    expect(out).toContain("First week");
    expect(out).not.toContain("to growth");
  });

  it("a bodyweight-only week says its workouts happened and that they are not scored", () => {
    const out = card(week({ volume: 0, sessions: 2, prs: 0 }));
    expect(out).toContain("2 workouts");
    expect(out).toContain("Not scored");
    expect(out).not.toContain("Nothing yet");
  });

  it("shows a growth delta of 1,000 kg or more with a thousands separator", () => {
    expect(card(week({ volume: 12000, base: 10000, inProgress: true }))).toContain("+2,000 kg");
  });

  it("shows sessions and PRs", () => {
    const out = card(week({ volume: 1220, base: 1100, inProgress: true, sessions: 3, prs: 4 }));
    expect(out).toContain("3 workouts");
    expect(out).toContain("4 PRs");
  });
});

describe("WeekList", () => {
  const rows: WeekProgress[] = [
    week({ weekStart: "2026-12-14", volume: 800, base: 1100, inProgress: true }),
    week({ weekStart: "2026-12-07", volume: 1210, base: 1100 }),
    week({ weekStart: "2026-11-30", volume: 0, sessions: 0, prs: 0 }),
    week({ weekStart: "2026-11-23", volume: 1100 }),
  ];
  const out = renderToStaticMarkup(createElement(WeekList, { weeks: rows }));

  it("labels the open week and shows it as in progress, never as Down", () => {
    expect(out).toContain("This week");
    expect(out).toContain("In progress");
    expect(out).not.toContain("Down");
  });

  it("gives finished weeks a verdict word and percent", () => {
    expect(out).toContain("Growth");
    expect(out).toContain("+10.0%");
    expect(out).toContain("7–13 Dec");
  });

  it("calls a bodyweight-only week not scored, never a rest week", () => {
    const out = renderToStaticMarkup(createElement(WeekList, { weeks: [week({ weekStart: "2026-12-07", volume: 0, sessions: 2, prs: 0 })] }));
    expect(out).toContain("Not scored");
    expect(out).not.toContain("Rest week");
  });

  it("keeps rest weeks visible and marks the first trained week", () => {
    expect(out).toContain("Rest week");
    expect(out).toContain("First week");
  });
});

describe("DayCards", () => {
  const trained: DayProgress = {
    splitDayId: "push", name: "Push", finished: 2, trend: [1400, 1600],
    last: { sessionId: "p2", startedAt: new Date(2026, 11, 14, 18).toISOString(), volume: 1600, compare: compareTotals(1600, 1400), grew: 2, scored: 2 },
  };
  const never: DayProgress = { splitDayId: "pull", name: "Pull", finished: 0, trend: [], last: null };

  it("shows the last session, its verdict and how many lifts grew, linked to that workout", () => {
    const out = renderToStaticMarkup(createElement(DayCards, { days: [trained], hasActiveSplit: true }));
    expect(out).toContain("Push");
    expect(out).toContain("Growth");
    expect(out).toContain("2 of 2 lifts grew");
    expect(out).toContain("1,600 kg");
    expect(out).toContain('href="/history?id=p2"');
  });

  it("says plainly when a day has not been done", () => {
    expect(renderToStaticMarkup(createElement(DayCards, { days: [never], hasActiveSplit: true }))).toContain("Not done yet");
  });

  it("a day with one finished session shows it without a verdict", () => {
    const one: DayProgress = { ...trained, finished: 1, trend: [1400], last: { ...trained.last!, compare: null } };
    const out = renderToStaticMarkup(createElement(DayCards, { days: [one], hasActiveSplit: true }));
    expect(out).toContain("First session");
    expect(out).not.toContain("Growth");
  });

  it("without an active split it points at Splits", () => {
    const out = renderToStaticMarkup(createElement(DayCards, { days: [], hasActiveSplit: false }));
    expect(out).toContain('href="/splits"');
  });
});

describe("Movers", () => {
  const names = new Map([["ohp", "Overhead Press"], ["bench", "Bench Press"], ["squat", "Back Squat"]]);
  const m = (id: string, pct: number, verdict: Mover["verdict"]): Mover => ({ exerciseId: id, sessionId: "s", startedAt: "2026-12-10T10:00:00.000Z", pct, delta: pct * 1000, verdict });

  it("lists growing and down lifts by name with a percent and a link to the exercise", () => {
    const out = renderToStaticMarkup(createElement(Movers, { growing: [m("ohp", 0.5, "growth"), m("bench", 0.1, "growth")], down: [m("squat", -0.25, "down")], same: 0, names }));
    expect(out).toContain("Overhead Press");
    expect(out).toContain("+50.0%");
    expect(out).toContain("−25.0%");
    expect(out).toContain('href="/exercises?id=squat"');
    expect(out.indexOf("Overhead Press")).toBeLessThan(out.indexOf("Bench Press"));
  });

  it("explains an empty list instead of showing nothing", () => {
    const out = renderToStaticMarkup(createElement(Movers, { growing: [], down: [], same: 0, names }));
    expect(out).toContain("two finished sessions");
  });

  it("when every lift held steady it says so instead of claiming there is nothing to compare", () => {
    const out = renderToStaticMarkup(createElement(Movers, { growing: [], down: [], same: 2, names }));
    expect(out).toContain("2 lifts held steady");
    expect(out).not.toContain("Nothing to compare yet");
  });

  it("mentions lifts that held steady", () => {
    expect(renderToStaticMarkup(createElement(Movers, { growing: [m("ohp", 0.5, "growth")], down: [], same: 3, names }))).toContain("3 held steady");
  });
});
