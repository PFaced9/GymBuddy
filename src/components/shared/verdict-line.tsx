import { VerdictBadge } from "@/components/shared/verdict-badge";
import type { ExerciseComparison } from "@/lib/domain/compare";
import { fmtPct, fmtSignedKg } from "@/lib/format";

/** One exercise's finished verdict: badge + kg and percent change, or why there isn't one. */
export function VerdictLine({ compare }: { compare: ExerciseComparison | null }) {
  if (!compare) return <span className="text-xs text-muted">First time</span>;
  if (compare.verdict === null || compare.pct === null) return <span className="text-xs text-muted">Not scored</span>;
  return <VerdictBadge verdict={compare.verdict} detail={`${fmtSignedKg(compare.delta)} · ${fmtPct(compare.pct)}`} />;
}
