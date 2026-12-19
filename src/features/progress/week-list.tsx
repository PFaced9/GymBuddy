import { cn } from "@/lib/cn";
import type { WeekProgress } from "@/lib/analytics/progress";
import { fmtPct, fmtVolume, fmtWeekRange } from "@/lib/format";
import { VerdictBadge } from "@/components/shared/verdict-badge";

const barColor = (w: WeekProgress) =>
  w.inProgress ? "bg-accent" : w.compare?.verdict === "growth" ? "bg-good" : w.compare?.verdict === "down" ? "bg-serious" : "bg-muted/50";

/** One row per week: label, proportional bar, total, and a verdict word. The open week shows "In progress", never Down. */
export function WeekList({ weeks }: { weeks: readonly WeekProgress[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.volume));
  return (
    <ul className="card divide-y divide-border overflow-hidden" aria-label="Last weeks">
      {weeks.map((w) => {
        const c = w.compare;
        return (
          <li key={w.weekStart} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium">{w.inProgress ? "This week" : fmtWeekRange(w.weekStart)}</span>
              <span className={cn("fig text-sm", w.volume === 0 && "text-muted")}>{w.volume === 0 ? "—" : fmtVolume(w.volume)}</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <div className={cn("h-full rounded-full", barColor(w))} style={{ width: `${w.volume > 0 ? Math.max(3, Math.round((w.volume / max) * 100)) : 0}%` }} />
              </div>
              <span className="flex w-[8.5rem] shrink-0 justify-end">
                {w.inProgress ? (
                  <span className="text-xs font-medium text-muted">In progress</span>
                ) : c && c.verdict !== null && c.pct !== null ? (
                  <VerdictBadge verdict={c.verdict} detail={fmtPct(c.pct)} />
                ) : (
                  <span className="text-xs font-medium text-muted">{w.volume > 0 ? "First week" : w.sessions > 0 ? "Not scored" : "Rest week"}</span>
                )}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
