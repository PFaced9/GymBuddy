import Dexie, { type Table } from "dexie";
import type {
  Exercise, Session, SessionSet, Split, SplitDay, SplitDayExercise,
} from "@/lib/types";
import { deterministicUuid } from "@/lib/seed/ids";
import { SEED_EXERCISES } from "@/lib/seed/exercises";
import { generateDemoData } from "@/lib/seed/generate";

/** Every row is owned by the single on-device user until accounts + sync arrive. */
export const DEMO_USER_ID = deterministicUuid("demo-user:you");
const DEMO_SEED_VERSION = "demo-v1";
const LIBRARY_VERSION = "library-v1";

export type DataMode = "real" | "demo";
const MODE_KEY = "gb-mode";

/** Real data and demo data live in separate databases so trying the demo can never touch your training log. */
export function readMode(): DataMode {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "real";
  } catch {
    return "real";
  }
}
export function switchMode(mode: DataMode): void {
  window.localStorage.setItem(MODE_KEY, mode);
  // A full page load on purpose: `db` is bound to one database for the lifetime of the page.
  window.location.reload();
}
export const DB_NAMES = { real: "gym-buddy", demo: "gym-buddy-demo" } as const;

interface MetaRow { key: string; value: unknown }

/** Local source of truth for the user's data. The sync layer plugs in behind this later. */
export class GymDB extends Dexie {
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
    // v2: per-set note, rest taken and completion time. Rows logged before this keep working with empty values.
    this.version(2).stores({}).upgrade((tx) =>
      tx.table("sessionSets").toCollection().modify((s: Partial<SessionSet>) => {
        s.note ??= "";
        s.restSec ??= null;
        s.completedAt ??= null;
      }),
    );
  }
}

export const db = new GymDB(DB_NAMES[readMode()]);

/** Opens the database with what it needs: the exercise library always, 12 weeks of fake history only in demo mode. */
export async function ensureSeeded(now: Date = new Date()): Promise<void> {
  if (readMode() === "demo") {
    const flag = await db.meta.get("seed");
    if (flag?.value === DEMO_SEED_VERSION) return;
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
        await db.meta.put({ key: "seed", value: DEMO_SEED_VERSION });
      },
    );
    return;
  }
  const flag = await db.meta.get("library");
  if (flag?.value === LIBRARY_VERSION) return;
  await db.transaction("rw", [db.exercises, db.meta], async () => {
    await db.exercises.bulkPut([...SEED_EXERCISES]);
    await db.meta.put({ key: "library", value: LIBRARY_VERSION });
  });
}

/** Asks the browser not to evict this database under storage pressure. Best effort; harmless if refused. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch { /* unsupported */ }
  return false;
}

/** Explicit, user-triggered: wipes this mode's database and starts it fresh (demo: re-seeded; real: empty). */
export async function resetLocalData(): Promise<void> {
  await db.delete();
  await db.open();
  await ensureSeeded();
}
