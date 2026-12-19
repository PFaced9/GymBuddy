import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addDay, addDayExercise, createSplit, finishSession, startSession, upsertSet } from "./actions";
import { exportBackup, parseBackup, restoreBackup } from "./backup";
import { db, ensureSeeded } from "./dexie";

beforeEach(async () => { await db.delete(); await db.open(); await ensureSeeded(); });

describe("backup", () => {
  it("round-trips a real training log, including notes and rest", async () => {
    const s = await createSplit("Mine");
    const d = await addDay(s, "Push");
    const bench = (await db.exercises.toArray())[0].id;
    await addDayExercise(d, bench, 3, 8);
    const sid = await startSession(d);
    await upsertSet({ id: "a", sessionId: sid, exerciseId: bench, setNumber: 1, weight: 60, reps: 8, note: "easy", restSec: 90, completedAt: new Date().toISOString() });
    await finishSession(sid);

    const file = JSON.stringify(await exportBackup());
    await db.delete(); await db.open(); await ensureSeeded();
    expect(await db.sessions.count()).toBe(0);

    await restoreBackup(parseBackup(file));
    expect(await db.sessions.count()).toBe(1);
    expect(await db.sessionSets.get("a")).toMatchObject({ weight: 60, note: "easy", restSec: 90 });
    expect((await db.splits.toArray())[0].name).toBe("Mine");
  });

  it("accepts a pre-v2 file with sets that have no note/rest fields", async () => {
    const b = await exportBackup();
    const legacy = { ...b, sessionSets: [{ id: "x", sessionId: "s", exerciseId: "e", setNumber: 1, weight: 40, reps: 5, ownerId: "u", updatedAt: "t", deletedAt: null }] };
    expect(parseBackup(JSON.stringify(legacy)).sessionSets[0]).toMatchObject({ note: "", restSec: null, completedAt: null });
  });

  it("rejects garbage and leaves existing data untouched", async () => {
    const sid = await startSession(null);
    expect(() => parseBackup("not json")).toThrow(/valid JSON/);
    expect(() => parseBackup(JSON.stringify({ app: "other" }))).toThrow(/isn't a GymBuddy backup/);
    expect(await db.sessions.get(sid)).toBeTruthy();
  });
});
