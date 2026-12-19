import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addDay, addDayExercise, createExercise, createSplit, createSplitFromTemplate, deleteSplit, moveDay,
  moveDayExercise, removeDay, removeDayExercise, setSetNote, startSession, upsertSet,
} from "./actions";
import { db, ensureSeeded } from "./dexie";

beforeEach(async () => {
  await db.delete();
  await db.open();
  await ensureSeeded();
});

const exId = async (name: string) => (await db.exercises.toArray()).find((e) => e.name === name)!.id;

describe("fresh install", () => {
  it("has the exercise library but no splits, sessions or sets", async () => {
    expect(await db.exercises.count()).toBeGreaterThan(30);
    expect(await db.splits.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.sessionSets.count()).toBe(0);
  });
});

describe("split builder", () => {
  it("makes the first split active and later ones not", async () => {
    const a = await createSplit("Upper/Lower", 4);
    const b = await createSplit("PPL", 3);
    expect((await db.splits.get(a))?.isActive).toBe(true);
    expect((await db.splits.get(b))?.isActive).toBe(false);
  });

  it("rejects empty and over-long names", async () => {
    await expect(createSplit("   ")).rejects.toThrow(RangeError);
    await expect(createSplit("x".repeat(61))).rejects.toThrow(RangeError);
  });

  it("adds days and exercises in order, ignores a duplicate exercise on a day", async () => {
    const s = await createSplit("Mine");
    const d = await addDay(s, "Push");
    const bench = await exId("Barbell Bench Press");
    await addDayExercise(d, bench, 4, 8);
    await addDayExercise(d, bench, 9, 9);
    await addDayExercise(d, await exId("Overhead Press"));
    const rows = await db.splitDayExercises.where("splitDayId").equals(d).sortBy("position");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ exerciseId: bench, targetSets: 4, targetReps: 8, position: 0 });
    expect(rows[1].position).toBe(1);
  });

  it("reorders and repacks positions on move/remove", async () => {
    const s = await createSplit("Mine");
    const a = await addDay(s, "A"); const b = await addDay(s, "B"); const c = await addDay(s, "C");
    await moveDay(c, -1);
    expect((await db.splitDays.where("splitId").equals(s).sortBy("position")).map((d) => d.name)).toEqual(["A", "C", "B"]);
    await moveDay(a, -1); // already first: no-op
    await removeDay(a);
    const left = await db.splitDays.where("splitId").equals(s).sortBy("position");
    expect(left.map((d) => [d.name, d.position])).toEqual([["C", 0], ["B", 1]]);
    expect(b).toBeTruthy();

    const e1 = await exId("Barbell Row"); const e2 = await exId("Lat Pulldown");
    await addDayExercise(c, e1); await addDayExercise(c, e2);
    const rows = await db.splitDayExercises.where("splitDayId").equals(c).sortBy("position");
    await moveDayExercise(rows[1].id, -1);
    await removeDayExercise(rows[0].id);
    const after = await db.splitDayExercises.where("splitDayId").equals(c).sortBy("position");
    expect(after.map((x) => [x.exerciseId, x.position])).toEqual([[e2, 0]]);
  });

  it("clones a starter template into an editable split", async () => {
    const id = await createSplitFromTemplate("ppl");
    const days = await db.splitDays.where("splitId").equals(id).sortBy("position");
    expect(days.map((d) => d.name)).toEqual(["Push", "Pull", "Legs"]);
    expect(await db.splitDayExercises.where("splitDayId").equals(days[0].id).count()).toBeGreaterThan(3);
  });

  it("deleting a split keeps logged workouts", async () => {
    const s = await createSplit("Mine");
    const d = await addDay(s, "Push");
    await addDayExercise(d, await exId("Barbell Bench Press"));
    const sessionId = await startSession(d);
    await deleteSplit(s);
    expect(await db.splits.count()).toBe(0);
    expect(await db.splitDays.count()).toBe(0);
    expect(await db.splitDayExercises.count()).toBe(0);
    expect((await db.sessions.get(sessionId))?.deletedAt).toBeNull();
  });
});

