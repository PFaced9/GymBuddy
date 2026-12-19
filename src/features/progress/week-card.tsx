import { VerdictBadge } from "@/components/shared/verdict-badge";
import { cn } from "@/lib/cn";
import type { WeekProgress } from "@/lib/analytics/progress";
import { fmtPct, fmtSignedKg, fmtTotal, fmtVolume, fmtWeekRange, volumeParts } from "@/lib/format";

/** This week at a glance. While the week is open it only chases last week ("N kg to growth"); it never says Same or Down. */
export function WeekCard({ week }: { week: WeekProgress }) {
  const { value, unit } = volumeParts(week.volume);
  const c = week.compare;
  const growth = c?.verdict === "growth";
  const baseline = c ? week.volume - c.delta : 0;

  return (
    <section className="card p-4" aria-label="This week">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">This week</h2>
        <p className="text-xs text-muted">{fmtWeekRange(week.weekStart)}</p>
      </div>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="fig whitespace-nowrap text-4xl font-semibold leading-none">
            {value}
            <span className="ml-1.5 text-base font-medium text-muted">{unit}</span>
          </p>
          <p className="mt-2 text-xs text-muted">
            {week.sessions === 0 ? "No workouts yet" : `${week.sessions} ${week.sessions === 1 ? "workout" : "workouts"} · ${week.prs} ${week.prs === 1 ? "PR" : "PRs"}`}
          </p>
        </div>
        <div className="shrink-0 text-right" aria-live="polite">
          {c && c.verdict !== null && c.pct !== null ? (
            growth ? (
              <>
                <VerdictBadge verdict="growth" />
                <p className="mt-1 text-xs text-muted">{`${fmtSignedKg(c.delta)} · ${fmtPct(c.pct)}`}</p>
              </>
            ) : (
              <p className="text-sm font-medium">{fmtTotal(c.toGrowth ?? 0)} kg to growth</p>
            )
          ) : (
            <p className="text-sm font-medium text-muted">{week.volume > 0 ? "First week" : week.sessions > 0 ? "Not scored" : "Nothing yet"}</p>
          )}
        </div>
      </div>

      {c && c.progress !== null && (
        <>
          <div
            role="progressbar"
            aria-label="Progress toward beating last week"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(c.progress * 100)}
            className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className={cn("h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", growth ? "bg-good" : "bg-accent")}
              style={{ width: `${Math.round(c.progress * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">{`Last trained week (${fmtWeekRange(c.baselineWeekStart)}): ${fmtVolume(baseline)}`}</p>
        </>
      )}
    </section>
  );
}
