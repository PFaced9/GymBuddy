"use client";
import { useMemo, useSyncExternalStore } from "react";
import { exportBackup } from "@/lib/db/backup";
import { db, readMode } from "@/lib/db/dexie";
import type { KeyValueStore } from "@/lib/storage-health";
import { needsBackup, readKey, readStatus, recordFailure, recordSuccess, shouldAutoBackup, uploadBackup, writeKey, type CloudFailure, type CloudStatus } from "./client";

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
export function saveKey(key: string): void { writeKey(ls, key); notify(); }
export function forgetKey(): void { writeKey(ls, ""); notify(); }
export function readStoredKey(): string | null { return readKey(ls); }

let inFlight: Promise<{ ok: true } | CloudFailure | null> | null = null;

/** Uploads a fresh backup now. Resolves null when there is nothing to do (no key, demo data, Android app); never throws. */
export function backupNow(): Promise<{ ok: true } | CloudFailure | null> {
  if (inFlight) return inFlight; // one upload at a time, so a double tap or a strict-mode remount can't race
  inFlight = (async () => {
    try {
      const key = readKey(ls);
      if (!key || NATIVE || readMode() === "demo") return null;
      const r = await uploadBackup({ key, backup: await exportBackup() });
      if (r.ok) recordSuccess(ls, new Date().toISOString()); // this phone's clock, so it compares with session times
      else recordFailure(ls, r.message);
      return r.ok ? { ok: true as const } : r;
    } catch {
      recordFailure(ls, "Couldn't read this phone's data to back it up.");
      return { ok: false as const, code: "unknown" as const, message: "Couldn't read this phone's data to back it up." };
    } finally { inFlight = null; notify(); }
  })();
  return inFlight;
}

/**
 * The automatic backup: after a workout is finished, and when the app opens with changes the cloud copy doesn't have
 * (e.g. the upload after the last workout failed offline). Never throws and never blocks the person using the app.
 */
export async function autoBackup(trigger: "finish" | "open"): Promise<void> {
  try {
    const key = readKey(ls);
    if (!key || NATIVE || readMode() === "demo") return;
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
