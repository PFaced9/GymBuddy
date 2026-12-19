"use client";
import { format, startOfWeek } from "date-fns";
import { ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PRBadge } from "@/components/shared/pr-badge";
import { Sheet } from "@/components/shared/sheet";
import { StatTile } from "@/components/shared/stat-tile";
import { dashboardSummary, sessionSummaries } from "@/lib/analytics";
import { nextUpDayId } from "@/lib/domain/next-up";
import { startSession } from "@/lib/db/actions";
import { useSessions, useSetFacts, useSplits } from "@/lib/db/hooks";
import { fmtDay, fmtDuration, fmtVolume } from "@/lib/format";
import { DataNudge } from "./data-nudge";

/** Phone home: what to train next, one big Start, and a light weekly glance. */
export function NextUp() {
  const router = useRouter();
  const splits = useSplits();
  const sessions = useSessions();
  const facts = useSetFacts();
  const [pickOpen, setPickOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  if (!splits || !sessions || !facts) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;

  const now = new Date();
  const active = splits.find((s) => s.isActive);
  const open = sessions.find((s) => !s.endedAt);
  const nextId = active ? nextUpDayId(active.days, sessions.filter((s) => s.endedAt)) : null;
  const next = active?.days.find((d) => d.id === nextId);
  const dayName = new Map(splits.flatMap((s) => s.days.map((d) => [d.id, d.name] as const)));
  const summaries = sessionSummaries(facts);
  const week = dashboardSummary(facts, sessions, startOfWeek(now, { weekStartsOn: 1 }), now);
  const recent = sessions.filter((s) => s.endedAt).slice(0, 3);

  const start = async (dayId: string | null) => {
    if (starting) return;
    setStarting(true);
    const id = await startSession(dayId);
    router.push(`/session?id=${id}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <header>
        <p className="text-sm text-muted">{format(now, "EEEE d MMMM")}</p>
        <h1 className="text-2xl font-semibold">Ready to train</h1>
      </header>

      <DataNudge />

      {open && (
        <Link href={`/session?id=${open.id}`} className="flex min-h-16 items-center justify-between rounded-2xl border border-accent bg-accent/10 px-4">
          <span>
            <span className="block text-xs font-medium text-accent-text">Workout in progress</span>
            <span className="block font-semibold">{(open.splitDayId && dayName.get(open.splitDayId)) || "Workout"} · started {format(new Date(open.startedAt), "HH:mm")}</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold text-accent-text">Resume <ChevronRight className="size-4" aria-hidden /></span>
        </Link>
      )}

      {active && next ? (
        <section className="rounded-3xl border border-border bg-surface p-5" aria-label="Next workout">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Next up · {active.name}</p>
          <h2 className="mt-1 text-4xl font-bold leading-tight">{next.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {next.exercises.length} exercises · {next.exercises.reduce((a, e) => a + e.targetSets, 0)} sets
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {next.exercises.slice(0, 4).map((e) => (
              <li key={e.id} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted">{e.exercise?.name}</li>
            ))}
            {next.exercises.length > 4 && <li className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted">+{next.exercises.length - 4} more</li>}
          </ul>
          <button
            type="button"
            disabled={!!open || starting}
            onClick={() => void start(next.id)}
            className="mt-5 flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-lg font-bold text-accent-fg disabled:opacity-40"
          >
            <Play className="size-5 fill-current" aria-hidden /> Start {next.name}
          </button>
          {open && <p className="mt-2 text-center text-xs text-muted">Finish your current workout first.</p>}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={!!open || starting} onClick={() => setPickOpen(true)} className="min-h-12 rounded-xl border border-border text-sm font-medium disabled:opacity-40">Pick a different day</button>
            <button type="button" disabled={!!open || starting} onClick={() => void start(null)} className="min-h-12 rounded-xl border border-border text-sm font-medium disabled:opacity-40">Empty workout</button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-border bg-surface p-5" aria-label="Get started">
          <h2 className="text-2xl font-bold leading-tight">{splits.length === 0 ? "Set up your split" : "No active split"}</h2>
          <p className="mt-1 text-sm text-muted">
            {splits.length === 0
              ? "Add the days and exercises you train, and Home will always tell you what's next. Or log a workout right now."
              : "Choose which split to follow to get a “Next up” workout, or log a workout right now."}
          </p>
          <Link href="/splits" className="mt-4 flex min-h-14 w-full items-center justify-center rounded-2xl bg-accent text-base font-bold text-accent-fg">
            {splits.length === 0 ? "Build my split" : "Choose a split"}
          </Link>
          <button type="button" disabled={!!open || starting} onClick={() => void start(null)} className="mt-2 min-h-12 w-full rounded-xl border border-border text-sm font-medium disabled:opacity-40">Start an empty workout</button>
        </section>
      )}

      <section aria-label="This week" className="grid grid-cols-3 gap-2">
        <StatTile label="Sessions" value={String(week.sessions)} hint="this week" className="p-3" />
        <StatTile label="Volume" value={fmtVolume(week.volume).replace(" ", "")} hint="this week" className="p-3" />
        <StatTile label="PRs" value={String(week.prs)} hint="this week" className="p-3" />
      </section>

      <section aria-label="Recent workouts">
        <h2 className="mb-2 text-sm font-semibold text-muted">Recent</h2>
        {recent.length === 0 ? (
          <EmptyState icon="history" title="No workouts yet" body="Your finished sessions show up here." />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {recent.map((s) => {
              const sum = summaries.get(s.id);
              return (
                <li key={s.id}>
                  <Link href={`/history?id=${s.id}`} className="flex min-h-14 items-center justify-between px-4 py-2">
                    <span>
                      <span className="flex items-center gap-2 font-medium">{(s.splitDayId && dayName.get(s.splitDayId)) || "Workout"}{!!sum?.prs && <PRBadge label={String(sum.prs)} />}</span>
                      <span className="text-xs text-muted">{fmtDay(s.startedAt)} · {sum?.sets ?? 0} sets · {fmtVolume(sum?.volume ?? 0)} · {fmtDuration(s.startedAt, s.endedAt)}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Sheet open={pickOpen} onClose={() => setPickOpen(false)} title="Pick a day">
        <ul className="divide-y divide-border">
          {active?.days.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => void start(d.id)} className="flex min-h-14 w-full items-center justify-between py-2 text-left">
                <span>
                  <span className="block font-medium">{d.name}{d.id === nextId && <span className="ml-2 text-xs text-accent-text">next up</span>}</span>
                  <span className="text-xs text-muted">{d.exercises.length} exercises</span>
                </span>
                <ChevronRight className="size-4 text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}
