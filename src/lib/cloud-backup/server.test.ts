import { describe, expect, it } from "vitest";
import type { Backup } from "@/lib/db/backup-schema";
import { handleBackup, MAX_BODY_BYTES, SNAPSHOTS_KEPT, type BlobStore } from "./server";

const KEY = "k".repeat(40);
const NOW = new Date("2026-12-19T12:00:00.000Z");

function memoryStore(failPut = false): BlobStore & { files: Map<string, string> } {
  const files = new Map<string, string>();
  return {
    files,
    async put(path, body) { if (failPut) throw new Error("store down"); files.set(path, body); },
    async get(path) { return files.get(path) ?? null; },
    async list(prefix) { return [...files.keys()].filter((p) => p.startsWith(prefix)); },
    async del(paths) { for (const p of paths) files.delete(p); },
  };
}

const session = (id: string, deleted = false) => ({
  id, ownerId: "me", splitDayId: null, startedAt: "2026-12-18T10:00:00.000Z", endedAt: "2026-12-18T11:00:00.000Z",
  notes: "", updatedAt: "2026-12-18T11:00:00.000Z", deletedAt: deleted ? "2026-12-18T12:00:00.000Z" : null, plan: [], skipped: [],
});
const backup = (sessions = [session("s1")]): Backup => ({
  app: "gym-buddy", version: 1, exportedAt: "2026-12-19T11:59:00.000Z",
  exercises: [], splits: [], splitDays: [], splitDayExercises: [], sessions, sessionSets: [],
});
const post = (body: string, key: string | null = KEY, contentLength: number | null = null) => ({ method: "POST", key, body, contentLength });

describe("handleBackup: guarding the endpoint", () => {
  it("refuses everything when no key is configured on the server", async () => {
    const r = await handleBackup(post(JSON.stringify(backup())), { backupKey: undefined, store: memoryStore(), now: NOW });
    expect(r.status).toBe(503);
    expect(JSON.parse(r.body)).toMatchObject({ ok: false, error: "not_configured" });
  });

  it("refuses a weak server key rather than accept it", async () => {
    const r = await handleBackup(post("{}", "short"), { backupKey: "short", store: memoryStore(), now: NOW });
    expect(r.status).toBe(503);
    expect(JSON.parse(r.body).error).toBe("weak_key");
  });

  it.each([null, "", "wrong", KEY + "x", KEY.slice(1)])("rejects the key %j", async (bad) => {
    const store = memoryStore();
    const r = await handleBackup(post(JSON.stringify(backup()), bad), { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(401);
    expect(JSON.parse(r.body).error).toBe("unauthorized");
    expect(store.files.size).toBe(0);
  });

  it("accepts the right key when the server's copy has stray whitespace from pasting it into a settings box", async () => {
    const r = await handleBackup(post(JSON.stringify(backup())), { backupKey: ` ${KEY}\n`, store: memoryStore(), now: NOW });
    expect(r.status).toBe(200);
  });

  it("still refuses a server key that is only whitespace", async () => {
    const r = await handleBackup(post("{}", "                "), { backupKey: "                ", store: memoryStore(), now: NOW });
    expect(r.status).toBe(503);
    expect(JSON.parse(r.body).error).toBe("not_configured");
  });

  it("rejects a key even when the body is garbage (auth comes first)", async () => {
    const r = await handleBackup(post("not json", "wrong"), { backupKey: KEY, store: memoryStore(), now: NOW });
    expect(r.status).toBe(401);
  });

  it("answers other methods with 405", async () => {
    const r = await handleBackup({ method: "DELETE", key: KEY, body: null, contentLength: null }, { backupKey: KEY, store: memoryStore(), now: NOW });
    expect(r.status).toBe(405);
  });
});

describe("handleBackup: saving", () => {
  it("stores the latest backup and a dated snapshot, and reports what it saved", async () => {
    const store = memoryStore();
    const text = JSON.stringify(backup());
    const r = await handleBackup(post(text), { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ ok: true, savedAt: NOW.toISOString(), workouts: 1 });
    expect(store.files.get("backups/latest.json")).toBe(text);
    expect(store.files.get("backups/snapshots/2026-12-19.json")).toBe(text);
  });

  it("a second backup the same day replaces that day's snapshot instead of adding one", async () => {
    const store = memoryStore();
    await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store, now: NOW });
    await handleBackup(post(JSON.stringify(backup([session("s1"), session("s2")]))), { backupKey: KEY, store, now: new Date("2026-12-19T20:00:00.000Z") });
    expect([...store.files.keys()].filter((p) => p.startsWith("backups/snapshots/"))).toHaveLength(1);
    expect(JSON.parse(store.files.get("backups/latest.json") as string).sessions).toHaveLength(2);
  });

  it("keeps only the newest snapshots, never touching latest", async () => {
    const store = memoryStore();
    for (let d = 1; d <= SNAPSHOTS_KEPT + 4; d++) {
      const day = new Date(Date.UTC(2026, 10, d, 12));
      await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store, now: day });
    }
    const snaps = [...store.files.keys()].filter((p) => p.startsWith("backups/snapshots/")).sort();
    expect(snaps).toHaveLength(SNAPSHOTS_KEPT);
    expect(snaps.at(-1)).toBe(`backups/snapshots/2026-11-${String(SNAPSHOTS_KEPT + 4).padStart(2, "0")}.json`);
    expect(store.files.has("backups/latest.json")).toBe(true);
  });

  it("rejects text that is not a GymBuddy backup, and stores nothing", async () => {
    for (const body of ["not json", "{}", JSON.stringify({ ...backup(), version: 2 })]) {
      const store = memoryStore();
      const r = await handleBackup(post(body), { backupKey: KEY, store, now: NOW });
      expect(r.status).toBe(400);
      expect(JSON.parse(r.body).error).toBe("bad_backup");
      expect(store.files.size).toBe(0);
    }
  });

  it("refuses a backup with no workouts so an empty phone can never overwrite a good copy", async () => {
    const store = memoryStore();
    await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store, now: NOW });
    const before = store.files.get("backups/latest.json");
    for (const empty of [backup([]), backup([session("gone", true)])]) {
      const r = await handleBackup(post(JSON.stringify(empty)), { backupKey: KEY, store, now: NOW });
      expect(r.status).toBe(422);
      expect(JSON.parse(r.body).error).toBe("empty");
    }
    expect(store.files.get("backups/latest.json")).toBe(before);
  });

  it("refuses an oversized body before reading it, by declared length and by actual length", async () => {
    const store = memoryStore();
    const declared = await handleBackup(post("{}", KEY, MAX_BODY_BYTES + 1), { backupKey: KEY, store, now: NOW });
    expect(declared.status).toBe(413);
    const actual = await handleBackup(post("x".repeat(MAX_BODY_BYTES + 1)), { backupKey: KEY, store, now: NOW });
    expect(actual.status).toBe(413);
    expect(store.files.size).toBe(0);
  });

  it("reports a storage failure as 502 without leaking the cause", async () => {
    const r = await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store: memoryStore(true), now: NOW });
    expect(r.status).toBe(502);
    expect(JSON.parse(r.body)).toEqual({ ok: false, error: "store_failed" });
  });
});

