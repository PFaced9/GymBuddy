/**
 * PREVIEW-ONLY stand-ins. These compute in the browser what the Postgres functions
 * (exercise_sessions, weekly_muscle_volume, split_adherence, ...) will compute
 * server-side. Names and output shapes mirror those functions so the swap is mechanical.
 */
import {
  addWeeks, differenceInCalendarDays, format, startOfDay, startOfWeek, subDays, subWeeks,
} from "date-fns";
import type { Exercise, MuscleGroup, Session, SessionSet, Split } from "@/lib/types";
import { compareExercise, type ExerciseComparison } from "@/lib/domain/compare";
import { e1rm } from "@/lib/domain/e1rm";
import { findPrEvents, type PrType } from "@/lib/domain/pr";
import { currentStreakWeeks } from "@/lib/domain/streak";

export type Range = "4w" | "12w" | "6m" | "1y" | "all";
export const RANGES: readonly { key: Range; label: string }[] = [
  { key: "4w", label: "4w" }, { key: "12w", label: "12w" }, { key: "6m", label: "6m" },
  { key: "1y", label: "1y" }, { key: "all", label: "All" },
];

export function rangeStart(range: Range, now: Date): Date | null {
  const today = startOfDay(now);
  switch (range) {
    case "4w": return subWeeks(startOfWeek(today, { weekStartsOn: 1 }), 3);
    case "12w": return subWeeks(startOfWeek(today, { weekStartsOn: 1 }), 11);
    case "6m": return subDays(today, 182);
    case "1y": return subDays(today, 365);
    case "all": return null;
  }
}

export interface SetFact {
  setId: string;
  sessionId: string;
  startedAt: string;
  exerciseId: string;
  muscleGroup: MuscleGroup;
  setNumber: number;
  weight: number;
  reps: number;
  volume: number;
  e1rm: number;
  note: string;
  restSec: number | null;
}

/** Equivalent of the `set_facts` view: live sets joined to live sessions and exercises. */
export function buildSetFacts(
  sets: readonly SessionSet[], sessions: readonly Session[], exercises: readonly Exercise[],
): SetFact[] {
  const sess = new Map(sessions.filter((s) => !s.deletedAt).map((s) => [s.id, s]));
  const ex = new Map(exercises.map((e) => [e.id, e]));
  const out: SetFact[] = [];
  for (const s of sets) {
    if (s.deletedAt) continue;
    const session = sess.get(s.sessionId);
    const exercise = ex.get(s.exerciseId);
    if (!session || !exercise) continue;
    out.push({
      setId: s.id, sessionId: s.sessionId, startedAt: session.startedAt, exerciseId: s.exerciseId,
      muscleGroup: exercise.muscleGroup, setNumber: s.setNumber, weight: s.weight, reps: s.reps,
      volume: s.weight * s.reps, e1rm: e1rm(s.weight, s.reps),
      note: s.note ?? "", restSec: s.restSec ?? null,
    });
  }
  return out;
}

const inRange = (iso: string, from: Date | null, to: Date | null): boolean => {
  const t = new Date(iso).getTime();
  return (from === null || t >= from.getTime()) && (to === null || t <= to.getTime());
};

/** set id -> PR type, for one exercise, computed over its whole history. */
export function prMapForExercise(facts: readonly SetFact[], exerciseId: string): Map<string, PrType> {
  const ofEx = facts.filter((f) => f.exerciseId === exerciseId);
  const events = findPrEvents(ofEx.map((f) => ({
    id: f.setId, startedAt: f.startedAt, setNumber: f.setNumber, weight: f.weight, reps: f.reps,
  })));
  return new Map(events.map((e) => [e.setId, e.type]));
}

export interface ExerciseSessionRow {
  sessionId: string;
  startedAt: string;
  sets: { setId: string; weight: number; reps: number }[];
  topWeight: number;
  topReps: number;
  bestE1rm: number;
  volume: number;
  /** Weight x reps verdict vs the previous session of this exercise; null for the first session. */
  compare: ExerciseComparison | null;
  hasPr: boolean;
}

