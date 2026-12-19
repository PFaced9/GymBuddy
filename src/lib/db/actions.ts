import { db, DEMO_USER_ID } from "./dexie";
import { newId } from "@/lib/id";
import { REST_CAP_SEC } from "@/lib/domain/rest";
import { exerciseId as seedExerciseId } from "@/lib/seed/exercises";
import { STARTER_SPLITS } from "@/lib/seed/splits";
import { LIMITS, type Exercise, type MuscleGroup, type Session, type SessionSet, type Split, type SplitDay, type SplitDayExercise } from "@/lib/types";

const nowIso = (): string => new Date().toISOString();

/** Starts a session from a split day (or empty). Returns the new session id. */
export async function startSession(splitDayId: string | null): Promise<string> {
  const id = newId();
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
  note?: string;
  restSec?: number | null;
  completedAt?: string | null;
}

/** Writes a confirmed set. Throws on out-of-range values rather than storing garbage. */
export async function upsertSet(input: SetInput): Promise<void> {
  if (!(input.weight >= 0 && input.weight <= LIMITS.weightMax)) throw new RangeError("weight out of range");
  if (!(Number.isInteger(input.reps) && input.reps >= 1 && input.reps <= LIMITS.repsMax)) throw new RangeError("reps out of range");
  const note = (input.note ?? "").trim();
  if (note.length > LIMITS.noteMax) throw new RangeError("note too long");
  const restSec = input.restSec ?? null;
  if (restSec !== null && !(Number.isInteger(restSec) && restSec >= 0 && restSec <= REST_CAP_SEC)) throw new RangeError("rest out of range");
  const row: SessionSet = {
    id: input.id, sessionId: input.sessionId, exerciseId: input.exerciseId, setNumber: input.setNumber,
    weight: input.weight, reps: input.reps, note, restSec, completedAt: input.completedAt ?? null,
    ownerId: DEMO_USER_ID, updatedAt: nowIso(), deletedAt: null,
  };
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

/** Updates only the note on an already-logged set (so editing a note never disturbs weight/reps/rest). */
export async function setSetNote(id: string, note: string): Promise<void> {
  const clean = note.trim();
  if (clean.length > LIMITS.noteMax) throw new RangeError("note too long");
  await db.sessionSets.update(id, { note: clean, updatedAt: nowIso() });
}

// ---------- Exercise library ----------

/** Adds a custom exercise (or returns the existing one with the same name, case-insensitive). */
export async function createExercise(name: string, muscleGroup: MuscleGroup): Promise<string> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 1 || clean.length > LIMITS.nameMax) throw new RangeError("exercise name must be 1-60 characters");
  const existing = (await db.exercises.toArray()).find((e) => e.name.toLowerCase() === clean.toLowerCase());
  if (existing) return existing.id;
  const row: Exercise = { id: newId(), ownerId: DEMO_USER_ID, name: clean, muscleGroup };
  await db.exercises.put(row);
  return row.id;
}

// ---------- Split builder ----------

const cleanName = (name: string, label: string): string => {
  const n = name.trim().replace(/\s+/g, " ");
  if (n.length < 1 || n.length > LIMITS.nameMax) throw new RangeError(`${label} must be 1-60 characters`);
  return n;
};
const clampInt = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n)));

/** Creates an empty split. The first split you make becomes your active one. */
export async function createSplit(name: string, targetDaysPerWeek = 3): Promise<string> {
  const split: Split = {
    id: newId(), ownerId: DEMO_USER_ID, name: cleanName(name, "split name"),
    isActive: false, targetDaysPerWeek: clampInt(targetDaysPerWeek, 1, 7), activatedAt: null,
  };
  await db.transaction("rw", db.splits, async () => {
    const hasActive = (await db.splits.toArray()).some((s) => s.isActive);
    if (!hasActive) { split.isActive = true; split.activatedAt = nowIso(); }
    await db.splits.put(split);
  });
  return split.id;
}

/** Copies a starter template (days + exercises + targets) into the user's own editable split. */
export async function createSplitFromTemplate(key: string): Promise<string> {
  const tpl = STARTER_SPLITS.find((t) => t.key === key);
  if (!tpl) throw new RangeError("unknown template");
  const splitId = await createSplit(tpl.name, tpl.targetDaysPerWeek);
  await db.transaction("rw", db.splitDays, db.splitDayExercises, db.exercises, async () => {
    for (const [di, day] of tpl.days.entries()) {
      const dayId = newId();
      await db.splitDays.put({ id: dayId, splitId, name: day.name, position: di });
      for (const [ei, ex] of day.exercises.entries()) {
        const id = seedExerciseId(ex.name);
        if (!(await db.exercises.get(id))) continue; // library not seeded for this name: skip rather than orphan
        await db.splitDayExercises.put({ id: newId(), splitDayId: dayId, exerciseId: id, position: ei, targetSets: ex.sets, targetReps: ex.reps });
      }
    }
  });
  return splitId;
}

