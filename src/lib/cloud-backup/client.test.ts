import { describe, expect, it } from "vitest";
import type { Backup } from "@/lib/db/backup-schema";
import { clearStatus, downloadCloudBackup, generateBackupKey, isUsableKey, needsBackup, readKey, readStatus, recordFailure, recordSuccess, shouldAutoBackup, uploadBackup, writeKey } from "./client";

const session = (updatedAt: string) => ({
  id: "s1", ownerId: "me", splitDayId: null, startedAt: updatedAt, endedAt: updatedAt, notes: "", updatedAt, deletedAt: null, plan: [], skipped: [],
});
const backup = (workouts = 1): Backup => ({
  app: "gym-buddy", version: 1, exportedAt: "2026-12-19T10:00:00.000Z", exercises: [], splits: [], splitDays: [], splitDayExercises: [],
  sessions: Array.from({ length: workouts }, () => session("2026-12-18T11:00:00.000Z")), sessionSets: [],
});
const reply = (status: number, body: unknown) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const KEY = "a".repeat(64);

describe("keys", () => {
  it("makes a 64-character hex key from 32 random bytes", () => {
    expect(generateBackupKey(Uint8Array.from({ length: 32 }, (_, i) => i))).toBe("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f");
  });
  it("accepts a pasted key with stray spaces, and refuses short ones", () => {
    expect(isUsableKey(`  ${KEY}\n`)).toBe(true);
    expect(isUsableKey("short")).toBe(false);
    expect(isUsableKey("")).toBe(false);
  });
  it("stores the trimmed key and reads it back; blocked storage reads as no key", () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    writeKey(store, `  ${KEY} `);
    expect(readKey(store)).toBe(KEY);
    expect(readKey({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} })).toBeNull();
  });
});

describe("shouldAutoBackup and needsBackup", () => {
  const base = { configured: true, demo: false, native: false, workouts: 3 };
  it("never backs up demo data, in the Android app, without a key, or with nothing to back up", () => {
    expect(shouldAutoBackup({ ...base, demo: true })).toBe(false);
    expect(shouldAutoBackup({ ...base, native: true })).toBe(false);
    expect(shouldAutoBackup({ ...base, configured: false })).toBe(false);
    expect(shouldAutoBackup({ ...base, workouts: 0 })).toBe(false);
    expect(shouldAutoBackup(base)).toBe(true);
  });
  it("needs a backup when there never was one, or when a session changed after the last one", () => {
    expect(needsBackup("2026-12-18T11:00:00.000Z", null)).toBe(true);
    expect(needsBackup("2026-12-18T11:00:00.000Z", "2026-12-18T10:00:00.000Z")).toBe(true);
    expect(needsBackup("2026-12-18T11:00:00.000Z", "2026-12-18T11:00:00.000Z")).toBe(false);
    expect(needsBackup("2026-12-18T11:00:00.000Z", "2026-12-19T09:00:00.000Z")).toBe(false);
    expect(needsBackup(null, null)).toBe(false);
  });
});

