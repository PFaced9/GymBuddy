import Link from "next/link";
import { Sparkline } from "@/components/shared/sparkline";
import type { DayProgress } from "@/lib/analytics/progress";
import { fmtDay, fmtVolume } from "@/lib/format";
import { TotalVerdict } from "./total-verdict";

/** Each day of the active split: how the last finished session did against the one before it. */
export function DayCards({ days, hasActiveSplit }: { days: readonly DayProgress[]; hasActiveSplit: boolean }) {
  if (!hasActiveSplit || days.length === 0) {
    return (
      <p className="card p-4 text-sm text-muted">
        Choose an active split to see progress for each day. <Link href="/splits" className="font-medium text-accent-text">Open Splits</Link>
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {days.map((d) => (
        <li key={d.splitDayId}>
          {d.last ? (
            <Link href={`/history?id=${d.last.sessionId}`} className="card block p-4 active:bg-surface-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 truncate font-semibold">{d.name}</h3>
                {d.last.compare ? <TotalVerdict cmp={d.last.compare} compact /> : <span className="text-xs font-medium text-muted">First session</span>}
              </div>
              <div className="mt-2 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="fig text-xl font-semibold leading-none">{fmtVolume(d.last.volume)}</p>
                  <p className="mt-1.5 text-xs text-muted">
                    {fmtDay(d.last.startedAt)}
                    {d.last.scored > 0 && ` · ${d.last.grew} of ${d.last.scored} ${d.last.scored === 1 ? "lift" : "lifts"} grew`}
                  </p>
                </div>
                <Sparkline values={d.trend} label={`${d.name} total weight times reps, last ${d.trend.length} sessions`} />
              </div>
            </Link>
          ) : (
            <div className="card flex items-center justify-between gap-3 p-4">
              <h3 className="min-w-0 truncate font-semibold">{d.name}</h3>
              <span className="text-xs font-medium text-muted">Not done yet</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
