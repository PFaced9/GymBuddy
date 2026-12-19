"use client";
import { ArrowDown, ArrowUp, ChevronLeft, Equal } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PRBadge } from "@/components/shared/pr-badge";
import { Sparkline } from "@/components/shared/sparkline";
import { StatTile } from "@/components/shared/stat-tile";
import { bestSet, exerciseSessions } from "@/lib/analytics";
import { useExercises, useSetFacts } from "@/lib/db/hooks";
import { fmtDay, fmtSets, fmtWeight } from "@/lib/format";

/** Phone view of an exercise: deliberately light. Sparkline, best set, PR badge, recent sessions. No chart library. */
export function ExerciseGlance({ exerciseId }: { exerciseId: string }) {
  const exercises = useExercises();
  const facts = useSetFacts();
  const data = useMemo(() => {
    if (!facts) return null;
    const rows = exerciseSessions(facts, exerciseId);
    return { rows, best: bestSet(facts, exerciseId) };
  }, [facts, exerciseId]);
  const exercise = exercises?.find((e) => e.id === exerciseId);

  if (!exercises || !data) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;
  if (!exercise) return <div className="p-4"><EmptyState icon="alert" title="Exercise not found" action={{ label: "Back to exercises", href: "/exercises" }} /></div>;
  const latest = data.rows.at(-1);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <Link href="/exercises" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm text-muted"><ChevronLeft className="size-4" aria-hidden /> Exercises</Link>
      <header>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">{exercise.name}{latest?.hasPr && <PRBadge />}</h1>
        <p className="text-sm capitalize text-muted">{exercise.muscleGroup}</p>
      </header>
      {!data.best || data.rows.length === 0 ? (
        <EmptyState icon="history" title="No sets logged yet" body="Add it to a workout and your progress shows up here." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Best set" value={`${fmtWeight(data.best.weight)}×${data.best.reps}`} />
            <StatTile label="Est. 1RM" value={fmtWeight(Math.round(data.best.e1rm * 10) / 10)} unit="kg" />
          </div>
          <section className="rounded-2xl border border-border bg-surface p-4" aria-label="Trend">
            <p className="mb-2 text-xs font-medium text-muted">Estimated 1RM, last {Math.min(12, data.rows.length)} sessions</p>
            <Sparkline values={data.rows.map((r) => r.bestE1rm).slice(-12)} width={320} height={64} label={`${exercise.name} estimated 1RM trend`} />
          </section>
          <section aria-label="Recent sessions">
            <h2 className="mb-2 text-sm font-semibold text-muted">Recent sessions</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {[...data.rows].reverse().slice(0, 10).map((r) => (
                <li key={r.sessionId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-medium">{fmtDay(r.startedAt)}{r.hasPr && <PRBadge />}</span>
                    <span className="block truncate text-xs text-muted">{fmtSets(r.sets)}</span>
                  </span>
                  {r.compare?.verdict === "growth" && <ArrowUp className="size-4 shrink-0" style={{ color: "var(--good)" }} aria-label="Growth vs previous session" />}
                  {r.compare?.verdict === "down" && <ArrowDown className="size-4 shrink-0" style={{ color: "var(--serious)" }} aria-label="Down vs previous session" />}
                  {r.compare?.verdict === "same" && <Equal className="size-4 shrink-0 text-muted" aria-label="Same as previous session" />}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