describe("handleBackup: never replacing a fuller cloud copy with a smaller one", () => {
  const two = backup([session("s1"), session("s2")]);
  const stored = async () => { const store = memoryStore(); await handleBackup(post(JSON.stringify(two)), { backupKey: KEY, store, now: NOW }); return store; };

  it("refuses a backup with fewer sessions than the cloud copy, and writes nothing", async () => {
    const store = await stored();
    const before = new Map(store.files);
    const r = await handleBackup(post(JSON.stringify(backup([session("only")]))), { backupKey: KEY, store, now: new Date("2026-12-20T12:00:00.000Z") });
    expect(r.status).toBe(409);
    expect(JSON.parse(r.body).error).toBe("would_shrink");
    expect(store.files).toEqual(before);
  });

  it("accepts the same number of sessions, or more", async () => {
    const store = await stored();
    expect((await handleBackup(post(JSON.stringify(two)), { backupKey: KEY, store, now: NOW })).status).toBe(200);
    expect((await handleBackup(post(JSON.stringify(backup([session("a"), session("b"), session("c")]))), { backupKey: KEY, store, now: NOW })).status).toBe(200);
  });

  it("counts deleted sessions too, so deleting a workout is never mistaken for losing history", async () => {
    const store = await stored();
    const r = await handleBackup(post(JSON.stringify(backup([session("s1"), session("s2", true)]))), { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(200);
  });

  it("lets an explicit force replace the cloud copy", async () => {
    const store = await stored();
    const r = await handleBackup({ ...post(JSON.stringify(backup([session("only")]))), force: true }, { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(200);
    expect(JSON.parse(store.files.get("backups/latest.json") as string).sessions).toHaveLength(1);
  });

  it("never lets an unreadable cloud copy block a new backup", async () => {
    const store = memoryStore();
    store.files.set("backups/latest.json", "{corrupt");
    expect((await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store, now: NOW })).status).toBe(200);
  });
});

describe("handleBackup: restoring", () => {
  it("returns the latest backup exactly as stored", async () => {
    const store = memoryStore();
    const text = JSON.stringify(backup());
    await handleBackup(post(text), { backupKey: KEY, store, now: NOW });
    const r = await handleBackup({ method: "GET", key: KEY, body: null, contentLength: null }, { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(200);
    expect(r.body).toBe(text);
  });

  it("says plainly when there is no backup yet", async () => {
    const r = await handleBackup({ method: "GET", key: KEY, body: null, contentLength: null }, { backupKey: KEY, store: memoryStore(), now: NOW });
    expect(r.status).toBe(404);
    expect(JSON.parse(r.body).error).toBe("not_found");
  });

  it("does not hand the backup to a wrong key", async () => {
    const store = memoryStore();
    await handleBackup(post(JSON.stringify(backup())), { backupKey: KEY, store, now: NOW });
    const r = await handleBackup({ method: "GET", key: "nope", body: null, contentLength: null }, { backupKey: KEY, store, now: NOW });
    expect(r.status).toBe(401);
    expect(r.body).not.toContain("gym-buddy");
  });
});
