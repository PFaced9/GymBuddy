"use client";
import { useMemo, useSyncExternalStore } from "react";
import { exportBackup } from "@/lib/db/backup";
import { DB_NAMES, db } from "@/lib/db/dexie";
import type { KeyValueStore } from "@/lib/storage-health";
import { clearStatus, needsBackup, readKey, readStatus, recordFailure, recordSuccess, shouldAutoBackup, uploadBackup, writeKey, type CloudFailure, type CloudStatus } from "./client";
import { serialRunner } from "./serial";

const NATIVE = process.env.NEXT_PUBLIC_NATIVE === "1"; // the Android app has no web server to call

// localStorage can throw on access (private mode); the helpers in client.ts catch inside getItem/setItem.
const ls: KeyValueStore = { getItem: (k) => window.localStorage.getItem(k), setItem: (k, v) => window.localStorage.setItem(k, v) };

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

export const isNative = NATIVE;
/**
 * True only when this page really has the person's own database open. The database is fixed when the page loads,
 * while the demo/real flag in localStorage can be flipped by another tab, so the flag alone can't be trusted here.
 */
export const isRealDatabase = (): boolean => db.name === DB_NAMES.real;
export function saveKey(key: string): void { writeKey(ls, key); clearStatus(ls); notify(); }
export function forgetKey(): void { writeKey(ls, ""); clearStatus(ls); notify(); }
export function readStoredKey(): string | null { return readKey(ls); }

export type BackupOutcome = { ok: true } | CloudFailure | null;

const upload = serialRunner(async (force: boolean): Promise<BackupOutcome> => {
  try {
    const key = readKey(ls);
    if (!key || NATIVE || !isRealDatabase()) return null;
    const r = await uploadBackup({ key, backup: await exportBackup(), force });
    if (r.ok) recordSuccess(ls, new Date().toISOString()); // this phone's clock, so it compares with session times
    else recordFailure(ls, r.message, r.code);
    return r.ok ? { ok: true as const } : r;
  } catch {
    const message = "Couldn't read this phone's data to back it up.";
    recordFailure(ls, message, "unknown");
    return { ok: false as const, code: "unknown" as const, message };
  } finally { notify(); }
});

/**
 * Uploads a fresh backup now. Resolves null when there is nothing to do (no key, demo data, Android app); never throws.
 * One upload at a time: a call during an upload queues one more that re-reads the data, so a workout finished mid-upload isn't missed.
 * `force` replaces a fuller cloud copy and is only ever set by an explicit tap, never by the automatic backup.
 */
export const backupNow = (force = false): Promise<BackupOutcome> => upload(force);

/**
 * The automatic backup: after a workout is finished, and when the app opens with changes the cloud copy doesn't have
 * (e.g. the upload after the last workout failed offline). Never throws and never blocks the person using the app.
 */
export async function autoBackup(trigger: "finish" | "open"): Promise<void> {
  try {
    const key = readKey(ls);
    if (!key || NATIVE || !isRealDatabase()) return;
    const sessions = (await db.sessions.toArray()).filter((s) => !s.deletedAt);
    const finished = sessions.filter((s) => s.endedAt);
    if (!shouldAutoBackup({ configured: true, demo: false, native: false, workouts: finished.length })) return;
    const latest = sessions.reduce<string | null>((m, s) => (!m || s.updatedAt > m ? s.updatedAt : m), null);
    if (trigger === "open" && !needsBackup(latest, readStatus(ls).lastOk)) return;
    await backupNow();
  } catch { /* a failed background backup must never surface as an error in the workout flow */ }
}

/** The key and last-backup status, live. `key` is null until one is created or pasted. */
export function useCloudBackup(): { key: string | null; status: CloudStatus } {
  // The snapshot is one string, so it stays referentially stable between renders; the object is derived from it.
  const raw = useSyncExternalStore(subscribe, () => JSON.stringify([readKey(ls), readStatus(ls)]), () => "[null,{\"lastOk\":null,\"lastError\":null}]");
  return useMemo(() => {
    const [key, status] = JSON.parse(raw) as [string | null, CloudStatus];
    return { key, status };
  }, [raw]);
}
