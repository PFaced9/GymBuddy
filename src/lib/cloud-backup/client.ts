import { parseBackup, type Backup } from "@/lib/db/backup-schema";
import type { KeyValueStore } from "@/lib/storage-health";

const ENDPOINT = "/api/backup";
const KEY_STORAGE = "gb-cloud-key";
const STATUS_STORAGE = "gb-cloud-status";
const MIN_KEY_LENGTH = 16;

// ---- the key: the one secret shared between this phone and the server's BACKUP_KEY setting ----

/** 32 random bytes as 64 hex characters. The caller supplies the randomness (crypto.getRandomValues in the app). */
export const generateBackupKey = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export const isUsableKey = (k: string): boolean => k.trim().length >= MIN_KEY_LENGTH;

export function readKey(store: KeyValueStore): string | null {
  try { return store.getItem(KEY_STORAGE)?.trim() || null; } catch { return null; }
}
export function writeKey(store: KeyValueStore, key: string): void {
  try { store.setItem(KEY_STORAGE, key.trim()); } catch { /* storage blocked: the key just won't be remembered */ }
}

// ---- status shown in Settings ----

export interface CloudStatus { lastOk: string | null; lastError: string | null; lastCode: string | null }

export function readStatus(store: KeyValueStore): CloudStatus {
  try {
    const v = JSON.parse(store.getItem(STATUS_STORAGE) ?? "{}") as Partial<CloudStatus>;
    return {
      lastOk: typeof v.lastOk === "string" ? v.lastOk : null,
      lastError: typeof v.lastError === "string" ? v.lastError : null,
      lastCode: typeof v.lastCode === "string" ? v.lastCode : null,
    };
  } catch { return { lastOk: null, lastError: null, lastCode: null }; }
}
const writeStatus = (store: KeyValueStore, s: CloudStatus) => { try { store.setItem(STATUS_STORAGE, JSON.stringify(s)); } catch { /* ignore */ } };
export const recordSuccess = (store: KeyValueStore, atIso: string) => writeStatus(store, { lastOk: atIso, lastError: null, lastCode: null });
export const recordFailure = (store: KeyValueStore, message: string, code: string | null = null) => writeStatus(store, { ...readStatus(store), lastError: message, lastCode: code });
/** A different key points at a different cloud copy, so what was last uploaded under the old one no longer applies. */
export const clearStatus = (store: KeyValueStore) => writeStatus(store, { lastOk: null, lastError: null, lastCode: null });

// ---- when to back up ----

export function shouldAutoBackup(s: { configured: boolean; demo: boolean; native: boolean; workouts: number }): boolean {
  return s.configured && !s.demo && !s.native && s.workouts > 0;
}
/** True when nothing was ever backed up, or a session changed after the last successful backup. */
export function needsBackup(latestSessionUpdate: string | null, lastOkIso: string | null): boolean {
  if (!latestSessionUpdate) return false;
  return lastOkIso === null || latestSessionUpdate > lastOkIso;
}

// ---- talking to the endpoint ----

export type CloudCode = "would_shrink" | "unauthorized" | "not_configured" | "weak_key" | "too_large" | "store_failed" | "not_found" | "bad_backup" | "empty" | "offline" | "unknown";
export type CloudFailure = { ok: false; code: CloudCode; message: string };
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const MESSAGES: Record<CloudCode, string> = {
  would_shrink: "The cloud copy has more history than this phone, so it wasn't replaced. Restore from cloud first, or replace the cloud copy if this phone is the right one.",
  unauthorized: "The server didn't accept this key. It must match BACKUP_KEY in your Vercel project.",
  not_configured: "Cloud backup isn't set up on the server yet. Add BACKUP_KEY in Vercel and redeploy.",
  weak_key: "The server's BACKUP_KEY is shorter than 16 characters. Use the key generated here.",
  too_large: "The backup is too large to upload. Use Export backup to save a file instead.",
  store_failed: "The server couldn't reach its storage. Check that a Blob store is connected to the project.",
  not_found: "There's no cloud backup yet. Back up from the phone that has your workouts first.",
  bad_backup: "The cloud copy isn't a valid GymBuddy backup, so nothing was changed.",
  empty: "There are no workouts to back up yet.",
  offline: "You're offline, or the server couldn't be reached. Try again with a connection.",
  unknown: "Something went wrong on the server. Try again in a moment.",
};
const fail = (code: CloudCode): CloudFailure => ({ ok: false, code, message: MESSAGES[code] });

const KNOWN = new Set<string>(Object.keys(MESSAGES));
/** Reads the endpoint's error code; the platform's own errors (e.g. a bare 413 page) are not JSON. */
async function failureFrom(res: Response): Promise<CloudFailure> {
  try {
    const j = (await res.json()) as { error?: string };
    if (j.error && KNOWN.has(j.error)) return fail(j.error as CloudCode);
  } catch { /* not JSON */ }
  return fail(res.status === 413 ? "too_large" : "unknown");
}

export async function uploadBackup(o: { key: string; backup: Backup; fetchFn?: FetchFn; force?: boolean; timeoutMs?: number }): Promise<{ ok: true; savedAt: string; workouts: number } | CloudFailure> {
  if (o.backup.sessions.every((s) => s.deletedAt)) return fail("empty");
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), o.timeoutMs ?? 30_000); // a stalled connection must not hold the backup queue forever
  try {
    const res = await (o.fetchFn ?? fetch)(ENDPOINT, {
      method: "POST",
      headers: { "x-backup-key": o.key, "content-type": "application/json", ...(o.force ? { "x-backup-force": "1" } : {}) },
      body: JSON.stringify(o.backup), // compact: no pretty-printing, to stay well under the request size limit
      signal: abort.signal,
    });
    if (!res.ok) return failureFrom(res);
    const j = (await res.json()) as { savedAt: string; workouts: number };
    return { ok: true, savedAt: j.savedAt, workouts: j.workouts };
  } catch { return fail("offline"); } finally { clearTimeout(timer); }
}

export async function downloadCloudBackup(o: { key: string; fetchFn?: FetchFn }): Promise<{ ok: true; backup: Backup } | CloudFailure> {
  try {
    const res = await (o.fetchFn ?? fetch)(ENDPOINT, { method: "GET", headers: { "x-backup-key": o.key }, cache: "no-store" });
    if (!res.ok) return failureFrom(res);
    try { return { ok: true, backup: parseBackup(await res.text()) }; } catch { return fail("bad_backup"); }
  } catch { return fail("offline"); }
}
