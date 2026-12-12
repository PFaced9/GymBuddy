import { db, DEMO_USER_ID } from "./dexie";
import { LIMITS, type Session, type SessionSet } from "@/lib/types";

const nowIso = (): string => new Date().toISOString();

/** Starts a session from a split day (or empty). Returns the new session id. */
export async function startSession(splitDayId: string | null): Promise<string> {
  const id = crypto.randomUUID();
  let plan: string[] = [];
  if (splitDayId) {
    const rows = await db.splitDayExercises.where("splitDayId").equals(splitDayId).sortBy("position");
    plan = rows.map((r) => r.exerciseId);
  }
  const ts = nowIso();
  const session: Session = {
    id, ownerId: DEMO_USER_ID, splitDayId, startedAt: ts, endedAt: null,
    notes: "", updatedAt: ts, deletedAt: null, plan, skipped: [],
  };
  await db.sessions.put(session);
  return id;
}

export async function finishSession(id: string): Promise<void> {
  const ts = nowIso();
  await db.sessions.update(id, { endedAt: ts, updatedAt: ts });
}

/** Soft delete (tombstone), matching what the sync layer will push. Also tombstones the session's sets. */
export async function deleteSession(id: string): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", db.sessions, db.sessionSets, async () => {
    await db.sessions.update(id, { deletedAt: ts, updatedAt: ts });
    await db.sessionSets.where("sessionId").equals(id).modify({ deletedAt: ts, updatedAt: ts });
  });
}

export async function addExerciseToSession(sessionId: string, exerciseId: string): Promise<void> {
  const s = await db.sessions.get(sessionId);
  if (!s || s.plan.includes(exerciseId)) return;
  await db.sessions.update(sessionId, { plan: [...s.plan, exerciseId], updatedAt: nowIso() });
}

export async function setExerciseSkipped(sessionId: string, exerciseId: string, skipped: boolean): Promise<void> {
  const s = await db.sessions.get(sessionId);
  if (!s) return;
  const next = skipped
    ? Array.from(new Set([...s.skipped, exerciseId]))
    : s.skipped.filter((x) => x !== exerciseId);
  await db.sessions.update(sessionId, { skipped: next, updatedAt: nowIso() });
}

export interface SetInput {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
}

/** Writes a confirmed set. Throws on out-of-range values rather than storing garbage. */
export async function upsertSet(input: SetInput): Promise<void> {
  if (!(input.weight >= 0 && input.weight <= LIMITS.weightMax)) throw new RangeError("weight out of range");
  if (!(Number.isInteger(input.reps) && input.reps >= 1 && input.reps <= LIMITS.repsMax)) throw new RangeError("reps out of range");
  const row: SessionSet = { ...input, ownerId: DEMO_USER_ID, updatedAt: nowIso(), deletedAt: null };
  await db.sessionSets.put(row);
}

export async function removeSet(id: string): Promise<void> {
  const ts = nowIso();
  await db.sessionSets.update(id, { deletedAt: ts, updatedAt: ts });
}

export async function setActiveSplit(splitId: string): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", db.splits, async () => {
    await db.splits.toCollection().modify((s) => {
      s.isActive = s.id === splitId;
      if (s.id === splitId) s.activatedAt = ts;
    });
  });
}
