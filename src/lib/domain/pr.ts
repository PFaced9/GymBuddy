import { e1rm } from "./e1rm";

export interface PrInput {
  id: string;
  startedAt: string; // session start, ISO
  setNumber: number;
  weight: number;
  reps: number;
}
export type PrType = "e1rm" | "weight";
export interface PrEvent {
  setId: string;
  type: PrType;
}

/**
 * A set is a PR when it strictly beats every EARLIER set of the same exercise
 * (earlier = previous sessions, or earlier sets within the same session) on
 * e1RM or on raw weight. The very first set ever logged has nothing to beat,
 * so it is not a PR. Mirrors the SQL `exercise_pr_events` window logic.
 */
export function findPrEvents(sets: readonly PrInput[]): PrEvent[] {
  const ordered = [...sets].sort(
    (a, b) => a.startedAt.localeCompare(b.startedAt) || a.setNumber - b.setNumber,
  );
  const events: PrEvent[] = [];
  let bestE1rm: number | null = null;
  let bestWeight = 0;
  for (const s of ordered) {
    const est = e1rm(s.weight, s.reps);
    if (bestE1rm !== null) {
      if (est > bestE1rm) events.push({ setId: s.id, type: "e1rm" });
      else if (s.weight > bestWeight) events.push({ setId: s.id, type: "weight" });
    }
    bestE1rm = bestE1rm === null ? est : Math.max(bestE1rm, est);
    bestWeight = Math.max(bestWeight, s.weight);
  }
  return events;
}