/** exercise_sessions(p_user, p_exercise, p_from): one row per session, oldest first. */
export function exerciseSessions(
  facts: readonly SetFact[], exerciseId: string, from: Date | null = null,
): ExerciseSessionRow[] {
  const prs = prMapForExercise(facts, exerciseId);
  const bySession = new Map<string, SetFact[]>();
  for (const f of facts) {
    if (f.exerciseId !== exerciseId) continue;
    const list = bySession.get(f.sessionId) ?? [];
    list.push(f);
    bySession.set(f.sessionId, list);
  }
  const rows: ExerciseSessionRow[] = [...bySession.values()]
    .map((list) => {
      const sets = [...list].sort((a, b) => a.setNumber - b.setNumber);
      const top = [...sets].sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
      return {
        sessionId: sets[0].sessionId,
        startedAt: sets[0].startedAt,
        sets: sets.map((s) => ({ setId: s.setId, weight: s.weight, reps: s.reps })),
        topWeight: top.weight,
        topReps: top.reps,
        bestE1rm: Math.max(...sets.map((s) => s.e1rm)),
        volume: sets.reduce((sum, s) => sum + s.volume, 0),
        compare: null,
        hasPr: sets.some((s) => prs.has(s.setId)),
      } satisfies ExerciseSessionRow;
    })
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  rows.forEach((r, i) => {
    if (i === 0) return;
    r.compare = compareExercise(r.sets, rows[i - 1].sets);
  });
  return from ? rows.filter((r) => inRange(r.startedAt, from, null)) : rows;
}

/** Total weight x reps per session for the exercise, oldest first; pass the open session's id to leave its partial total out. */
export function exerciseVolumeTrend(facts: readonly SetFact[], exerciseId: string, excludeSessionId?: string): number[] {
  return exerciseSessions(facts, exerciseId).filter((r) => r.sessionId !== excludeSessionId).map((r) => r.volume);
}

/** One verdict per exercise done in a session (order of first appearance), each against that exercise's previous session. */
export function sessionExerciseVerdicts(
  facts: readonly SetFact[], sessionId: string,
): { exerciseId: string; compare: ExerciseComparison | null }[] {
  const ids = [...new Set(facts.filter((f) => f.sessionId === sessionId).map((f) => f.exerciseId))];
  return ids.map((exerciseId) => ({
    exerciseId,
    compare: exerciseSessions(facts, exerciseId).find((r) => r.sessionId === sessionId)?.compare ?? null,
  }));
}

/** exercise_best_sets: heaviest weight achieved for AT LEAST n reps, n = 1..12. */
export function exerciseBestSets(facts: readonly SetFact[], exerciseId: string) {
  const ofEx = facts.filter((f) => f.exerciseId === exerciseId);
  const out: { reps: number; weight: number; startedAt: string; e1rm: number }[] = [];
  for (let n = 1; n <= 12; n++) {
    const cands = ofEx.filter((f) => f.reps >= n);
    if (cands.length === 0) continue;
    const best = cands.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.startedAt > a.startedAt) ? b : a));
    out.push({ reps: n, weight: best.weight, startedAt: best.startedAt, e1rm: e1rm(best.weight, n) });
  }
  // one row per distinct set: when the same set is the best for several rep counts, keep the highest (60 kg x 6, not x 1)
  return out.filter((r, i) => i === out.length - 1 || r.weight !== out[i + 1].weight || r.startedAt !== out[i + 1].startedAt);
}

