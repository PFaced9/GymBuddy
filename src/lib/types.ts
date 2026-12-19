export const MUSCLE_GROUPS = [
  "chest", "back", "shoulders", "biceps", "triceps",
  "quads", "hamstrings", "glutes", "calves", "core",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

/** All timestamps are ISO-8601 UTC strings (what Postgres timestamptz round-trips to). */
export interface Exercise {
  id: string;
  ownerId: string | null; // null = global seed
  name: string;
  muscleGroup: MuscleGroup;
}
export interface Split {
  id: string;
  ownerId: string | null; // null = starter template
  name: string;
  isActive: boolean;
  targetDaysPerWeek: number;
  activatedAt: string | null;
}
export interface SplitDay {
  id: string;
  splitId: string;
  name: string;
  position: number;
}
export interface SplitDayExercise {
  id: string;
  splitDayId: string;
  exerciseId: string;
  position: number;
  targetSets: number;
  targetReps: number;
}
export interface Session {
  id: string;
  ownerId: string;
  splitDayId: string | null;
  startedAt: string;
  endedAt: string | null;
  notes: string;
  updatedAt: string;
  deletedAt: string | null;
  /** Local-only UI state (not part of the synced schema): exercise order + skipped ones. */
  plan: string[];
  skipped: string[];
}
export interface SessionSet {
  id: string;
  sessionId: string;
  ownerId: string;
  exerciseId: string;
  setNumber: number;
  weight: number; // kg
  reps: number;
  /** Free-text note about this set ("felt easy", "left shoulder pinch"). */
  note: string;
  /** Seconds rested before this set (since the previous completed set of the same exercise). null = first set / unknown. */
  restSec: number | null;
  /** When the set was ticked done; drives the rest timer. */
  completedAt: string | null;
  updatedAt: string;
  deletedAt: string | null;
}

export const LIMITS = { weightMax: 1000, repsMax: 100, setsMax: 50, noteMax: 500, nameMax: 60 } as const;
