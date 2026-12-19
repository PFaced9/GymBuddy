"use client";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useStorageHealth } from "@/lib/use-storage-health";

/** One quiet banner on Home, only when the log is genuinely at risk. It disappears once the risk is handled. */
export function DataNudge() {
  const h = useStorageHealth();
  if (!h.ready) return null;

  let text: string | null = null;
  if (h.installNeeded) text = "Safari clears this app's data after about a week unused. Add it to your Home Screen to keep your log.";
  else if (h.backup === "never") text = "Your workouts live only on this phone. Save a backup file so they can't be lost.";
  else if (h.backup === "stale") text = `Last backup was ${h.backupAgeDays} days ago. Save a fresh one.`;
  if (!text) return null;

  return (
    <Link href="/settings" className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-sm" aria-label="Protect your data">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-accent-text" aria-hidden />
      <span><span className="block font-semibold">Protect your data</span><span className="text-muted">{text}</span></span>
    </Link>
  );
}
