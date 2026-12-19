"use client";
import { Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { REST_CAP_SEC } from "@/lib/domain/rest";
import { fmtClock } from "@/lib/format";
import { alertRestDone } from "@/lib/rest-alert";
import { useSettings } from "@/lib/settings";

/**
 * Rest countdown that starts when you tick a set. It is derived from the latest completed set's
 * timestamp, so it survives a reload and needs no timer state of its own.
 */
export function RestTimer({ lastCompletedAt, now }: { lastCompletedAt: string | null; now: number }) {
  const { restSec, autoRest, sound } = useSettings();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [adj, setAdj] = useState<{ at: string | null; delta: number }>({ at: null, delta: 0 });
  const alerted = useRef<string | null>(null);

  const delta = adj.at === lastCompletedAt ? adj.delta : 0; // an adjustment applies to this rest only
  const target = Math.max(15, restSec + delta);
  const elapsed = lastCompletedAt ? Math.floor((now - Date.parse(lastCompletedAt)) / 1000) : 0;
  const remaining = target - elapsed;
  const visible = autoRest && !!lastCompletedAt && dismissed !== lastCompletedAt && elapsed >= 0 && elapsed <= REST_CAP_SEC;

  useEffect(() => {
    // Only fire as the countdown crosses zero, not when reopening a workout whose rest ended long ago.
    if (visible && remaining <= 0 && remaining > -5 && alerted.current !== lastCompletedAt) {
      alerted.current = lastCompletedAt;
      alertRestDone(sound);
    }
  }, [visible, remaining, lastCompletedAt, sound]);

  if (!visible || !lastCompletedAt) return null;
  const done = remaining <= 0;
  const bump = (d: number) => setAdj({ at: lastCompletedAt, delta: delta + d });
  const btn = "grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-text active:bg-border";

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]" role="timer" aria-label="Rest timer">
      <div className="h-1 bg-surface-2"><div className="h-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (elapsed / target) * 100)}%` }} /></div>
      <div className="mx-auto flex max-w-md items-center gap-2 px-2 py-2">
        <button type="button" className={btn} onClick={() => bump(-15)} aria-label="Shorten rest by 15 seconds"><Minus className="size-4" aria-hidden /></button>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-xs font-medium text-muted">{done ? "Rest over — go" : `Rest · ${fmtClock(target)}`}</p>
          <p className={done ? "text-2xl font-bold leading-tight text-accent-text" : "text-2xl font-bold leading-tight"}>
            {done ? `+${fmtClock(-remaining)}` : fmtClock(remaining)}
          </p>
        </div>
        <button type="button" className={btn} onClick={() => bump(15)} aria-label="Lengthen rest by 15 seconds"><Plus className="size-4" aria-hidden /></button>
        <button type="button" className={btn} onClick={() => setDismissed(lastCompletedAt)} aria-label="Dismiss rest timer"><X className="size-4" aria-hidden /></button>
      </div>
    </div>
  );
}
