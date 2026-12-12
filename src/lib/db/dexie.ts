import Dexie, { type Table } from "dexie";
import type {
  Exercise, Session, SessionSet, Split, SplitDay, SplitDayExercise,
} from "@/lib/types";
import { deterministicUuid } from "@/lib/seed/ids";
import { generateDemoData } from "@/lib/seed/generate";

export const DEMO_USER_ID = deterministicUuid("demo-user:you");
const SEED_VERSION = "demo-v1";

interface MetaRow { key: string; value: unknown }

/** Local mirror of the user's data. The Supabase sync layer plugs in behind this later. */
class GymDB extends Dexie {
  exercises!: Table<Exercise, string>;
  splits!: Table<Split, string>;
  splitDays!: Table<SplitDay, string>;
  splitDayExercises!: Table<SplitDayExercise, string>;
  sessions!: Table<Session, string>;
  sessionSets!: Table<SessionSet, string>;
  meta!: Table<MetaRow, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      exercises: "id, muscleGroup, name",
      splits: "id, isActive",
      splitDays: "id, splitId, position",
      splitDayExercises: "id, splitDayId, exerciseId",
      sessions: "id, startedAt, splitDayId, updatedAt",
      sessionSets: "id, sessionId, exerciseId, [exerciseId+sessionId], updatedAt",
      meta: "key",
    });
  }
}

export const db = new GymDB("gym-buddy-demo");

/** Fills an empty database with the demo user's 12 weeks of history. Never overwrites existing data. */
export async function ensureSeeded(now: Date = new Date()): Promise<void> {
  const flag = await db.meta.get("seed");
  if (flag?.value === SEED_VERSION) return;
  const data = generateDemoData({ ownerId: DEMO_USER_ID, now });
  await db.transaction(
    "rw",
    [db.exercises, db.splits, db.splitDays, db.splitDayExercises, db.sessions, db.sessionSets, db.meta],
    async () => {
      await db.exercises.bulkPut(data.exercises);
      await db.splits.bulkPut(data.splits);
      await db.splitDays.bulkPut(data.splitDays);
      await db.splitDayExercises.bulkPut(data.splitDayExercises);
      await db.sessions.bulkPut(data.sessions);
      await db.sessionSets.bulkPut(data.sessionSets);
      await db.meta.put({ key: "seed", value: SEED_VERSION });
    },
  );
}

/** Explicit, user-triggered: wipes the local demo database and re-seeds it. */
export async function resetDemoData(): Promise<void> {
  await db.delete();
  await db.open();
  await ensureSeeded();
}
