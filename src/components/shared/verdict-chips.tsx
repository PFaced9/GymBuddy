import { comparisonChips } from "@/lib/comparison-chips";
import type { ExerciseComparison } from "@/lib/domain/compare";

/** Finished-workout secondary changes (top weight, e1RM, set count) shown under a verdict. Renders nothing when there are none. */
export function VerdictChips({ compare }: { compare: ExerciseComparison | null }) {
  const chips = compare ? comparisonChips(compare, "final") : [];
  if (chips.length === 0) return null;
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-muted" aria-label="Other changes since last session">
      {chips.map((c) => <li key={c} className="rounded-full bg-bg px-2 py-0.5">{c}</li>)}
    </ul>
  );
}