export async function updateSplit(id: string, patch: { name?: string; targetDaysPerWeek?: number }): Promise<void> {
  const next: Partial<Split> = {};
  if (patch.name !== undefined) next.name = cleanName(patch.name, "split name");
  if (patch.targetDaysPerWeek !== undefined) next.targetDaysPerWeek = clampInt(patch.targetDaysPerWeek, 1, 7);
  await db.splits.update(id, next);
}

/** Removes the split and its days. Workouts you already logged stay in your history. */
export async function deleteSplit(id: string): Promise<void> {
  await db.transaction("rw", db.splits, db.splitDays, db.splitDayExercises, async () => {
    const days = await db.splitDays.where("splitId").equals(id).toArray();
    const dayIds = days.map((d) => d.id);
    await db.splitDayExercises.where("splitDayId").anyOf(dayIds).delete();
    await db.splitDays.bulkDelete(dayIds);
    await db.splits.delete(id);
  });
}

export async function addDay(splitId: string, name: string): Promise<string> {
  const position = await db.splitDays.where("splitId").equals(splitId).count();
  const day: SplitDay = { id: newId(), splitId, name: cleanName(name, "day name"), position };
  await db.splitDays.put(day);
  return day.id;
}

export async function renameDay(id: string, name: string): Promise<void> {
  await db.splitDays.update(id, { name: cleanName(name, "day name") });
}

export async function removeDay(id: string): Promise<void> {
  await db.transaction("rw", db.splitDays, db.splitDayExercises, async () => {
    const day = await db.splitDays.get(id);
    if (!day) return;
    await db.splitDayExercises.where("splitDayId").equals(id).delete();
    await db.splitDays.delete(id);
    const rest = (await db.splitDays.where("splitId").equals(day.splitId).sortBy("position"));
    await Promise.all(rest.map((d, i) => db.splitDays.update(d.id, { position: i })));
  });
}

export async function moveDay(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction("rw", db.splitDays, async () => {
    const day = await db.splitDays.get(id);
    if (!day) return;
    const list = await db.splitDays.where("splitId").equals(day.splitId).sortBy("position");
    const i = list.findIndex((d) => d.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((d, k) => db.splitDays.update(d.id, { position: k })));
  });
}

export async function addDayExercise(splitDayId: string, exerciseId: string, targetSets = 3, targetReps = 10): Promise<void> {
  await db.transaction("rw", db.splitDayExercises, async () => {
    const list = await db.splitDayExercises.where("splitDayId").equals(splitDayId).toArray();
    if (list.some((x) => x.exerciseId === exerciseId)) return;
    const row: SplitDayExercise = {
      id: newId(), splitDayId, exerciseId, position: list.length,
      targetSets: clampInt(targetSets, 1, LIMITS.setsMax), targetReps: clampInt(targetReps, 1, LIMITS.repsMax),
    };
    await db.splitDayExercises.put(row);
  });
}

export async function removeDayExercise(id: string): Promise<void> {
  await db.transaction("rw", db.splitDayExercises, async () => {
    const row = await db.splitDayExercises.get(id);
    if (!row) return;
    await db.splitDayExercises.delete(id);
    const rest = await db.splitDayExercises.where("splitDayId").equals(row.splitDayId).sortBy("position");
    await Promise.all(rest.map((x, i) => db.splitDayExercises.update(x.id, { position: i })));
  });
}

export async function moveDayExercise(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction("rw", db.splitDayExercises, async () => {
    const row = await db.splitDayExercises.get(id);
    if (!row) return;
    const list = await db.splitDayExercises.where("splitDayId").equals(row.splitDayId).sortBy("position");
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((x, k) => db.splitDayExercises.update(x.id, { position: k })));
  });
}

export async function setDayExerciseTargets(id: string, targetSets: number, targetReps: number): Promise<void> {
  await db.splitDayExercises.update(id, {
    targetSets: clampInt(targetSets, 1, LIMITS.setsMax), targetReps: clampInt(targetReps, 1, LIMITS.repsMax),
  });
}
