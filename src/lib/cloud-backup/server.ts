import { createHash, timingSafeEqual } from "node:crypto";
import { parseBackup } from "@/lib/db/backup-schema";

/** Vercel rejects request bodies over 4.5 MB before our code runs; stay under it so the app gets a readable answer. */
export const MAX_BODY_BYTES = 4_000_000;
export const SNAPSHOTS_KEPT = 14;
const MIN_KEY_LENGTH = 16;
const LATEST = "backups/latest.json";
const SNAPSHOTS = "backups/snapshots/";

/** The few storage operations the endpoint needs, so the rules can be tested without a real store. */
export interface BlobStore {
  put(path: string, body: string): Promise<void>;
  get(path: string): Promise<string | null>;
  list(prefix: string): Promise<string[]>; // pathnames
  del(paths: string[]): Promise<void>;
}

export interface BackupRequest {
  method: string;
  key: string | null; // the x-backup-key header
  body: string | null;
  contentLength: number | null;
  force?: boolean; // the x-backup-force header: replace the cloud copy even if it holds more history
}
export interface BackupDeps { backupKey: string | undefined; store: BlobStore; now: Date }
export interface BackupResult { status: number; body: string }

const fail = (status: number, error: string): BackupResult => ({ status, body: JSON.stringify({ ok: false, error }) });

/** Compares digests, so length differences and early mismatches don't leak how much of the key was right. */
function sameKey(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** How many session records the current cloud copy holds; null when there is none or it can't be read (so it never blocks a new backup). */
async function sessionRecordsInCloud(store: BlobStore): Promise<number | null> {
  const latest = await store.get(LATEST);
  if (latest === null) return null;
  try { return parseBackup(latest).sessions.length; } catch { return null; }
}

/**
 * The whole cloud-backup endpoint as a pure function: POST stores the app's backup JSON as "latest" plus a
 * dated snapshot; GET returns "latest". Everything is refused unless the caller holds the server's key.
 */
export async function handleBackup(req: BackupRequest, { backupKey: rawKey, store, now }: BackupDeps): Promise<BackupResult> {
  if (req.method !== "GET" && req.method !== "POST") return fail(405, "method");
  const backupKey = rawKey?.trim(); // a key pasted into a settings box often carries a trailing newline or space
  if (!backupKey) return fail(503, "not_configured");
  if (backupKey.length < MIN_KEY_LENGTH) return fail(503, "weak_key");
  if (!sameKey(req.key, backupKey)) return fail(401, "unauthorized");

  if (req.method === "GET") {
    try {
      const latest = await store.get(LATEST);
      return latest === null ? fail(404, "not_found") : { status: 200, body: latest };
    } catch { return fail(502, "store_failed"); }
  }

  if ((req.contentLength ?? 0) > MAX_BODY_BYTES || (req.body?.length ?? 0) > MAX_BODY_BYTES) return fail(413, "too_large");
  let workouts: number;
  let sessionRecords: number;
  try {
    const parsed = parseBackup(req.body ?? "");
    workouts = parsed.sessions.filter((s) => !s.deletedAt).length;
    sessionRecords = parsed.sessions.length; // deleted ones are kept as records, so deleting a workout never shrinks this
  } catch { return fail(400, "bad_backup"); }
  if (workouts === 0) return fail(422, "empty");

  // A phone with less history (a new phone, an erased one, an old file restored) must not silently replace a fuller cloud copy.
  if (!req.force) {
    let inCloud: number | null;
    try { inCloud = await sessionRecordsInCloud(store); } catch { return fail(502, "store_failed"); }
    if (inCloud !== null && sessionRecords < inCloud) return fail(409, "would_shrink");
  }

  const text = req.body as string;
  try {
    await store.put(`${SNAPSHOTS}${now.toISOString().slice(0, 10)}.json`, text);
    await store.put(LATEST, text); // last, so "latest" only ever points at a backup that fully landed
  } catch { return fail(502, "store_failed"); }

  try {
    const old = (await store.list(SNAPSHOTS)).sort().reverse().slice(SNAPSHOTS_KEPT);
    if (old.length > 0) await store.del(old);
  } catch { /* pruning is housekeeping: the backup itself is already safe */ }

  return { status: 200, body: JSON.stringify({ ok: true, savedAt: now.toISOString(), workouts, bytes: text.length }) };
}
