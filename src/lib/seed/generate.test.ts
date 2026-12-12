import { describe, expect, it } from "vitest";
import { generateDemoData } from "./generate";
import { SEED_EXERCISES } from "./exercises";
import { STARTER_SPLITS } from "./splits";
import { deterministicUuid } from "./ids";
import { e1rm } from "@/lib/domain/e1rm";
import { findPrEvents } from "@/lib/domain/pr";
import { LIMITS } from "@/lib/types";

const now = new Date(2026, 11, 12, 20, 0); // Sat 12 Dec 2026, 20:00 local
const opts = { ownerId: "owner-a", now, weeks: 12, seed: 7 } as const;

describe("seed catalogue", () => {
  it("has ~40 exercises with unique ids and names", () => {
    expect(SEED_EXERCISES).toHaveLength(40);
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(40);
    expect(new Set(SEED_EXERCISES.map((e) => e.name)).size).toBe(40);
  });
  it("only references known exercises in starter splits", () => {
    const names = new Set(SEED_EXERCISES.map((e) => e.name));
    for (const s of STARTER_SPLITS) for (const d of s.days) for (const e of d.exercises) expect(names.has(e.name)).toBe(true);
  });
  it("produces valid uuid-shaped ids", () => {
    expect(deterministicUuid("x")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(deterministicUuid("x")).toBe(deterministicUuid("x"));
    expect(deterministicUuid("x")).not.toBe(deterministicUuid("y"));
  });
});

describe("generateDemoData", () => {
  const data = generateDemoData(opts);
  it("is deterministic for the same inputs", () => {
    expect(generateDemoData(opts)).toEqual(data);
  });
  it("differs per seed", () => {
    expect(generateDemoData({ ...opts, seed: 8 }).sessions.length).not.toBe(0);
    expect(generateDemoData({ ...opts, seed: 8 })).not.toEqual(data);
  });
  it("makes a plausible number of sessions with none in the future", () => {
    expect(data.sessions.length).toBeGreaterThan(25);
    expect(data.sessions.length).toBeLessThanOrEqual(36);
    for (const s of data.sessions) {
      expect(new Date(s.startedAt).getTime()).toBeLessThan(now.getTime());
      expect(s.endedAt).not.toBeNull();
      expect(new Date(s.endedAt!).getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });
  it("has unique ids and valid FK links", () => {
    const sessionIds = new Set(data.sessions.map((s) => s.id));
    expect(sessionIds.size).toBe(data.sessions.length);
    expect(new Set(data.sessionSets.map((s) => s.id)).size).toBe(data.sessionSets.length);
    const exIds = new Set(data.exercises.map((e) => e.id));
    for (const set of data.sessionSets) {
      expect(sessionIds.has(set.sessionId)).toBe(true);
      expect(exIds.has(set.exerciseId)).toBe(true);
    }
  });
  it("keeps every set inside the validation limits", () => {
    for (const s of data.sessionSets) {
      expect(s.weight).toBeGreaterThanOrEqual(0);
      expect(s.weight).toBeLessThanOrEqual(LIMITS.weightMax);
      expect(s.reps).toBeGreaterThanOrEqual(1);
      expect(s.reps).toBeLessThanOrEqual(LIMITS.repsMax);
    }
  });
  it("rotates through the active split in order", () => {
    const active = data.splits.find((s) => s.isActive)!;
    const days = data.splitDays.filter((d) => d.splitId === active.id).sort((a, b) => a.position - b.position);
    const seq = [...data.sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((s) => s.splitDayId);
    seq.forEach((id, i) => expect(id).toBe(days[i % days.length].id));
  });
  it("shows gradual progression: bench e1RM ends higher than it starts", () => {
    const bench = SEED_EXERCISES.find((e) => e.name === "Barbell Bench Press")!;
    const startOf = new Map(data.sessions.map((s) => [s.id, s.startedAt]));
    const benchSets = data.sessionSets
      .filter((s) => s.exerciseId === bench.id)
      .sort((a, b) => startOf.get(a.sessionId)!.localeCompare(startOf.get(b.sessionId)!));
    const best = (xs: typeof benchSets) => Math.max(...xs.map((s) => e1rm(s.weight, s.reps)));
    const third = Math.floor(benchSets.length / 3);
    expect(best(benchSets.slice(-third))).toBeGreaterThan(best(benchSets.slice(0, third)));
  });
  it("misses some sessions so adherence is not flat", () => {
    const perWeek = new Map<string, number>();
    for (const s of data.sessions) {
      const d = new Date(s.startedAt);
      const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
      const k = monday.toDateString();
      perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
    }
    expect(new Set(perWeek.values()).size).toBeGreaterThan(1);
  });
  it("keeps PRs from becoming meaningless (10-50%: double progression makes every rep-up a PR, unchecked inflation was 60-68%)", () => {
    for (const seed of [7, 8, 9]) {
      const d = generateDemoData({ ...opts, seed });
      const start = new Map(d.sessions.map((x) => [x.id, x.startedAt]));
      const byEx = new Map<string, typeof d.sessionSets>();
      for (const x of d.sessionSets) byEx.set(x.exerciseId, [...(byEx.get(x.exerciseId) ?? []), x]);
      let pairs = 0;
      let withPr = 0;
      for (const sets of byEx.values()) {
        const prIds = new Set(
          findPrEvents(sets.map((x) => ({ id: x.id, startedAt: start.get(x.sessionId)!, setNumber: x.setNumber, weight: x.weight, reps: x.reps }))).map((e) => e.setId),
        );
        const perSession = new Map<string, boolean>();
        for (const x of sets) perSession.set(x.sessionId, (perSession.get(x.sessionId) ?? false) || prIds.has(x.id));
        pairs += perSession.size;
        withPr += [...perSession.values()].filter(Boolean).length;
      }
      const rate = withPr / pairs;
      expect(rate, `seed ${seed}`).toBeGreaterThan(0.1);
      expect(rate, `seed ${seed}`).toBeLessThan(0.5);
    }
  });
  it("shows progress on nearly every exercise and regression on none", () => {
    for (const seed of [7, 8, 9]) {
      const d = generateDemoData({ ...opts, seed });
      const start = new Map(d.sessions.map((x) => [x.id, x.startedAt]));
      let up = 0;
      let total = 0;
      for (const exId of new Set(d.sessionSets.map((x) => x.exerciseId))) {
        const bySession = new Map<string, number>();
        for (const x of d.sessionSets.filter((y) => y.exerciseId === exId)) {
          bySession.set(x.sessionId, Math.max(bySession.get(x.sessionId) ?? 0, e1rm(x.weight, x.reps)));
        }
        const series = [...bySession.entries()].sort((a, b) => start.get(a[0])!.localeCompare(start.get(b[0])!)).map((e) => e[1]);
        const third = Math.max(1, Math.floor(series.length / 3));
        const first = Math.max(...series.slice(0, third));
        const last = Math.max(...series.slice(-third));
        expect(last, `seed ${seed} exercise ${exId}`).toBeGreaterThanOrEqual(first);
        total += 1;
        if (last > first) up += 1;
      }
      expect(up / total, `seed ${seed}`).toBeGreaterThanOrEqual(0.8);
    }
  });
  it("raises the working weight on bench press at least once in 12 weeks", () => {
    for (const seed of [7, 8, 9]) {
      const d = generateDemoData({ ...opts, seed });
      for (const name of ["Barbell Bench Press"]) {
        const ex = SEED_EXERCISES.find((e) => e.name === name)!;
        const weights = new Set(d.sessionSets.filter((x) => x.exerciseId === ex.id).map((x) => x.weight));
        expect(weights.size, `seed ${seed} ${name}`).toBeGreaterThan(1);
      }
    }
  });
});
