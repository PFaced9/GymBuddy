"use client";
import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { useMemo, useState } from "react";
import { ChartCard } from "@/components/charts/chart-card";
import { ColumnChart } from "@/components/charts/column-chart";
import { SeriesLineChart } from "@/components/charts/series-line-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { PRBadge } from "@/components/shared/pr-badge";
import { Segmented } from "@/components/shared/segmented";
import { StatTile } from "@/components/shared/stat-tile";
import { RANGES, bestSet, exerciseBestSets, exerciseSessions, repsAtWeight, rangeStart, type Range } from "@/lib/analytics";
import { useExercises, useSetFacts } from "@/lib/db/hooks";
import { fmtDay, fmtSets, fmtWeight } from "@/lib/format";

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Laptop progression page: four charts with PR markers, best-sets table, per-session table. */
export function ExerciseProgression({ exerciseId }: { exerciseId: string }) {
  const [range, setRange] = useState<Range>("12w");
  const [pickedWeight, setPickedWeight] = useState<number | null>(null);
  const exercises = useExercises();
  const facts = useSetFacts();
  const now = useMemo(() => new Date(), []);

  const d = useMemo(() => {
    if (!facts) return null;
    const from = rangeStart(range, now);
    const rows = exerciseSessions(facts, exerciseId, from);
    const weightsUsed = new Map<number, number>();
    for (const f of facts) {
      if (f.exerciseId !== exerciseId || (from && new Date(f.startedAt) < from)) continue;
      weightsUsed.set(f.weight, (weightsUsed.get(f.weight) ?? 0) + 1);
    }
    const weights = [...weightsUsed.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([w]) => w);
    return { from, rows, weights, best: bestSet(facts, exerciseId), bestSets: exerciseBestSets(facts, exerciseId) };
  }, [facts, exerciseId, range, now]);

  const exercise = exercises?.find((e) => e.id === exerciseId);
  if (!exercises || !d || !facts) return <div className="p-8 text-sm text-muted" role="status">Loading…</div>;
  if (!exercise) return <div className="p-8"><EmptyState icon="alert" title="Exercise not found" action={{ label: "Back to exercises", href: "/exercises" }} /></div>;

  const weight = pickedWeight !== null && d.weights.includes(pickedWeight) ? pickedWeight : (d.weights[0] ?? 0);
  const prCount = d.rows.filter((r) => r.hasPr).length;
  const first = d.rows[0];
  const last = d.rows.at(-1);
  const e1Delta = first && last && first !== last ? last.bestE1rm - first.bestE1rm : null;
  const t = (iso: string) => startOfDay(new Date(iso)).getTime();
  const reps = repsAtWeight(facts, exerciseId, weight, d.from);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{exercise.name}</h1>
          <p className="text-sm capitalize text-muted">{exercise.muscleGroup}</p>
        </div>
        <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
      </header>

      {d.rows.length === 0 ? (
        <EmptyState icon="history" title="No sets in this range" body="Try a longer range, or log this exercise in a workout." />
      ) : (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatTile label="Best set" value={d.best ? `${fmtWeight(d.best.weight)}×${d.best.reps}` : "—"} hint={d.best ? fmtDay(d.best.startedAt) : undefined} />
            <StatTile label="Estimated 1RM" value={d.best ? String(r1(d.best.e1rm)) : "—"} unit="kg" hint={e1Delta !== null ? `${e1Delta >= 0 ? "+" : "−"}${Math.abs(r1(e1Delta))} kg over this range` : "Epley formula"} />
            <StatTile label="PR sessions" value={String(prCount)} hint="in this range" />
            <StatTile label="Sessions" value={String(d.rows.length)} hint="in this range" />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard title="Top-set weight" subtitle="Heaviest set each session · accent dots are PRs">
              <SeriesLineChart label={`${exercise.name} top-set weight over time`} name="Top set" unit="kg" data={d.rows.map((r) => ({ t: t(r.startedAt), v: r.topWeight, pr: r.hasPr }))} />
            </ChartCard>
            <ChartCard title="Estimated 1RM" subtitle="Best Epley estimate each session">
              <SeriesLineChart label={`${exercise.name} estimated 1RM over time`} name="Est. 1RM" unit="kg" data={d.rows.map((r) => ({ t: t(r.startedAt), v: r1(r.bestE1rm), pr: r.hasPr }))} />
            </ChartCard>
            <ChartCard title="Volume per session" subtitle="Total weight × reps">
              <ColumnChart
                label={`${exercise.name} volume per session`}
                name="Volume" unit="kg"
                formatY={(n) => (n >= 1000 ? `${r1(n / 1000)}K` : String(n))}
                data={d.rows.map((r) => ({ key: r.sessionId, label: format(new Date(r.startedAt), "d MMM"), v: Math.round(r.volume), title: format(new Date(r.startedAt), "EEE d MMM yyyy") }))}
              />
            </ChartCard>
            <ChartCard
              title="Reps at a given weight"
              subtitle="Most reps in one set at that weight"
              right={
                <label className="flex items-center gap-2 text-xs text-muted">
                  Weight
                  <select value={weight} onChange={(e) => setPickedWeight(Number(e.target.value))} className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm text-text">
                    {d.weights.map((w) => <option key={w} value={w}>{fmtWeight(w)} kg</option>)}
                  </select>
                </label>
              }
            >
              <SeriesLineChart label={`${exercise.name} reps at ${fmtWeight(weight)} kilograms`} name={`Reps @ ${fmtWeight(weight)} kg`} integerY data={reps.map((p) => ({ t: t(p.startedAt), v: p.reps }))} />
            </ChartCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <section className="self-start rounded-2xl border border-border bg-surface p-4">
              <h3 className="mb-1 text-sm font-semibold">Best sets</h3>
              <p className="mb-3 text-xs text-muted">Heaviest weight for at least N reps, all time</p>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted"><tr><th className="pb-2 font-medium">Reps</th><th className="pb-2 text-right font-medium">Weight</th><th className="pb-2 text-right font-medium">e1RM</th><th className="pb-2 text-right font-medium">Date</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {d.bestSets.map((b) => (
                    <tr key={b.reps}><td className="py-2">{b.reps}+</td><td className="py-2 text-right font-medium">{fmtWeight(b.weight)} kg</td><td className="py-2 text-right text-muted">{r1(b.e1rm)}</td><td className="py-2 text-right text-muted">{fmtDay(b.startedAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="mb-3 text-sm font-semibold">Sessions</h3>
              <div className="max-h-[420px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Sets</th><th className="whitespace-nowrap pb-2 pl-4 text-right font-medium">Top set</th><th className="pb-2 pl-4 text-right font-medium">Volume</th><th className="pb-2 pl-4 text-right font-medium" title="Total weight × reps vs the previous session">vs prev</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {[...d.rows].reverse().map((r) => (
                      <tr key={r.sessionId}>
                        <td className="whitespace-nowrap py-2 pr-3"><span className="flex items-center gap-2">{fmtDay(r.startedAt)}{r.hasPr && <PRBadge />}</span></td>
                        <td className="py-2 pr-3 text-muted">{fmtSets(r.sets)}</td>
                        <td className="whitespace-nowrap py-2 pl-4 text-right font-medium">{fmtWeight(r.topWeight)}×{r.topReps}</td>
                        <td className="whitespace-nowrap py-2 pl-4 text-right text-muted">{Math.round(r.volume).toLocaleString("en-US")}</td>
                        <td className="whitespace-nowrap py-2 pl-4 text-right">
                          {r.compare?.verdict === "growth" && <span className="inline-flex items-center gap-1" style={{ color: "var(--good)" }}><ArrowUp className="size-4" aria-hidden />+{r1((r.compare.pct ?? 0) * 100)}%</span>}
                          {r.compare?.verdict === "down" && <span className="inline-flex items-center gap-1" style={{ color: "var(--serious)" }}><ArrowDown className="size-4" aria-hidden />−{Math.abs(r1((r.compare.pct ?? 0) * 100))}%</span>}
                          {r.compare?.verdict === "same" && <span className="inline-flex items-center gap-1 text-muted"><Equal className="size-4" aria-hidden />same</span>}
                          {r.compare && r.compare.verdict === null && <span className="text-muted">—</span>}
                          {r.compare === null && <span className="text-muted">first</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
