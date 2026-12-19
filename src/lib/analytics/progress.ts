import { addWeeks, format, startOfWeek } from "date-fns";
import { compareTotals, type TotalComparison } from "@/lib/domain/compare";
import type { Session } from "@/lib/types";
import { exerciseSessions, recentPrs, sessionExerciseVerdicts, type SetFact } from "./index";

const weekKey = (d: Date) => format(startOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd");

export interface WeekProgress {
  weekStart: string; // yyyy-MM-dd of the Monday, local time
  sessions: number;
  volume: number; // kg: sum of weight x reps
  prs: number;
  inProgress: boolean; // the week that contains `now`
  /** vs the previous week that had any volume (a skipped week is not "0 kg to beat"); null for the first trained week and for finished rest weeks. */
  compare: (TotalComparison & { baselineWeekStart: string }) | null;
}

/**
 * One row per Monday-Sunday week, newest first, `weeks` rows. Rest weeks are kept so gaps stay visible.
 * The open session counts toward the current week (as Home does), so the numbers move live.
 */
export function weeklyProgress(facts: readonly SetFact[], sessions: readonly Session[], now: Date, weeks = 8): WeekProgress[] {
  const live = sessions.filter((s) => !s.deletedAt);
  const sessionWeek = new Map(live.map((s) => [s.id, weekKey(new Date(s.startedAt))]));
  const totals = new Map<string, { sessions: number; volume: number; prs: number }>();
  const slot = (key: string) => {
    const t = totals.get(key) ?? { sessions: 0, volume: 0, prs: 0 };
    totals.set(key, t);
    return t;
  };
  for (const s of live) slot(sessionWeek.get(s.id) as string).sessions += 1;
  for (const f of facts) slot(sessionWeek.get(f.sessionId) ?? weekKey(new Date(f.startedAt))).volume += f.volume;
  for (const pr of recentPrs(facts, null, Number.MAX_SAFE_INTEGER)) slot(sessionWeek.get(pr.sessionId) ?? weekKey(new Date(pr.startedAt))).prs += 1;

  const thisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const earliest = [...totals.keys()].sort()[0];
  const from = new Date(Math.min(earliest ? new Date(`${earliest}T00:00:00`).getTime() : Infinity, addWeeks(thisWeek, -(weeks - 1)).getTime()));

  const out: WeekProgress[] = [];
  let lastTrained: { key: string; volume: number } | null = null;
  for (let w = startOfWeek(from, { weekStartsOn: 1 }); w.getTime() <= thisWeek.getTime(); w = addWeeks(w, 1)) {
    const key = format(w, "yyyy-MM-dd");
    const t = totals.get(key) ?? { sessions: 0, volume: 0, prs: 0 };
    const trained = t.volume > 0;
    const inProgress = key === weekKey(now);
    out.push({
      weekStart: key, ...t, inProgress,
      // The open week always gets a target (even before the first set), so Monday morning shows "N kg to growth".
      compare: (trained || inProgress) && lastTrained ? { ...compareTotals(t.volume, lastTrained.volume), baselineWeekStart: lastTrained.key } : null,
    });
    if (trained) lastTrained = { key, volume: t.volume };
  }
  return out.slice(-weeks).reverse();
}

export interface DayProgress {
  splitDayId: string;
  name: string;
  finished: number; // finished sessions of this day
  last: {
    sessionId: string;
    startedAt: string;
    volume: number;
    compare: TotalComparison | null; // vs the previous session of the same day
    grew: number; // lifts that grew in that session...
    scored: number; // ...out of lifts that could be scored
  } | null;
  trend: number[]; // volume of the last (up to 8) finished sessions, oldest first
}

/** Progress per split day, from finished sessions only (an open workout never produces a day verdict). */
export function splitDayProgress(
  facts: readonly SetFact[], sessions: readonly Session[], days: readonly { id: string; name: string }[],
): DayProgress[] {
  const volume = new Map<string, number>();
  for (const f of facts) volume.set(f.sessionId, (volume.get(f.sessionId) ?? 0) + f.volume);
  const done = sessions
    .filter((s) => !s.deletedAt && s.endedAt && volume.has(s.id))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  return days.map((day) => {
    const mine = done.filter((s) => s.splitDayId === day.id);
    const latest = mine.at(-1);
    const prev = mine.at(-2);
    let last: DayProgress["last"] = null;
    if (latest) {
      const verdicts = sessionExerciseVerdicts(facts, latest.id).filter((v) => v.compare?.verdict);
      const v = volume.get(latest.id) ?? 0;
      last = {
        sessionId: latest.id, startedAt: latest.startedAt, volume: v,
        compare: prev ? compareTotals(v, volume.get(prev.id) ?? 0) : null,
        grew: verdicts.filter((x) => x.compare?.verdict === "growth").length,
        scored: verdicts.length,
      };
    }
    return { splitDayId: day.id, name: day.name, finished: mine.length, last, trend: mine.slice(-8).map((s) => volume.get(s.id) ?? 0) };
  });
}

export interface Mover {
  exerciseId: string;
  sessionId: string;
  startedAt: string;
  pct: number;
  delta: number;
  verdict: "growth" | "down";
}

/** Latest finished session of each exercise trained in the window, judged against its own previous session. */
export function exerciseMovers(
  facts: readonly SetFact[], sessions: readonly Session[], now: Date, windowDays = 30,
): { growing: Mover[]; down: Mover[]; same: number } {
  const ended = new Set(sessions.filter((s) => !s.deletedAt && s.endedAt).map((s) => s.id));
  const since = now.getTime() - windowDays * 86_400_000;
  const growing: Mover[] = [];
  const down: Mover[] = [];
  let same = 0;
  for (const exerciseId of new Set(facts.map((f) => f.exerciseId))) {
    const last = exerciseSessions(facts, exerciseId).filter((r) => ended.has(r.sessionId)).at(-1);
    const c = last?.compare;
    if (!last || !c || c.verdict === null || c.pct === null || new Date(last.startedAt).getTime() < since) continue;
    if (c.verdict === "same") { same += 1; continue; }
    (c.verdict === "growth" ? growing : down).push({ exerciseId, sessionId: last.sessionId, startedAt: last.startedAt, pct: c.pct, delta: c.delta, verdict: c.verdict });
  }
  growing.sort((a, b) => b.pct - a.pct);
  down.sort((a, b) => a.pct - b.pct);
  return { growing, down, same };
}
