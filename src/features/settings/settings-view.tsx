"use client";
import { HardDrive, ListChecks, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { resetDemoData } from "@/lib/db/dexie";

export function SettingsView() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const link = "flex min-h-14 items-center gap-3 px-4 text-sm font-medium hover:bg-surface-2 lg:hidden";
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 lg:p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <nav aria-label="More" className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface lg:hidden">
        <Link href="/splits" className={link}><ListChecks className="size-5 text-muted" aria-hidden /> Splits</Link>
        <Link href="/friends" className={link}><Users className="size-5 text-muted" aria-hidden /> Friends</Link>
      </nav>

      <section className="rounded-2xl border border-border bg-surface p-5" aria-label="Appearance">
        <h2 className="mb-3 font-semibold">Appearance</h2>
        <ThemeToggle />
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5" aria-label="Units">
        <h2 className="font-semibold">Units</h2>
        <p className="mt-1 text-sm text-muted">Weights are stored and shown in kilograms. Pound display arrives with the profile settings milestone.</p>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5" aria-label="Preview data">
        <h2 className="flex items-center gap-2 font-semibold"><HardDrive className="size-4 text-muted" aria-hidden /> Preview data</h2>
        <p className="mt-1 text-sm text-muted">This preview stores everything in this browser (IndexedDB) with 12 weeks of generated demo sessions. Nothing leaves your device.</p>
        {!confirm ? (
          <button type="button" onClick={() => setConfirm(true)} className="mt-3 min-h-11 rounded-xl border border-border px-4 text-sm font-medium">Reset demo data…</button>
        ) : (
          <div role="alertdialog" aria-label="Confirm reset" className="mt-3 rounded-xl bg-surface-2 p-4">
            <p className="text-sm font-medium">Erase everything stored here, including workouts you logged, and regenerate the demo data?</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => { setBusy(true); void resetDemoData().then(() => { setBusy(false); setConfirm(false); }); }} className="min-h-11 flex-1 rounded-xl bg-danger/15 text-sm font-semibold text-danger disabled:opacity-50">{busy ? "Resetting…" : "Erase and reset"}</button>
              <button type="button" disabled={busy} onClick={() => setConfirm(false)} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium">Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
