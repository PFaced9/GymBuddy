import Link from "next/link";
import { VerdictBadge } from "@/components/shared/verdict-badge";
import type { Mover } from "@/lib/analytics/progress";
import { fmtPct } from "@/lib/format";

function Group({ title, items, names }: { title: string; items: readonly Mover[]; names: ReadonlyMap<string, string> }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-semibold">{title}</h3>
      <ul className="card divide-y divide-border overflow-hidden">
        {items.slice(0, 5).map((m) => (
          <li key={m.exerciseId}>
            <Link href={`/exercises?id=${m.exerciseId}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 active:bg-surface-2">
              <span className="min-w-0 truncate text-sm font-medium">{names.get(m.exerciseId) ?? "Exercise"}</span>
              <VerdictBadge verdict={m.verdict} detail={fmtPct(m.pct)} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lifts whose latest finished session beat (or fell short of) the one before, from the last 30 days. */
export function Movers({ growing, down, same, names }: { growing: readonly Mover[]; down: readonly Mover[]; same: number; names: ReadonlyMap<string, string> }) {
  if (growing.length === 0 && down.length === 0) {
    return same > 0
      ? <p className="card p-4 text-sm text-muted">{`${same} ${same === 1 ? "lift" : "lifts"} held steady (within ±2%). None grew or dropped.`}</p>
      : <p className="card p-4 text-sm text-muted">Nothing to compare yet. A lift needs two finished sessions in the last 30 days.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <Group title="Growing" items={growing} names={names} />
      <Group title="Down" items={down} names={names} />
      {same > 0 && <p className="text-xs text-muted">{same} held steady (within ±2%).</p>}
    </div>
  );
}
