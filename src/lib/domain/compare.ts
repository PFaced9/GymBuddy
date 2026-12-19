import { e1rm } from "./e1rm";
import { totalVolume } from "./volume";

export interface SetRef {
  weight: number;
  reps: number;
}
export type Verdict = "up" | "same" | "down";
export interface SetComparison {
  weightDelta: number; // kg, current - last
  repsDelta: number;
  verdict: Verdict;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** What to compare set `index` (0-based) against: the same set number last time, else the last set you did. */
export function referenceSet(lastSets: readonly SetRef[], index: number): SetRef | null {
  if (lastSets.length === 0) return null;
  return lastSets[Math.min(index, lastSets.length - 1)];
}

/** Compare a set to its reference. Verdict is by estimated 1RM so a weight-for-reps trade is judged fairly. */
export function compareSet(current: SetRef, ref: SetRef | null): SetComparison | null {
  if (!ref) return null;
  const diff = e1rm(current.weight, current.reps) - e1rm(ref.weight, ref.reps);
  return {
    weightDelta: round(current.weight - ref.weight),
    repsDelta: current.reps - ref.reps,
    verdict: Math.abs(diff) < 0.1 ? "same" : diff > 0 ? "up" : "down",
  };
}

/** A session counts as growth above +2% total weight x reps, down below -2%, and same in between (edges are "same"). */
export const GROWTH_BAND = 0.02;
export type ExerciseVerdict = "growth" | "same" | "down";

export interface ExerciseComparison {
  currentTotal: number; // kg: sum of weight x reps this session
  lastTotal: number; // kg: same for the previous session of this exercise
  delta: number; // currentTotal - lastTotal
  pct: number | null; // delta / lastTotal, 4 dp; null when lastTotal <= 0 (not scored)
  verdict: ExerciseVerdict | null; // null exactly when pct is null
  progress: number | null; // 0..1 toward growth (last total + band); 1 only once the verdict is "growth"
  toGrowth: number | null; // whole kg still needed for "growth"; 0 once reached
  setCountDelta: number;
  topWeightDelta: number;
  e1rmDelta: number; // best e1RM now - then, 1 dp
}

// "+ 0" turns -0 into 0 so zero deltas compare and print cleanly.
const roundTo = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp + 0;
const bestE1rm = (sets: readonly SetRef[]) => sets.reduce((m, s) => Math.max(m, e1rm(s.weight, s.reps)), 0);
const topWeight = (sets: readonly SetRef[]) => sets.reduce((m, s) => Math.max(m, s.weight), 0);

function verdictFor(delta: number, lastTotal: number): ExerciseVerdict {
  const pct = roundTo(delta / lastTotal, 4); // rounding absorbs float noise at exactly +/-2%
  return pct > GROWTH_BAND ? "growth" : pct < -GROWTH_BAND ? "down" : "same";
}

/** The verdict part of any "this total vs last total" comparison (an exercise, a session, a week). */
export interface TotalComparison {
  delta: number;
  pct: number | null; // delta / lastTotal, 4 dp; null when lastTotal <= 0 (not scored)
  verdict: ExerciseVerdict | null; // null exactly when pct is null
  progress: number | null; // 0..1 toward growth; 1 only once the verdict is "growth"
  toGrowth: number | null; // whole kg still needed for "growth"; 0 once reached
}

/** Judge a total weight x reps against the one before it. lastTotal <= 0 is comparable but not scored. */
export function compareTotals(currentTotal: number, lastTotal: number): TotalComparison {
  const delta = roundTo(currentTotal - lastTotal, 4);
  if (lastTotal <= 0) return { delta, pct: null, verdict: null, progress: null, toGrowth: null };

  // Smallest whole kg that makes the verdict "growth": estimate, then settle it against verdictFor itself.
  let toGrowth = Math.max(0, Math.floor(lastTotal * GROWTH_BAND - delta) + 1);
  while (verdictFor(delta + toGrowth, lastTotal) !== "growth") toGrowth++;
  while (toGrowth > 0 && verdictFor(delta + toGrowth - 1, lastTotal) === "growth") toGrowth--;

  const verdict = verdictFor(delta, lastTotal);
  return {
    delta,
    pct: roundTo(delta / lastTotal, 4),
    verdict,
    // Capped just under full until growth is earned, so an exact +2% ("same") never shows a full bar.
    progress: verdict === "growth" ? 1 : Math.min(0.99, Math.max(0, currentTotal / (lastTotal * (1 + GROWTH_BAND)))),
    toGrowth,
  };
}

/**
 * Judge an exercise by total weight x reps against its previous session. Null = nothing to compare to.
 * A baseline with no weight (bodyweight) is comparable but not scored: verdict, pct, progress and toGrowth are null.
 */
export function compareExercise(
  current: readonly SetRef[], last: readonly SetRef[] | null | undefined,
): ExerciseComparison | null {
  if (!last || last.length === 0) return null;
  const currentTotal = totalVolume(current);
  const lastTotal = totalVolume(last);
  return {
    ...compareTotals(currentTotal, lastTotal),
    currentTotal, lastTotal,
    setCountDelta: current.length - last.length,
    topWeightDelta: roundTo(topWeight(current) - topWeight(last), 2),
    e1rmDelta: roundTo(bestE1rm(current) - bestE1rm(last), 1),
  };
}

/** What the workout screen shows while sets are still being logged: never "same" or "down", only progress toward growth. */
export type LiveState = "no-baseline" | "not-scored" | "chasing" | "growth";

export function liveState(cmp: ExerciseComparison | null): LiveState {
  if (!cmp) return "no-baseline";
  if (cmp.verdict === null) return "not-scored";
  return cmp.verdict === "growth" ? "growth" : "chasing";
}
