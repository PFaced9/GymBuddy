"use client";
import { VerdictBadge } from "@/components/shared/verdict-badge";
import { cn } from "@/lib/cn";
import { liveState, type ExerciseComparison } from "@/lib/domain/compare";
import { fmtPct, fmtSignedKg, fmtWeight } from "@/lib/format";

const note = "mx-2 mt-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-muted";

/**
 * Live "beat last time" panel for one exercise: running total vs last session's total, a progress bar, and the
 * verdict once it is earned. While logging it never says "same" or "down" (one set in, you are always below last time).
 * Top weight and e1RM are neutral chips so a trade (heavier but fewer reps) stays visible.
 */
export function GrowthStrip({ cmp }: { cmp: ExerciseComparison | null }) {
  if (!cmp) return <p className={note}>First time — no baseline yet.</p>;
  if (cmp.verdict === null || cmp.progress === null || cmp.pct === null || cmp.toGrowth === null) {
    return <p className={note}>No weight to compare against, so this one isn&apos;t scored.</p>;
  }
  const growth = liveState(cmp) === "growth";
  const chips = [
    cmp.currentTotal > 0 && cmp.topWeightDelta !== 0 && `Top weight ${fmtSignedKg(cmp.topWeightDelta)}`,
    cmp.currentTotal > 0 && cmp.e1rmDelta !== 0 && `e1RM ${fmtSignedKg(cmp.e1rmDelta)}`,
    cmp.setCountDelta > 0 && `+${cmp.setCountDelta} ${cmp.setCountDelta === 1 ? "set" : "sets"}`,
  ].filter((c): c is string => typeof c === "string");

  return (
    <div className="mx-2 mt-2 rounded-xl bg-surface-2 px-3 py-2.5" aria-label="Compared with last session">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0">
          <span className="fig text-2xl font-semibold leading-none">{fmtWeight(Math.round(cmp.currentTotal * 10) / 10)}</span>
          <span className="text-sm text-muted"> / {fmtWeight(Math.round(cmp.lastTotal * 10) / 10)} kg</span>
        </p>
        <p className="shrink-0 text-right text-sm" aria-live="polite">
          {growth
            ? <VerdictBadge verdict="growth" detail={`${fmtSignedKg(cmp.delta)} · ${fmtPct(cmp.pct)}`} />
            : <span className="font-medium text-text">{cmp.toGrowth} kg to beat last time</span>}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Progress toward beating last session"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(cmp.progress * 100)}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", growth ? "bg-[var(--good)]" : "bg-accent")}
          style={{ width: `${Math.round(cmp.progress * 100)}%` }}
        />
      </div>
      {chips.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs text-muted" aria-label="Other changes since last session">
          {chips.map((c) => <li key={c} className="rounded-full bg-bg px-2 py-0.5">{c}</li>)}
        </ul>
      )}
    </div>
  );
}
