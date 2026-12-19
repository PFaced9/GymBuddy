"use client";
import { Cloud } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { backupNow, forgetKey, isNative, isRealDatabase, saveKey, useCloudBackup } from "@/lib/cloud-backup/browser";
import { downloadCloudBackup, generateBackupKey, isUsableKey } from "@/lib/cloud-backup/client";
import type { Backup } from "@/lib/db/backup-schema";
import { daysSince } from "@/lib/storage-health";
import { useNow } from "@/lib/use-now";

const ghost = "min-h-11 rounded-xl bg-surface-2 px-4 text-sm font-medium transition-colors active:bg-border disabled:opacity-50";
const solid = "min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors active:opacity-90 disabled:opacity-50";
const age = (d: number | null) => (d === null ? "unknown" : d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);

/** Online copy of the log, so a lost or reset phone doesn't lose it. Hidden in the Android app, which has no server to call. */
export function CloudBackupCard({ onRestore }: { onRestore: (backup: Backup, name: string) => void }) {
  const { key, status } = useCloudBackup();
  const now = useNow();
  const demo = useSyncExternalStore(() => () => {}, () => !isRealDatabase(), () => false);
  const [busy, setBusy] = useState<"backup" | "restore" | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [reveal, setReveal] = useState(false);
  const [paste, setPaste] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  if (isNative) return null;

  const lastDays = now ? daysSince(status.lastOk, now) : null;
  const create = () => { saveKey(generateBackupKey(crypto.getRandomValues(new Uint8Array(32)))); setReveal(true); setMsg(null); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(key ?? ""); setMsg({ kind: "ok", text: "Key copied." }); }
    catch { setMsg({ kind: "error", text: "Couldn't copy automatically. Press and hold the key to select and copy it." }); }
  };
  const backUp = async (force = false) => {
    setBusy("backup"); setMsg(null);
    const r = await backupNow(force);
    setBusy(null);
    if (r === null) return;
    if (r.ok) setConfirmReplace(false);
    setMsg(r.ok ? { kind: "ok", text: force ? "The cloud copy now matches this phone." : "Backed up to the cloud." } : { kind: "error", text: r.message });
  };
  const restore = async () => {
    if (!key) return;
    setBusy("restore"); setMsg(null);
    const r = await downloadCloudBackup({ key });
    setBusy(null);
    if (!r.ok) { setMsg({ kind: "error", text: r.message }); return; }
    const workouts = r.backup.sessions.filter((x) => !x.deletedAt).length;
    setMsg({ kind: "ok", text: `Found a cloud backup with ${workouts} workouts. Confirm below to replace what's on this phone.` });
    onRestore(r.backup, `Cloud backup · ${new Date(r.backup.exportedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`);
  };

  return (
    <section className="card p-5" aria-label="Cloud backup">
      <h2 className="flex items-center gap-2 font-semibold"><Cloud className="size-4 text-muted" aria-hidden /> Cloud backup</h2>
      <p className="mt-1 text-sm text-muted">
        Keeps a private copy of your workouts online, so a lost or reset phone doesn&apos;t lose them. It uploads after each workout. Only the key below can read or replace it.
      </p>

      {demo ? (
        <p className="mt-3 text-sm text-muted">Demo data is never backed up. Switch to your own data to use this.</p>
      ) : !key ? (
        <>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
            <li>Tap <strong>Create a key</strong> and copy it.</li>
            <li>In Vercel, open this project → <strong>Storage</strong> → create a <strong>Blob</strong> store set to <strong>Private</strong>, and connect it to the project.</li>
            <li>In <strong>Settings → Environment Variables</strong>, add <code className="rounded bg-surface-2 px-1">BACKUP_KEY</code> with the key, then <strong>Redeploy</strong>.</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={solid} onClick={create}>Create a key</button>
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <label htmlFor="cloud-key" className="text-sm font-medium">Already have a key? (a new phone)</label>
            <div className="mt-2 flex gap-2">
              <input
                id="cloud-key" value={paste} onChange={(e) => setPaste(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                placeholder="Paste your key" className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-sm"
              />
              <button type="button" className={ghost} disabled={!isUsableKey(paste)} onClick={() => { saveKey(paste); setPaste(""); setMsg(null); }}>Use key</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <ul className="mt-3 space-y-1.5 text-sm" aria-label="Cloud backup status">
            <li className={status.lastOk || status.lastError ? "text-muted" : "font-medium text-serious-text"}>
              {status.lastOk ? `Last cloud backup: ${age(lastDays)}` : "Nothing backed up from this phone yet. If your workouts are already in the cloud, tap Restore from cloud first. Otherwise tap Back up now."}
            </li>
            {/* A failure just reported in the message below isn't repeated here; this line is for one left over from an earlier, automatic attempt. */}
            {status.lastError && !(msg?.kind === "error" && msg.text === status.lastError) && (
              <li className="font-medium text-serious-text">Last attempt failed: {status.lastError}</li>
            )}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={solid} disabled={busy !== null} onClick={() => void backUp()}>{busy === "backup" && !confirmReplace ? "Backing up…" : "Back up now"}</button>
            <button type="button" className={ghost} disabled={busy !== null} onClick={() => void restore()}>{busy === "restore" ? "Checking…" : "Restore from cloud…"}</button>
          </div>
          {status.lastCode === "would_shrink" && (
            <div className="mt-3 rounded-xl bg-surface-2 p-3">
              {confirmReplace ? (
                <>
                  <p className="text-sm font-medium">Replace the cloud copy with what&apos;s on this phone?</p>
                  <p className="mt-1 text-sm text-muted">The cloud copy has more history. Only do this if this phone has the right data. Older cloud snapshots are kept for up to 14 backup days.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className={solid} disabled={busy !== null} onClick={() => void backUp(true)}>{busy === "backup" ? "Replacing…" : "Replace cloud copy"}</button>
                    <button type="button" className={ghost} disabled={busy !== null} onClick={() => setConfirmReplace(false)}>Cancel</button>
                  </div>
                </>
              ) : (
                <button type="button" className={ghost} onClick={() => setConfirmReplace(true)}>Replace cloud copy…</button>
              )}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <button type="button" className="min-h-11 text-sm font-medium text-accent-text" aria-expanded={reveal} onClick={() => setReveal((v) => !v)}>{reveal ? "Hide key" : "Show key"}</button>
            <button type="button" className="min-h-11 text-sm font-medium text-muted" onClick={() => { forgetKey(); setReveal(false); setMsg({ kind: "ok", text: "Key removed from this phone. Your cloud copy is untouched." }); }}>Remove key from this phone</button>
          </div>
          {reveal && (
            <div className="rounded-xl bg-surface-2 p-3">
              <code className="block break-all text-xs" data-testid="cloud-key">{key}</code>
              <button type="button" className={cn(ghost, "mt-2")} onClick={() => void copy()}>Copy key</button>
            </div>
          )}
        </>
      )}
      {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={cn("mt-3 text-sm", msg.kind === "error" ? "text-danger" : "text-muted")}>{msg.text}</p>}
    </section>
  );
}
