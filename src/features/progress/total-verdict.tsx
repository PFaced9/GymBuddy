import { VerdictBadge } from "@/components/shared/verdict-badge";
import type { TotalComparison } from "@/lib/domain/compare";
import { fmtPct, fmtSignedKg } from "@/lib/format";

/** Verdict badge for a total-vs-total comparison. `compact` keeps only the percent, for dense rows. */
export function TotalVerdict({ cmp, compact = false }: { cmp: TotalComparison; compact?: boolean }) {
  if (cmp.verdict === null || cmp.pct === null) return <span className="text-xs text-muted">Not scored</span>;
  return <VerdictBadge verdict={cmp.verdict} detail={compact ? fmtPct(cmp.pct) : `${fmtSignedKg(cmp.delta)} · ${fmtPct(cmp.pct)}`} />;
}
