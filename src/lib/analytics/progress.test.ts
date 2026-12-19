import { describe, expect, it } from "vitest";
import { e1rm } from "@/lib/domain/e1rm";
import type { Session } from "@/lib/types";
import { recentPrs, type SetFact } from "./index";
import { exerciseMovers, splitDayProgress, weeklyProgress } from "./progress";

// Local-time dates so the tests mean the same thing in any timezone.
const at = (y: number, m: number, d: number, h = 18, min = 0) => new Date(y, m - 1, d, h, min).toISOString();
let n = 0;
const fact = (sessionId: string, startedAt: string, exerciseId: string, setNumber: number, weight: number, reps: number): SetFact => ({
  setId: `set-${++n}`, sessionId, startedAt, exerciseId, muscleGroup: "chest", setNumber, weight, reps,
  volume: weight * reps, e1rm: e1rm(weight, reps), note: "", restSec: null,
});
const lift = (sessionId: string, startedAt: string, exerciseId: string, list: [number, number][]) =>
  list.map(([w, r], i) => fact(sessionId, startedAt, exerciseId, i + 1, w, r));
const sess = (id: string, startedAt: string, o: { day?: string; open?: boolean; deleted?: boolean } = {}): Session => ({
  id, ownerId: "me", splitDayId: o.day ?? null, startedAt, endedAt: o.open ? null : startedAt, notes: "", updatedAt: startedAt,
  deletedAt: o.deleted ? startedAt : null, plan: [], skipped: [],
});

const NOW = new Date(2026, 11, 19, 12); // Saturday 19 Dec 2026; this week is Mon 14 - Sun 20 Dec

describe("weeklyProgress", () => {
  const sessions = [
    sess("a", at(2026, 11, 25)),                       // week of 23 Nov: 1000
    sess("b", at(2026, 12, 7, 0, 0)),                  // Monday 00:00 -> week of 7 Dec
    sess("c", at(2026, 12, 13, 23, 59)),               // Sunday 23:59 -> still week of 7 Dec
    sess("d", at(2026, 12, 16)),                       // this week
    sess("e", at(2026, 12, 19, 9), { open: true }),    // this week, still open
  ];
  const facts = [
    ...lift("a", sessions[0].startedAt, "bench", [[100, 10]]),
    ...lift("b", sessions[1].startedAt, "bench", [[100, 10]]),
    ...lift("c", sessions[2].startedAt, "bench", [[100, 1]]),
    ...lift("d", sessions[3].startedAt, "bench", [[100, 5]]),
    ...lift("e", sessions[4].startedAt, "bench", [[100, 3]]),
  ];
  const weeks = weeklyProgress(facts, sessions, NOW, 4);

  it("returns the last N weeks, newest first, Monday to Sunday", () => {
    expect(weeks.map((w) => w.weekStart)).toEqual(["2026-12-14", "2026-12-07", "2026-11-30", "2026-11-23"]);
  });

  it("puts Monday 00:00 and Sunday 23:59 in the same week", () => {
    expect(weeks[1]).toMatchObject({ sessions: 2, volume: 1100 });
  });

  it("keeps a week with nothing logged as a rest week with no verdict", () => {
    expect(weeks[2]).toMatchObject({ sessions: 0, volume: 0, compare: null, inProgress: false });
  });

  it("gives the first trained week no baseline", () => {
    expect(weeks[3].compare).toBeNull();
  });

  it("compares to the previous TRAINED week, skipping the rest week", () => {
    expect(weeks[1].compare).toMatchObject({ baselineWeekStart: "2026-11-23", delta: 100, verdict: "growth" });
  });

  it("counts the open session toward this week and flags the week as in progress", () => {
    expect(weeks[0]).toMatchObject({ sessions: 2, volume: 800, inProgress: true });
    expect(weeks[0].compare).toMatchObject({ baselineWeekStart: "2026-12-07", toGrowth: expect.any(Number) });
  });

  it("points an empty current week at the last trained week, so Monday morning still has a target", () => {
    const monday = weeklyProgress(facts.slice(0, 2), sessions.slice(0, 2), new Date(2026, 11, 14, 8), 2); // only weeks up to 13 Dec have data
    expect(monday[0]).toMatchObject({ weekStart: "2026-12-14", volume: 0, inProgress: true });
    expect(monday[0].compare).toMatchObject({ baselineWeekStart: "2026-12-07", verdict: "down", toGrowth: expect.any(Number) });
  });

  it("does not count deleted sessions", () => {
    const gone = [...sessions, sess("x", at(2026, 12, 15), { deleted: true })];
    expect(weeklyProgress(facts, gone, NOW, 4)[0].sessions).toBe(2);
  });

  it("assigns every PR to exactly one week", () => {
    const all = weeklyProgress(facts, sessions, NOW, 8);
    expect(all.reduce((a, w) => a + w.prs, 0)).toBe(recentPrs(facts, null, Number.MAX_SAFE_INTEGER).length);
  });

  it("groups by Monday across a year boundary", () => {
    const s = [sess("y", at(2026, 12, 30))];
    const f = lift("y", s[0].startedAt, "bench", [[50, 10]]);
    const w = weeklyProgress(f, s, new Date(2027, 0, 7, 12), 2);
    expect(w.map((x) => x.weekStart)).toEqual(["2027-01-04", "2026-12-28"]);
    expect(w[1].volume).toBe(500);
  });

  it("is empty-safe: no history gives N empty weeks", () => {
    const w = weeklyProgress([], [], NOW, 3);
    expect(w).toHaveLength(3);
    expect(w.every((x) => x.volume === 0 && x.sessions === 0 && x.compare === null)).toBe(true);
  });
});

