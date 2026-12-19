"use client";
import { differenceInCalendarDays, startOfDay, subWeeks } from "date-fns";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChartCard } from "@/components/charts/chart-card";
import { ColumnChart } from "@/components/charts/column-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { PRBadge } from "@/components/shared/pr-badge";
import { Segmented } from "@/components/shared/segmented";
import { StatTile } from "@/components/shared/stat-tile";
import { RANGES, consistencyHeatmap, dashboardSummary, rangeStart, recentPrs, splitAdherence, type Range } from "@/lib/analytics";
import { useExercises, useSessions, useSetFacts, useSplits } from "@/lib/db/hooks";
import { fmtDay, fmtWeight } from "@/lib/format";
import { Heatmap } from "./heatmap";

const RANGE_TEXT: Record<Range, string> = { "4w": "last 4 weeks", "12w": "last 12 weeks", "6m": "last 6 months", "1y": "last year", all: "all time" };

export function Dashboard() {
  const [range, setRange] = useState<Range>("12w");
  const sessions = useSessions();
  const facts = useSetFacts();
  const splits = useSplits();
  const exercises = useExercises();
  const now = useMemo(() => new Date(), []);

  const view = useMemo(() => {
    if (!sessions || !facts || !splits || !exercises) return null;
    const earliest = sessions.length ? new Date(sessions[sessions.length - 1].startedAt) : subWeeks(now, 12);
    const from = rangeStart(range, now) ?? startOfDay(earliest);
    const active = splits.find((s) => s.isActive);
    const dayIds = new Set(active?.days.map((d) => d.id) ?? []);
    const weeks = splitAdherence(sessions, active, dayIds, from, now);
    const past = weeks.filter((w) => !w.current);
    const planned = past.reduce((a, w) => a + w.planned, 0);
    const done = past.reduce((a, w) => a + Math.min(w.completed, w.planned), 0);
    return {
      from,
      active,
      summary: dashboardSummary(facts, sessions, from, now),
      heat: consistencyHeatmap(sessions, facts, from, now),
      weeks,
      adherence: planned ? Math.round((done / planned) * 100) : null,
      planned, done,
      prs: recentPrs(facts, from, 8),
      exName: new Map(exercises.map((e) => [e.id, e.name])),
    };
  }, [sessions, facts, splits, exercises, range, now]);

  if (!view) return <div className="p-8 text-sm text-muted" role="status">Loading dashboard…</div>;
  const { summary, heat, weeks, active } = view;
  const weeksSpan = Math.max(1, Math.round(differenceInCalendarDays(now, view.from) / 7));

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted">Your training, {RANGE_TEXT[range]}.</p>
        </div>
        <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
      </header>

      {summary.sessions === 0 ? (
        <EmptyState icon="history" title="No sessions in this range" body="Log a workout on your phone and it shows up here within seconds." />
      ) : (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatTile label="Sessions" value={String(summary.sessions)} hint={`${(summary.sessions / weeksSpan).toFixed(1)} per week`} />
            <StatTile label="Total volume" value={summary.volume >= 10_000 ? (summary.volume / 1000).toFixed(1) : Math.round(summary.volume).toLocaleString("en-US")} unit={summary.volume >= 10_000 ? "t" : "kg"} hint="weight × reps" />
            <StatTile label="PRs hit" value={String(summary.prs)} hint="new e1RM or weight records" />
            <StatTile label="Current streak" value={String(summary.streakWeeks)} unit={summary.streakWeeks === 1 ? "week" : "weeks"} hint="weeks in a row with a session" />
          </section>

          <ChartCard title="Consistency" subtitle="One square per day. Darker = more volume.">
            <Heatmap days={heat.days} maxVolume={heat.maxVolume} now={now} />
          </ChartCard>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <ChartCard
              title="Adherence"
              subtitle={active ? `Sessions per week on ${active.name}` : "No active split"}
              right={view.adherence !== null && <p className="fig text-right text-2xl font-semibold leading-none">{view.adherence}%<span className="block pt-1 text-xs font-normal text-muted">{view.done} of {view.planned} planned</span></p>}
            >
              {active ? (
                <ColumnChart
                  label={`Sessions per week against a target of ${active.targetDaysPerWeek}`}
                  name="Sessions"
                  data={weeks.map((w) => ({ key: w.label, label: w.label, v: w.completed, title: `Week of ${w.label}${w.current ? " (in progress)" : ""}` }))}
                  target={{ value: active.targetDaysPerWeek, label: `Target ${active.targetDaysPerWeek}/wk` }}
                />
              ) : (
                <EmptyState icon="dumbbell" title="No active split" body="Choose a split to track planned vs completed sessions." action={{ label: "Choose a split", href: "/splits" }} className="border-0" />
              )}
            </ChartCard>

            <ChartCard title="Recent PRs" subtitle="Strictly better than every earlier set">
              {view.prs.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No PRs in this range yet.</p>
              ) : (
                <ol className="relative ml-2 border-l border-border">
                  {view.prs.map((p) => (
                    <li key={`${p.sessionId}:${p.exerciseId}`} className="relative pb-4 pl-5 last:pb-0">
                      <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-accent" aria-hidden />
                      <p className="flex items-center gap-2 text-sm">
                        <Link href={`/exercises?id=${p.exerciseId}`} className="font-medium hover:underline">{view.exName.get(p.exerciseId)}</Link>
                        <PRBadge label={p.type === "e1rm" ? "e1RM" : "Weight"} />
                      </p>
                      <p className="text-xs text-muted">{fmtWeight(p.weight)} × {p.reps} · e1RM {fmtWeight(Math.round(p.e1rm * 10) / 10)} · {fmtDay(p.startedAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