describe("custom exercises", () => {
  it("adds one, and returns the existing id for a case-insensitive duplicate", async () => {
    const id = await createExercise("  Landmine   Press ", "shoulders");
    expect((await db.exercises.get(id))?.name).toBe("Landmine Press");
    expect(await createExercise("landmine press", "chest")).toBe(id);
    expect(await createExercise("barbell bench press", "chest")).toBe(await exId("Barbell Bench Press"));
  });
});

describe("set note and rest", () => {
  const base = { id: "s1", sessionId: "x", exerciseId: "e", setNumber: 1, weight: 60, reps: 8 };

  it("stores note, rest and completion time", async () => {
    await upsertSet({ ...base, note: "  felt easy ", restSec: 95, completedAt: "2026-01-01T10:00:00.000Z" });
    expect(await db.sessionSets.get("s1")).toMatchObject({ note: "felt easy", restSec: 95, completedAt: "2026-01-01T10:00:00.000Z" });
  });

  it("defaults to no note and unknown rest", async () => {
    await upsertSet(base);
    expect(await db.sessionSets.get("s1")).toMatchObject({ note: "", restSec: null, completedAt: null });
  });

  it("rejects an out-of-range rest or an over-long note instead of storing it", async () => {
    await expect(upsertSet({ ...base, restSec: -1 })).rejects.toThrow(RangeError);
    await expect(upsertSet({ ...base, restSec: 5000 })).rejects.toThrow(RangeError);
    await expect(upsertSet({ ...base, note: "x".repeat(501) })).rejects.toThrow(RangeError);
    expect(await db.sessionSets.count()).toBe(0);
  });

  it("editing a note leaves weight, reps and rest alone", async () => {
    await upsertSet({ ...base, restSec: 80 });
    await setSetNote("s1", "left shoulder pinch");
    expect(await db.sessionSets.get("s1")).toMatchObject({ weight: 60, reps: 8, restSec: 80, note: "left shoulder pinch" });
  });
});

describe("v1 -> v2 migration", () => {
  it("backfills note/rest/completedAt on sets written by the old schema", async () => {
    const { default: Dexie } = await import("dexie");
    await Dexie.delete("migrate-test");
    const old = new Dexie("migrate-test");
    old.version(1).stores({ sessionSets: "id, sessionId, exerciseId, [exerciseId+sessionId], updatedAt" });
    await old.open();
    await old.table("sessionSets").put({ id: "old", sessionId: "s", exerciseId: "e", setNumber: 1, weight: 50, reps: 5, ownerId: "u", updatedAt: "t", deletedAt: null });
    old.close();

    const { GymDB } = await import("./dexie");
    const upgraded = new GymDB("migrate-test");
    await upgraded.open();
    expect(await upgraded.sessionSets.get("old")).toMatchObject({ weight: 50, reps: 5, note: "", restSec: null, completedAt: null });
    upgraded.close();
  });
});

// Regression: on a phone opened via http://<lan-ip> (insecure context) crypto.randomUUID is undefined,
// which made every "create" button throw silently.
describe("insecure context (no crypto.randomUUID)", () => {
  beforeEach(() => vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) }));
  afterEach(() => vi.unstubAllGlobals());

  it("starting a workout works", async () => {
    const id = await startSession(null);
    expect(await db.sessions.get(id)).toBeTruthy();
  });
  it("building a split with days, exercises and a custom exercise works", async () => {
    const s = await createSplit("Phone split");
    const d = await addDay(s, "Push");
    await addDayExercise(d, await exId("Barbell Bench Press"));
    const custom = await createExercise("Landmine Press", "shoulders");
    await addDayExercise(d, custom);
    expect(await db.splitDayExercises.where("splitDayId").equals(d).count()).toBe(2);
  });
  it("cloning a template works", async () => {
    const id = await createSplitFromTemplate("ppl");
    expect(await db.splitDays.where("splitId").equals(id).count()).toBe(3);
  });
});