describe("splitDayProgress", () => {
  const days = [{ id: "push", name: "Push" }, { id: "pull", name: "Pull" }];
  const sessions = [
    sess("p1", at(2026, 12, 7), { day: "push" }),
    sess("p2", at(2026, 12, 14), { day: "push" }),
    sess("p3", at(2026, 12, 19, 9), { day: "push", open: true }),
    sess("q1", at(2026, 12, 9), { day: "other" }),
  ];
  const facts = [
    ...lift("p1", sessions[0].startedAt, "bench", [[100, 10]]), ...lift("p1", sessions[0].startedAt, "row", [[50, 8]]),
    ...lift("p2", sessions[1].startedAt, "bench", [[100, 11]]), ...lift("p2", sessions[1].startedAt, "row", [[50, 10]]),
    ...lift("p3", sessions[2].startedAt, "bench", [[100, 1]]),
  ];
  const [push, pull] = splitDayProgress(facts, sessions, days);

  it("judges the last finished session of a day against the previous session of the same day", () => {
    expect(push.last).toMatchObject({ sessionId: "p2", volume: 1600 });
    expect(push.last?.compare).toMatchObject({ delta: 200, verdict: "growth" });
  });

  it("counts how many lifts grew out of how many were scored", () => {
    expect(push.last).toMatchObject({ grew: 2, scored: 2 });
  });

  it("ignores the open session and other days, and trends oldest first", () => {
    expect(push.finished).toBe(2);
    expect(push.trend).toEqual([1400, 1600]);
  });

  it("handles a day that was never trained", () => {
    expect(pull).toMatchObject({ name: "Pull", finished: 0, last: null, trend: [] });
  });

  it("gives a day with one session no verdict", () => {
    const only = splitDayProgress(facts.filter((f) => f.sessionId === "p1"), [sessions[0]], days)[0];
    expect(only.last?.compare).toBeNull();
  });

  it("keeps at most the last 8 sessions in the trend", () => {
    const many = Array.from({ length: 10 }, (_, i) => sess(`m${i}`, at(2026, 10, 1 + i), { day: "push" }));
    const f = many.flatMap((s, i) => lift(s.id, s.startedAt, "bench", [[100, 10 + i]]));
    expect(splitDayProgress(f, many, days)[0].trend).toHaveLength(8);
  });
});

describe("exerciseMovers", () => {
  const sessions = [
    sess("s1", at(2026, 11, 25)), sess("s2", at(2026, 12, 7)), sess("s3", at(2026, 12, 10)), sess("s4", at(2026, 12, 1)),
    sess("s5", at(2026, 12, 15)), sess("s6", at(2026, 10, 1)), sess("s7", at(2026, 10, 8)),
    sess("s8", at(2026, 12, 2)), sess("s9", at(2026, 12, 9)), sess("open", at(2026, 12, 19, 9), { open: true }),
    sess("s10", at(2026, 11, 26)), sess("s11", at(2026, 12, 8)),
  ];
  const facts = [
    ...lift("s1", sessions[0].startedAt, "bench", [[100, 10]]), ...lift("s2", sessions[1].startedAt, "bench", [[100, 11]]), // +10%
    ...lift("s4", sessions[3].startedAt, "squat", [[100, 20]]), ...lift("s3", sessions[2].startedAt, "squat", [[100, 15]]), // -25%
    ...lift("s5", sessions[4].startedAt, "curl", [[20, 10]]),                                                              // one session
    ...lift("s6", sessions[5].startedAt, "oldrow", [[50, 10]]), ...lift("s7", sessions[6].startedAt, "oldrow", [[50, 20]]), // outside window
    ...lift("s8", sessions[7].startedAt, "pullup", [[0, 10]]), ...lift("s9", sessions[8].startedAt, "pullup", [[0, 12]]),   // bodyweight
    ...lift("open", sessions[9].startedAt, "bench", [[100, 1]]),                                                           // open session
    ...lift("s10", sessions[10].startedAt, "ohp", [[40, 10]]), ...lift("s11", sessions[11].startedAt, "ohp", [[40, 15]]),   // +50%
    ...lift("s1", sessions[0].startedAt, "calf", [[60, 10]]), ...lift("s2", sessions[1].startedAt, "calf", [[60, 10], [0, 0]]), // +0% -> same
  ];
  const m = exerciseMovers(facts, sessions, NOW, 30);

  it("lists growing lifts best first and down lifts worst first", () => {
    expect(m.growing.map((x) => x.exerciseId)).toEqual(["ohp", "bench"]);
    expect(m.down.map((x) => x.exerciseId)).toEqual(["squat"]);
    expect(m.growing[0]).toMatchObject({ pct: 0.5, verdict: "growth" });
    expect(m.down[0]).toMatchObject({ pct: -0.25, verdict: "down" });
  });

  it("counts unchanged lifts without listing them", () => {
    expect(m.same).toBe(1);
  });

  it("leaves out single-session, out-of-window and bodyweight exercises", () => {
    const ids = [...m.growing, ...m.down].map((x) => x.exerciseId);
    for (const id of ["curl", "oldrow", "pullup"]) expect(ids).not.toContain(id);
  });

  it("uses the latest FINISHED session, never the open one", () => {
    expect(m.growing.find((x) => x.exerciseId === "bench")).toMatchObject({ sessionId: "s2", pct: 0.1 });
  });
});
