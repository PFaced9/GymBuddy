"use client";
import { Check } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { setActiveSplit } from "@/lib/db/actions";
import { useSplits } from "@/lib/db/hooks";

/** Read-only view for now: browse splits and choose the active one. The drag-and-drop editor is its own milestone. */
export function SplitsView() {
  const splits = useSplits();
  if (!splits) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;
  if (splits.length === 0) return <div className="p-6"><EmptyState icon="dumbbell" title="No splits yet" body="Create a split to get a rotating “Next up” workout." /></div>;
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 p-4 lg:p-8">
      <header>
        <h1 className="text-2xl font-semibold">Splits</h1>
        <p className="text-sm text-muted">Your active split drives “Next up” on your phone and the adherence chart. Editing and drag-and-drop reorder are coming next.</p>
      </header>
      {splits.map((s) => (
        <section key={s.id} className="rounded-2xl border border-border bg-surface p-5" aria-label={s.name}>
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">{s.name}{s.isActive && <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-fg"><Check className="size-3" aria-hidden />Active</span>}</h2>
              <p className="text-sm text-muted">{s.days.length} days · target {s.targetDaysPerWeek} sessions per week</p>
            </div>
            {!s.isActive && <button type="button" onClick={() => void setActiveSplit(s.id)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2">Set active</button>}
          </header>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {s.days.map((d) => (
              <div key={d.id} className="rounded-xl bg-surface-2 p-4">
                <h3 className="mb-2 text-sm font-semibold">{d.name}</h3>
                <ol className="flex flex-col gap-1 text-sm">
                  {d.exercises.map((e) => (
                    <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{e.exercise?.name}</span><span className="shrink-0 text-muted">{e.targetSets}×{e.targetReps}</span></li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
