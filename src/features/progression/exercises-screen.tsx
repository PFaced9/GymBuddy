"use client";
import dynamic from "next/dynamic";
import { EmptyState } from "@/components/shared/empty-state";
import { useIsDesktop } from "@/lib/use-media";
import { ExerciseGlance } from "./exercise-glance";
import { ExerciseList } from "./exercise-list";

// Recharts stays out of the phone bundle: progression only loads on >=1024px.
const ExerciseProgression = dynamic(() => import("./exercise-progression").then((m) => m.ExerciseProgression), {
  ssr: false,
  loading: () => <div className="p-8 text-sm text-muted" role="status">Loading…</div>,
});

/** /exercises and /exercises/[id]. Phone: list OR light glance. Laptop: list on the left, full progression on the right. */
export function ExercisesScreen({ selectedId }: { selectedId?: string }) {
  const desktop = useIsDesktop();
  if (desktop === null) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;

  if (!desktop) {
    return selectedId ? (
      <ExerciseGlance exerciseId={selectedId} />
    ) : (
      <div className="mx-auto w-full max-w-md p-4">
        <h1 className="mb-3 text-2xl font-semibold">Exercises</h1>
        <ExerciseList />
      </div>
    );
  }
  return (
    <div className="grid min-h-dvh grid-cols-[22rem_minmax(0,1fr)]">
      <aside className="sticky top-0 flex h-dvh flex-col gap-3 overflow-hidden border-r border-border p-5">
        <h1 className="text-xl font-semibold">Exercises</h1>
        <ExerciseList selectedId={selectedId} compact />
      </aside>
      <div className="min-w-0 p-8">
        {selectedId ? <ExerciseProgression exerciseId={selectedId} /> : (
          <EmptyState icon="dumbbell" title="Pick an exercise" body="See its top-set weight, estimated 1RM, volume and PRs over time." className="mt-24" />
        )}
      </div>
    </div>
  );
}
