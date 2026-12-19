"use client";
import { Database, FlaskConical, HardDrive, ListChecks, Timer } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/cn";
import { exportBackup, parseBackup, restoreBackup, type Backup } from "@/lib/db/backup";
import { readMode, resetLocalData, switchMode } from "@/lib/db/dexie";
import { fmtClock } from "@/lib/format";
import { saveTextFile } from "@/lib/save-file";
import { markBackedUp, useStorageHealth } from "@/lib/use-storage-health";

const fmtBackupAge = (days: number | null) => (days === null ? "unknown" : days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
import { updateSettings, useSettings } from "@/lib/settings";
import { CloudBackupCard } from "./cloud-backup-card";
import { InstallCard } from "./install-card";

const card = "card p-5";
const ghost = "min-h-11 rounded-xl bg-surface-2 px-4 text-sm font-medium transition-colors active:bg-border";

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-12 w-full items-center justify-between gap-3 py-1 text-left">
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-muted/30")} aria-hidden>
        <span className={cn("absolute top-0.5 size-6 rounded-full transition-all", on ? "left-[22px] bg-accent-fg" : "left-0.5 bg-muted")} />
      </span>
    </button>
  );
}

export function SettingsView() {
  const settings = useSettings();
  const health = useStorageHealth();
  const mode = useSyncExternalStore(() => () => {}, readMode, () => "real" as const);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ backup: Backup; name: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const confirmBox = useRef<HTMLDivElement>(null);
  // The restore confirmation sits in "Your data", which can be off-screen when a restore is started from another card. Bring it into view.
  useEffect(() => {
    if (!pending) return;
    confirmBox.current?.scrollIntoView({ block: "center" });
    confirmBox.current?.focus({ preventScroll: true });
  }, [pending]);
  const link = "flex min-h-14 items-center gap-3 px-4 text-sm font-medium hover:bg-surface-2 lg:hidden";

  const download = async () => {
    try {
      const data = await exportBackup();
      const how = await saveTextFile(`gym-buddy-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
      if (how === "cancelled") { setMsg(null); return; } // closed the share sheet: nothing was saved, so don't mark it backed up
      markBackedUp();
      const sessions = data.sessions.filter((s) => !s.deletedAt).length;
      setMsg({ kind: "ok", text: `${how === "shared" ? "Backup ready" : "Saved a backup"} with ${sessions} workouts. Keep it somewhere safe.` });
    } catch {
      setMsg({ kind: "error", text: "Couldn't create the backup. Nothing was changed." });
    }
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { setPending({ backup: parseBackup(await f.text()), name: f.name }); setMsg(null); }
    catch (e) { setPending(null); setMsg({ kind: "error", text: e instanceof Error ? e.message : "Couldn't read that file." }); }
    if (file.current) file.current.value = "";
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 lg:p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <nav aria-label="More" className="divide-y divide-border overflow-hidden card lg:hidden">
        <Link href="/splits" className={link}><ListChecks className="size-5 text-muted" aria-hidden /> Splits</Link>
      </nav>

      <InstallCard />

      <section className={card} aria-label="Rest timer">
        <h2 className="flex items-center gap-2 font-semibold"><Timer className="size-4 text-muted" aria-hidden /> Rest timer</h2>
        <Toggle label="Start when I tick a set" on={settings.autoRest} onChange={(autoRest) => updateSettings({ autoRest })} />
        <Toggle label="Beep and vibrate when rest ends" hint="Works while the app is open. iPhones don't vibrate." on={settings.sound} onChange={(sound) => updateSettings({ sound })} />
        <div className="flex min-h-12 items-center justify-between gap-3 pt-1" role="group" aria-label="Default rest">
          <span className="text-sm font-medium">Default rest</span>
          <span className="inline-flex items-center gap-1">
            <button type="button" className={cn(ghost, "px-3")} aria-label="Shorten default rest by 15 seconds" disabled={settings.restSec <= 15} onClick={() => updateSettings({ restSec: settings.restSec - 15 })}>−15s</button>
            <span className="w-14 text-center font-semibold">{fmtClock(settings.restSec)}</span>
            <button type="button" className={cn(ghost, "px-3")} aria-label="Lengthen default rest by 15 seconds" disabled={settings.restSec >= 600} onClick={() => updateSettings({ restSec: settings.restSec + 15 })}>+15s</button>
          </span>
        </div>
      </section>

      <section className={card} aria-label="Appearance">
        <h2 className="mb-3 font-semibold">Appearance</h2>
        <ThemeToggle />
      </section>

      <section className={card} aria-label="Units">
        <h2 className="font-semibold">Units</h2>
        <p className="mt-1 text-sm text-muted">Weights are stored and shown in kilograms. Pound display arrives with the profile settings milestone.</p>
      </section>

      <section className={card} aria-label="Your data">
        <h2 className="flex items-center gap-2 font-semibold"><Database className="size-4 text-muted" aria-hidden /> Your data</h2>
        <p className="mt-1 text-sm text-muted">Everything is stored on this device, so it works offline. Back it up to a file now and then (or set up cloud backup below), since clearing browser data or losing the phone also loses it.</p>
        <ul className="mt-3 space-y-1.5 text-sm" aria-label="Data protection status">
          <li className={health.backup === "never" || health.backup === "stale" ? "font-medium text-serious-text" : "text-muted"}>
            {health.backup === "empty" ? "Last backup: nothing to back up yet"
              : health.lastBackup ? `Last backup: ${fmtBackupAge(health.backupAgeDays)}` : "Last backup: never"}
          </li>
          {health.installNeeded && <li className="font-medium text-serious-text">Not installed: Safari may clear this data after ~7 days unused. Add to Home Screen (above).</li>}
          {health.persisted !== null && <li className="text-muted">{health.persisted ? "Browser won't clear this data to free space" : "Browser may clear this data if the phone runs low on space"}</li>}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void download()} className={ghost}>Export backup</button>
          <button type="button" onClick={() => file.current?.click()} className={ghost}>Restore from backup…</button>
          <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose backup file" tabIndex={-1} onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={cn("mt-3 text-sm", msg.kind === "error" ? "text-danger" : "text-muted")}>{msg.text}</p>}
        {pending && (
          <div ref={confirmBox} tabIndex={-1} role="alertdialog" aria-label="Confirm restore" className="mt-3 rounded-xl bg-surface-2 p-4 outline-none">
            <p className="text-sm font-medium">Replace everything here with “{pending.name}”?</p>
            <p className="mt-1 text-sm text-muted">It has {pending.backup.sessions.filter((s) => !s.deletedAt).length} workouts and {pending.backup.splits.length} splits. What’s stored on this device now will be overwritten.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => { setBusy(true); void restoreBackup(pending.backup).then(() => { setPending(null); setMsg({ kind: "ok", text: "Backup restored." }); }, () => setMsg({ kind: "error", text: "Couldn't restore that backup. Nothing was changed." })).finally(() => setBusy(false)); }} className="min-h-11 flex-1 rounded-xl bg-danger/15 text-sm font-semibold text-danger disabled:opacity-50">{busy ? "Restoring…" : "Replace my data"}</button>
              <button type="button" disabled={busy} onClick={() => setPending(null)} className="min-h-11 flex-1 rounded-xl bg-surface-2 text-sm font-medium active:bg-border">Cancel</button>
            </div>
          </div>
        )}
      </section>

      <CloudBackupCard onRestore={(backup, name) => { setPending({ backup, name }); setMsg(null); }} />

      <section className={card} aria-label="Demo data">
        <h2 className="flex items-center gap-2 font-semibold"><FlaskConical className="size-4 text-muted" aria-hidden /> Demo data</h2>
        {mode === "demo" ? (
          <>
            <p className="mt-1 text-sm text-muted">You’re looking at 12 weeks of generated demo workouts. Your own log is stored separately and untouched.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => switchMode("real")} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg">Back to my data</button>
              {!confirm && <button type="button" onClick={() => setConfirm(true)} className={ghost}>Reset demo data…</button>}
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">Want to see the charts with data in them? Switch to a sample 12-week history. Your own log is stored separately and stays untouched.</p>
            <button type="button" onClick={() => switchMode("demo")} className={cn(ghost, "mt-3")}>Explore with demo data</button>
          </>
        )}
      </section>

      <section className={card} aria-label="Erase data">
        <h2 className="flex items-center gap-2 font-semibold"><HardDrive className="size-4 text-muted" aria-hidden /> {mode === "demo" ? "Reset demo data" : "Erase my data"}</h2>
        <p className="mt-1 text-sm text-muted">{mode === "demo" ? "Regenerates the demo workouts." : "Deletes every workout, split and custom exercise stored on this device. Export a backup first."}</p>
        {!confirm ? (
          <button type="button" onClick={() => setConfirm(true)} className={cn(ghost, "mt-3 text-danger")}>{mode === "demo" ? "Reset demo data…" : "Erase everything…"}</button>
        ) : (
          <div role="alertdialog" aria-label="Confirm erase" className="mt-3 rounded-xl bg-surface-2 p-4">
            <p className="text-sm font-medium">{mode === "demo" ? "Erase the demo data and regenerate it?" : "Erase ALL your workouts, splits and custom exercises on this device? This can't be undone."}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => { setBusy(true); void resetLocalData().then(() => { setBusy(false); setConfirm(false); }); }} className="min-h-11 flex-1 rounded-xl bg-danger/15 text-sm font-semibold text-danger disabled:opacity-50">{busy ? "Working…" : "Yes, erase"}</button>
              <button type="button" disabled={busy} onClick={() => setConfirm(false)} className="min-h-11 flex-1 rounded-xl bg-surface-2 text-sm font-medium active:bg-border">Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