/** reps_at_weight: max reps per session at an exact weight. */
export function repsAtWeight(facts: readonly SetFact[], exerciseId: string, weight: number, from: Date | null) {
  const per = new Map<string, { startedAt: string; reps: number }>();
  for (const f of facts) {
    if (f.exerciseId !== exerciseId || f.weight !== weight || !inRange(f.startedAt, from, null)) continue;
    const cur = per.get(f.sessionId);
    if (!cur || f.reps > cur.reps) per.set(f.sessionId, { startedAt: f.startedAt, reps: f.reps });
  }
  return [...per.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export interface PrRow {
  sessionId: string;
  exerciseId: string;
  startedAt: string;
  weight: number;
  reps: number;
  e1rm: number;
  type: PrType;
}

/** recent_prs: one row per (session, exercise) = the best PR set in it, newest first. */
export function recentPrs(facts: readonly SetFact[], from: Date | null, limit: number): PrRow[] {
  const byEx = new Map<string, SetFact[]>();
  for (const f of facts) byEx.set(f.exerciseId, [...(byEx.get(f.exerciseId) ?? []), f]);
  const best = new Map<string, PrRow>();
  for (const [exerciseId, list] of byEx) {
    const prs = prMapForExercise(list, exerciseId);
    for (const f of list) {
      const type = prs.get(f.setId);
      if (!type || !inRange(f.startedAt, from, null)) continue;
      const key = `${f.sessionId}:${exerciseId}`;
      const cur = best.get(key);
      if (!cur || f.e1rm > cur.e1rm) {
        best.set(key, { sessionId: f.sessionId, exerciseId, startedAt: f.startedAt, weight: f.weight, reps: f.reps, e1rm: f.e1rm, type });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, limit);
}

export interface DashboardSummary {
  sessions: number;
  volume: number;
  prs: number;
  streakWeeks: number;
}

/** dashboard_summary: counts include in-progress sessions so the dashboard moves live. */
export function dashboardSummary(
  facts: readonly SetFact[], sessions: readonly Session[], from: Date | null, now: Date,
): DashboardSummary {
  const live = sessions.filter((s) => !s.deletedAt);
  const inScope = live.filter((s) => inRange(s.startedAt, from, null));
  return {
    sessions: inScope.length,
    volume: facts.filter((f) => inRange(f.startedAt, from, null)).reduce((a, f) => a + f.volume, 0),
    prs: recentPrs(facts, from, Number.MAX_SAFE_INTEGER).length,
    streakWeeks: currentStreakWeeks(live.map((s) => new Date(s.startedAt)), now),
  };
}

export interface HeatDay {
  date: Date;
  key: string;
  sessions: number;
  volume: number;
}

/** consistency_heatmap: Monday-first grid days from `from` (aligned to a Monday) through `to`. */
export function consistencyHeatmap(
  sessions: readonly Session[], facts: readonly SetFact[], from: Date, to: Date,
): { days: HeatDay[]; maxVolume: number } {
  const key = (d: Date) => format(d, "yyyy-MM-dd");
  const map = new Map<string, HeatDay>();
  const start = startOfWeek(from, { weekStartsOn: 1 });
  for (let d = start; differenceInCalendarDays(to, d) >= 0; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    map.set(key(d), { date: d, key: key(d), sessions: 0, volume: 0 });
  }
  for (const s of sessions) {
    if (s.deletedAt) continue;
    const cell = map.get(key(new Date(s.startedAt)));
    if (cell) cell.sessions += 1;
  }
  for (const f of facts) {
    const cell = map.get(key(new Date(f.startedAt)));
    if (cell) cell.volume += f.volume;
  }
  const days = [...map.values()];
  return { days, maxVolume: Math.max(1, ...days.map((d) => d.volume)) };
}

export interface AdherenceWeek {
  weekStart: Date;
  label: string;
  planned: number;
  completed: number;
  current: boolean;
}

/** split_adherence: planned = target days/week (from the split's activation); completed = sessions on its days. */
export function splitAdherence(
  sessions: readonly Session[], split: Split | undefined, dayIds: ReadonlySet<string>, from: Date, now: Date,
): AdherenceWeek[] {
  if (!split) return [];
  const thisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const activated = split.activatedAt ? startOfWeek(new Date(split.activatedAt), { weekStartsOn: 1 }) : null;
  const out: AdherenceWeek[] = [];
  for (let w = startOfWeek(from, { weekStartsOn: 1 }); w <= thisWeek; w = addWeeks(w, 1)) {
    if (activated && w < activated) continue;
    const end = addWeeks(w, 1);
    const completed = sessions.filter((s) => {
      if (s.deletedAt || !s.splitDayId || !dayIds.has(s.splitDayId)) return false;
      const t = new Date(s.startedAt);
      return t >= w && t < end;
    }).length;
    out.push({ weekStart: w, label: format(w, "d MMM"), planned: split.targetDaysPerWeek, completed, current: w.getTime() === thisWeek.getTime() });
  }
  return out;
}

export interface MuscleWeek {
  weekStart: Date;
  label: string;
  sets: Partial<Record<MuscleGroup, number>>;
  volume: Partial<Record<MuscleGroup, number>>;
}

/** weekly_muscle_volume: sets + volume per muscle group per Monday-based week. */
export function weeklyMuscleVolume(facts: readonly SetFact[], from: Date, now: Date): MuscleWeek[] {
  const thisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const weeks = new Map<number, MuscleWeek>();
  for (let w = startOfWeek(from, { weekStartsOn: 1 }); w <= thisWeek; w = addWeeks(w, 1)) {
    weeks.set(w.getTime(), { weekStart: w, label: format(w, "d MMM"), sets: {}, volume: {} });
  }
  for (const f of facts) {
    const wk = weeks.get(startOfWeek(new Date(f.startedAt), { weekStartsOn: 1 }).getTime());
    if (!wk) continue;
    wk.sets[f.muscleGroup] = (wk.sets[f.muscleGroup] ?? 0) + 1;
    wk.volume[f.muscleGroup] = (wk.volume[f.muscleGroup] ?? 0) + f.volume;
  }
  return [...weeks.values()];
}

/** The most recent OTHER session containing this exercise (what "Last: ..." and pre-fill read). */
export function lastSessionSets(
  facts: readonly SetFact[], exerciseId: string, excludeSessionId: string,
): { startedAt: string; sets: { weight: number; reps: number; note: string }[] } | null {
  const ofEx = facts.filter((f) => f.exerciseId === exerciseId && f.sessionId !== excludeSessionId);
  if (ofEx.length === 0) return null;
  const latest = ofEx.reduce((a, b) => (b.startedAt > a.startedAt ? b : a)).sessionId;
  const sets = ofEx.filter((f) => f.sessionId === latest).sort((a, b) => a.setNumber - b.setNumber);
  return { startedAt: sets[0].startedAt, sets: sets.map((s) => ({ weight: s.weight, reps: s.reps, note: s.note })) };
}

/** Best set ever by estimated 1RM. */
export function bestSet(facts: readonly SetFact[], exerciseId: string): { weight: number; reps: number; e1rm: number; startedAt: string } | null {
  const ofEx = facts.filter((f) => f.exerciseId === exerciseId);
  if (ofEx.length === 0) return null;
  const b = ofEx.reduce((a, c) => (c.e1rm > a.e1rm ? c : a));
  return { weight: b.weight, reps: b.reps, e1rm: b.e1rm, startedAt: b.startedAt };
}

export interface SessionSummary {
  sessionId: string;
  sets: number;
  volume: number;
  exercises: number;
  prs: number;
}

/** Per-session totals for history rows. PRs = distinct (session, exercise) pairs that set a PR. */
export function sessionSummaries(facts: readonly SetFact[]): Map<string, SessionSummary> {
  const out = new Map<string, SessionSummary>();
  const exSeen = new Map<string, Set<string>>();
  for (const f of facts) {
    const s = out.get(f.sessionId) ?? { sessionId: f.sessionId, sets: 0, volume: 0, exercises: 0, prs: 0 };
    s.sets += 1;
    s.volume += f.volume;
    const seen = exSeen.get(f.sessionId) ?? new Set<string>();
    seen.add(f.exerciseId);
    exSeen.set(f.sessionId, seen);
    s.exercises = seen.size;
    out.set(f.sessionId, s);
  }
  for (const pr of recentPrs(facts, null, Number.MAX_SAFE_INTEGER)) {
    const s = out.get(pr.sessionId);
    if (s) s.prs += 1;
  }
  return out;
}
