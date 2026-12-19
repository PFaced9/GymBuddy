import { db } from "./dexie";
import type { Backup } from "./backup-schema";

// The schema and parser live in backup-schema.ts (no Dexie there); re-exported so existing imports keep working.
export { parseBackup, type Backup } from "./backup-schema";

export async function exportBackup(): Promise<Backup> {
  const [exercises, splits, splitDays, splitDayExercises, sessions, sessionSets] = await Promise.all([
    db.exercises.toArray(), db.splits.toArray(), db.splitDays.toArray(),
    db.splitDayExercises.toArray(), db.sessions.toArray(), db.sessionSets.toArray(),
  ]);
  return { app: "gym-buddy", version: 1, exportedAt: new Date().toISOString(), exercises, splits, splitDays, splitDayExercises, sessions, sessionSets };
}

/** Replaces everything in this database with the backup, atomically: all of it lands or none of it does. */
export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction("rw", [db.exercises, db.splits, db.splitDays, db.splitDayExercises, db.sessions, db.sessionSets], async () => {
    await Promise.all([db.exercises.clear(), db.splits.clear(), db.splitDays.clear(), db.splitDayExercises.clear(), db.sessions.clear(), db.sessionSets.clear()]);
    await db.exercises.bulkPut(b.exercises);
    await db.splits.bulkPut(b.splits);
    await db.splitDays.bulkPut(b.splitDays);
    await db.splitDayExercises.bulkPut(b.splitDayExercises);
    await db.sessions.bulkPut(b.sessions);
    await db.sessionSets.bulkPut(b.sessionSets);
  });
}
