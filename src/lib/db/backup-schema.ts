// Pure (zod only, no Dexie) so the server route can validate an uploaded backup with the same rules the app restores with.
import { z } from "zod";
import { MUSCLE_GROUPS } from "@/lib/types";

const iso = z.string().min(1);
const schema = z.object({
  app: z.literal("gym-buddy"),
  version: z.literal(1),
  exportedAt: iso,
  exercises: z.array(z.object({ id: z.string(), ownerId: z.string().nullable(), name: z.string().min(1).max(60), muscleGroup: z.enum(MUSCLE_GROUPS) })),
  splits: z.array(z.object({ id: z.string(), ownerId: z.string().nullable(), name: z.string().min(1), isActive: z.boolean(), targetDaysPerWeek: z.number().int().min(1).max(7), activatedAt: iso.nullable() })),
  splitDays: z.array(z.object({ id: z.string(), splitId: z.string(), name: z.string().min(1), position: z.number().int() })),
  splitDayExercises: z.array(z.object({ id: z.string(), splitDayId: z.string(), exerciseId: z.string(), position: z.number().int(), targetSets: z.number().int(), targetReps: z.number().int() })),
  sessions: z.array(z.object({
    id: z.string(), ownerId: z.string(), splitDayId: z.string().nullable(), startedAt: iso, endedAt: iso.nullable(),
    notes: z.string(), updatedAt: iso, deletedAt: iso.nullable(), plan: z.array(z.string()), skipped: z.array(z.string()),
  })),
  sessionSets: z.array(z.object({
    id: z.string(), sessionId: z.string(), ownerId: z.string(), exerciseId: z.string(), setNumber: z.number().int(),
    weight: z.number().min(0).max(1000), reps: z.number().int().min(1).max(100),
    note: z.string().max(500).default(""), restSec: z.number().int().min(0).nullable().default(null), completedAt: iso.nullable().default(null),
    updatedAt: iso, deletedAt: iso.nullable(),
  })),
});
export type Backup = z.infer<typeof schema>;

/** Parses and validates a backup file. Throws with a readable message and touches nothing if it is not a valid backup. */
export function parseBackup(text: string): Backup {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error("That file isn't valid JSON."); }
  const r = schema.safeParse(json);
  if (!r.success) throw new Error("That file isn't a GymBuddy backup (or it's from a newer version).");
  return r.data;
}
