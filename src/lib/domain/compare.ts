import { e1rm } from "./e1rm";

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