describe("uploadBackup", () => {
  it("sends the key in a header and the backup as compact JSON, and reports the result", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const r = await uploadBackup({
      key: KEY, backup: backup(2),
      fetchFn: async (url, init) => { seen = { url: String(url), init: init as RequestInit }; return new Response(JSON.stringify({ ok: true, savedAt: "2026-12-19T12:00:00.000Z", workouts: 2, bytes: 10 }), { status: 200 }); },
    });
    expect(r).toEqual({ ok: true, savedAt: "2026-12-19T12:00:00.000Z", workouts: 2 });
    expect(seen!.url).toBe("/api/backup");
    expect(seen!.init.method).toBe("POST");
    expect((seen!.init.headers as Record<string, string>)["x-backup-key"]).toBe(KEY);
    expect(seen!.init.body).toBe(JSON.stringify(backup(2)));
  });

  it("refuses to upload when there are no workouts, without calling the server", async () => {
    let called = false;
    const r = await uploadBackup({ key: KEY, backup: backup(0), fetchFn: async () => { called = true; return new Response("{}"); } });
    expect(called).toBe(false);
    expect(r).toMatchObject({ ok: false, code: "empty" });
  });

  it.each([
    [401, { ok: false, error: "unauthorized" }, "unauthorized", /key/i],
    [503, { ok: false, error: "not_configured" }, "not_configured", /set up|BACKUP_KEY/i],
    [503, { ok: false, error: "weak_key" }, "weak_key", /16/],
    [413, { ok: false, error: "too_large" }, "too_large", /too large/i],
    [502, { ok: false, error: "store_failed" }, "store_failed", /storage/i],
  ])("explains a %s answer in plain words", async (status, body, code, words) => {
    const r = await uploadBackup({ key: KEY, backup: backup(), fetchFn: reply(status, body) });
    expect(r).toMatchObject({ ok: false, code });
    expect((r as { message: string }).message).toMatch(words);
  });

  it("copes with the platform's own non-JSON 413 and with an unparseable answer", async () => {
    expect(await uploadBackup({ key: KEY, backup: backup(), fetchFn: reply(413, "Request Entity Too Large") })).toMatchObject({ ok: false, code: "too_large" });
    expect(await uploadBackup({ key: KEY, backup: backup(), fetchFn: reply(500, "<html>oops</html>") })).toMatchObject({ ok: false, code: "unknown" });
  });

  it("sends the force header only when asked to replace the cloud copy", async () => {
    const seen: Record<string, string>[] = [];
    const fetchFn = async (_u: string, init?: RequestInit) => { seen.push(init!.headers as Record<string, string>); return new Response(JSON.stringify({ ok: true, savedAt: "x", workouts: 1, bytes: 1 })); };
    await uploadBackup({ key: KEY, backup: backup(), fetchFn });
    await uploadBackup({ key: KEY, backup: backup(), fetchFn, force: true });
    expect(seen[0]["x-backup-force"]).toBeUndefined();
    expect(seen[1]["x-backup-force"]).toBe("1");
  });

  it("explains that a smaller phone did not replace the cloud copy", async () => {
    const r = await uploadBackup({ key: KEY, backup: backup(), fetchFn: reply(409, { ok: false, error: "would_shrink" }) });
    expect(r).toMatchObject({ ok: false, code: "would_shrink" });
    expect((r as { message: string }).message).toMatch(/more history|restore/i);
  });

  it("gives up on a request that hangs instead of waiting forever", async () => {
    const hang = (_u: string, init?: RequestInit) => new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))));
    const r = await uploadBackup({ key: KEY, backup: backup(), fetchFn: hang, timeoutMs: 20 });
    expect(r).toMatchObject({ ok: false, code: "offline" });
  });

  it("reports being offline when the request cannot be made", async () => {
    const r = await uploadBackup({ key: KEY, backup: backup(), fetchFn: async () => { throw new TypeError("Failed to fetch"); } });
    expect(r).toMatchObject({ ok: false, code: "offline" });
    expect((r as { message: string }).message).toMatch(/offline|connection/i);
  });
});

describe("downloadCloudBackup", () => {
  it("returns a validated backup", async () => {
    const r = await downloadCloudBackup({ key: KEY, fetchFn: reply(200, backup(3)) });
    expect(r.ok).toBe(true);
    expect(r.ok && r.backup.sessions).toHaveLength(3);
  });
  it("says when nothing has been backed up yet", async () => {
    expect(await downloadCloudBackup({ key: KEY, fetchFn: reply(404, { ok: false, error: "not_found" }) })).toMatchObject({ ok: false, code: "not_found" });
  });
  it("refuses a 200 that is not a valid GymBuddy backup instead of restoring it", async () => {
    expect(await downloadCloudBackup({ key: KEY, fetchFn: reply(200, { hello: "world" }) })).toMatchObject({ ok: false, code: "bad_backup" });
  });
  it("explains a wrong key", async () => {
    expect(await downloadCloudBackup({ key: KEY, fetchFn: reply(401, { ok: false, error: "unauthorized" }) })).toMatchObject({ ok: false, code: "unauthorized" });
  });
});

describe("status", () => {
  const memory = () => {
    const mem = new Map<string, string>();
    return { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  };
  it("starts empty, remembers the last success and the last failure separately", () => {
    const s = memory();
    expect(readStatus(s)).toEqual({ lastOk: null, lastError: null, lastCode: null });
    recordSuccess(s, "2026-12-19T12:00:00.000Z");
    expect(readStatus(s)).toEqual({ lastOk: "2026-12-19T12:00:00.000Z", lastError: null, lastCode: null });
    recordFailure(s, "You're offline.", "offline");
    expect(readStatus(s)).toEqual({ lastOk: "2026-12-19T12:00:00.000Z", lastError: "You're offline.", lastCode: "offline" });
    recordSuccess(s, "2026-12-20T12:00:00.000Z");
    expect(readStatus(s).lastError).toBeNull();
  });
  it("clears the status when the key changes, so an old 'last backup' can't describe a different cloud copy", () => {
    const s = memory();
    recordSuccess(s, "2026-12-19T12:00:00.000Z");
    recordFailure(s, "x", "offline");
    clearStatus(s);
    expect(readStatus(s)).toEqual({ lastOk: null, lastError: null, lastCode: null });
  });
  it("treats corrupt stored status as empty", () => {
    const s = memory();
    s.setItem("gb-cloud-status", "{not json");
    expect(readStatus(s)).toEqual({ lastOk: null, lastError: null, lastCode: null });
  });
});
