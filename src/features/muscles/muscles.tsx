"use client";
import { format } from "date-fns";
import { TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts";
import { ChartCard, Legend } from "@/components/charts/chart-card";
import { TipBox } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/shared/empty-state";
import { Segmented } from "@/components/shared/segmented";
import { RANGES, rangeStart, weeklyMuscleVolume, type MuscleWeek, type Range } from "@/lib/analytics";
import { useSetFacts } from "@/lib/db/hooks";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/types";

/**
 * The stacked chart uses 8 series (the categorical cap). Biceps+triceps and hamstrings+glutes are
 * merged for the chart only; the floor list below keeps all 10 muscle groups. Slot i -> --series-i, fixed.
 */
const CHART_GROUPS: readonly { key: string; name: string; members: readonly MuscleGroup[] }[] = [
  { key: "chest", name: "Chest", members: ["chest"] },
  { key: "back", name: "Back", members: ["back"] },
  { key: "shoulders", name: "Shoulders", members: ["shoulders"] },
  { key: "arms", name: "Arms", members: ["biceps", "triceps"] },
  { key: "quads", name: "Quads", members: ["quads"] },
  { key: "posterior", name: "Hamstrings & glutes", members: ["hamstrings", "glutes"] },
  { key: "calves", name: "Calves", members: ["calves"] },
  { key: "core", name: "Core", members: ["core"] },
];
const color = (i: number) => `var(--series-${i + 1})`;
const FLOOR = 10;

type Metric = "sets" | "volume";
type Row = { label: string; title: string } & Record<string, number | string>;

function toRows(weeks: readonly MuscleWeek[], metric: Metric): Row[] {
  return weeks.map((w) => {
    const row: Row = { label: w.label, title: `Week of ${format(w.weekStart, "d MMM")}` };
    for (const g of CHART_GROUPS) row[g.key] = Math.round(g.members.reduce((a, m) => a + (w[metric][m] ?? 0), 0));
    return row;
  });
}

export function Muscles() {
  const [range, setRange] = useState<Range>("12w");
  const [metric, setMetric] = useState<Metric>("sets");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [which, setWhich] = useState<"this" | "last">("this");
  const facts = useSetFacts();
  const now = useMemo(() => new Date(), []);

  const weeks = useMemo(() => {
    if (!facts) return null;
    const from = rangeStart(range, now) ?? (facts.length ? new Date(facts.reduce((a, f) => (f.startedAt < a ? f.startedAt : a), facts[0].startedAt)) : now);
    return weeklyMuscleVolume(facts, from, now);
  }, [facts, range, now]);

  if (!weeks) return <div className="p-8 text-sm text-muted" role="status">Loading…</div>;
  const rows = toRows(weeks, metric);
  const unit = metric === "sets" ? "sets" : "kg";
  const target = weeks[which === "this" ? weeks.length - 1 : weeks.length - 2];
  const perMuscle = MUSCLE_GROUPS.map((m) => ({ m, sets: target?.sets[m] ?? 0 })).sort((a, b) => b.sets - a.sets);
  const scale = Math.max(FLOOR * 1.5, ...perMuscle.map((p) => p.sets));
  const hasData = weeks.some((w) => Object.keys(w.sets).length > 0);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 p-4 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Muscle groups</h1>
          <p className="text-sm text-muted">Weekly training load per muscle, to spot what is falling behind.</p>
        </div>
        <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
      </header>

      {!hasData ? (
        <EmptyState icon="history" title="No sets in this range" body="Log some workouts to see your weekly load per muscle group." />
      ) : (
        <>
          <ChartCard
            title={metric === "sets" ? "Weekly sets" : "Weekly volume"}
            subtitle="Stacked by muscle group, Monday-based weeks"
            right={
              <div className="flex gap-2">
                <Segmented label="Metric" value={metric} onChange={setMetric} options={[{ key: "sets", label: "Sets" }, { key: "volume", label: "Volume" }]} />
                <Segmented label="View" value={view} onChange={setView} options={[{ key: "chart", label: "Chart" }, { key: "table", label: "Table" }]} />
              </div>
            }
          >
            {view === "chart" ? (
              <>
                <div role="img" aria-label={`Weekly ${metric} per muscle group, stacked`} style={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickMargin={8} minTickGap={16} />
                      <YAxis width={48} allowDecimals={false} tickFormatter={(n: number) => (n >= 1000 ? `${n / 1000}K` : String(n))} />
                      <Tooltip
                        cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
                        content={(tp: TooltipContentProps) => {
                          const row = tp.payload?.[0]?.payload as Row | undefined;
                          if (!tp.active || !row) return null;
                          const parts = CHART_GROUPS.map((g, i) => ({ name: g.name, color: color(i), n: Number(row[g.key]) })).filter((p) => p.n > 0).reverse();
                          const total = parts.reduce((a, p) => a + p.n, 0);
                          return <TipBox title={`${String(row.title)} · ${total.toLocaleString("en-US")} ${unit}`} rows={parts.map((p) => ({ name: p.name, color: p.color, value: `${p.n.toLocaleString("en-US")} ${unit}` }))} />;
                        }}
                      />
                      {CHART_GROUPS.map((g, i) => (
                        <Bar
                          key={g.key}
                          dataKey={g.key}
                          stackId="load"
                          fill={color(i)}
                          stroke="var(--surface)"
                          strokeWidth={2}
                          maxBarSize={24}
                          radius={i === CHART_GROUPS.length - 1 ? [4, 4, 0, 0] : 0}
                          isAnimationActive={false}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3"><Legend items={CHART_GROUPS.map((g, i) => ({ name: g.name, color: color(i) }))} /></div>
              </>
            ) : (
              <div className="max-h-[340px] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
                    <tr><th className="pb-2 font-medium">Week of</th>{CHART_GROUPS.map((g) => <th key={g.key} className="pb-2 text-right font-medium">{g.name}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[...rows].reverse().map((r) => (
                      <tr key={String(r.label)}><td className="py-1.5">{String(r.label)}</td>{CHART_GROUPS.map((g) => <td key={g.key} className="py-1.5 text-right text-muted">{Number(r[g.key]).toLocaleString("en-US")}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>

          <ChartCard
            title={`Sets per muscle · ${which === "this" ? "this week" : "last week"}`}
            subtitle={`Guide: aim for ${FLOOR}+ hard sets per muscle per week${which === "this" ? " (this week is still in progress)" : ""}`}
            right={<Segmented label="Week" value={which} onChange={setWhich} options={[{ key: "this", label: "This week" }, { key: "last", label: "Last week" }]} />}
          >
            <ul className="flex flex-col gap-2">
              {perMuscle.map(({ m, sets }) => {
                const short = FLOOR - sets;
                return (
                  <li key={m} className="grid grid-cols-[7rem_minmax(0,1fr)_9rem] items-center gap-3 text-sm">
                    <span className="capitalize">{m}</span>
                    <div className="relative h-6" role="img" aria-label={`${m}: ${sets} sets, floor ${FLOOR}`}>
                      <div className="absolute inset-y-1.5 left-0 right-0 rounded-full bg-surface-2" />
                      <div className="absolute inset-y-1.5 left-0 rounded-full" style={{ width: `${(sets / scale) * 100}%`, background: "var(--series-1)" }} />
                      <div className="absolute inset-y-0 w-px bg-muted" style={{ left: `${(FLOOR / scale) * 100}%` }} aria-hidden />
                    </div>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      <span className="fig w-6 text-right text-sm font-semibold text-text">{sets}</span>
                      {short > 0 ? <><TriangleAlert className="size-3.5" style={{ color: "var(--serious)" }} aria-hidden />{short} below floor</> : "on target"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </ChartCard>
        </>
      )}
    </div>
  );
}
