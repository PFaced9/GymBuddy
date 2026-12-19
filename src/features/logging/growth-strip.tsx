"use client";
import { VerdictBadge } from "@/components/shared/verdict-badge";
import { cn } from "@/lib/cn";
import { comparisonChips } from "@/lib/comparison-chips";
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
  const chips = comparisonChips(cmp, "live");

  return (
    <div className="mx-2 mt-2 rounded-xl bg-surface-2 px-3 py-2.5" aria-label="Compared with last session">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="fig whitespace-nowrap text-2xl font-semibold leading-none">
            {fmtWeight(Math.round(cmp.currentTotal * 10) / 10)}
            <span className="ml-1 text-sm font-medium text-muted">kg</span>
          </p>
          <p className="mt-1 text-xs text-muted">{`last ${fmtWeight(Math.round(cmp.lastTotal * 10) / 10)} kg`}</p>
        </div>
        <div className="shrink-0 text-right" aria-live="polite">
          {growth ? (
            <>
              <VerdictBadge verdict="growth" />
              <p className="mt-1 text-xs text-muted">{`${fmtSignedKg(cmp.delta)} · ${fmtPct(cmp.pct)}`}</p>
            </>
          ) : (
            <p className="text-sm font-medium text-text">{cmp.toGrowth} kg to growth</p>
          )}
        </div>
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
