"use client";
import { EmptyState } from "@/components/shared/empty-state";
import { exerciseMovers, splitDayProgress, weeklyProgress } from "@/lib/analytics/progress";
import { useExercises, useSessions, useSetFacts, useSplits } from "@/lib/db/hooks";
import { DayCards } from "./day-cards";
import { Movers } from "./movers";
import { WeekCard } from "./week-card";
import { WeekList } from "./week-list";

const heading = "mb-2 text-xs font-semibold uppercase tracking-wider text-muted";

/** After-the-gym view: the week, each split day and each exercise, all judged by weight x reps against the time before. */
export function ProgressView() {
  const sessions = useSessions();
  const facts = useSetFacts();
  const splits = useSplits();
  const exercises = useExercises();
  if (!sessions || !facts || !splits || !exercises) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;

  const now = new Date();
  const weeks = weeklyProgress(facts, sessions, now, 8);
  const active = splits.find((s) => s.isActive);
  const days = splitDayProgress(facts, sessions, active?.days ?? []);
  const movers = exerciseMovers(facts, sessions, now, 30);
  const names = new Map(exercises.map((e) => [e.id, e.name]));

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 p-4 lg:max-w-2xl lg:p-8">
      <header className="pt-1">
        <h1 className="text-3xl font-bold tracking-tight">Progress</h1>
        <p className="mt-0.5 text-sm text-muted">Weight × reps against the time before. Growth means more than 2% up.</p>
      </header>

      {facts.length === 0 ? (
        <EmptyState icon="history" title="Progress starts with your first workout" body="Finish one workout and this fills in: the week, each split day and each lift." action={{ label: "Go to Home", href: "/" }} />
      ) : (
        <>
          <WeekCard week={weeks[0]} />
          <section aria-label="Last 8 weeks">
            <h2 className={heading}>Last 8 weeks</h2>
            <WeekList weeks={weeks} />
          </section>
          <section aria-label="By split day">
            <h2 className={heading}>By split day{active ? ` · ${active.name}` : ""}</h2>
            <DayCards days={days} hasActiveSplit={!!active} />
          </section>
          <section aria-label="Exercises">
            <h2 className={heading}>Exercises · last 30 days</h2>
            <Movers {...movers} names={names} />
          </section>
        </>
      )}
    </div>
  );
}
