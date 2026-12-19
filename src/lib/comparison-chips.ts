import type { ExerciseComparison } from "./domain/compare";
import { fmtSignedKg } from "./format";

/**
 * The neutral "what else changed" chips for an exercise: top weight, best e1RM, set count. Zero changes are omitted.
 * "live" (workout still open) hides what only means "not done yet": nothing before the first tick, and fewer sets.
 * "final" (summary, history) shows every change so a trade-off behind a verdict is never hidden.
 */
export function comparisonChips(cmp: ExerciseComparison, mode: "live" | "final"): string[] {
  if (cmp.verdict === null) return [];
  const started = mode === "final" || cmp.currentTotal > 0;
  const sets = cmp.setCountDelta;
  const setChip =
    sets === 0 ? null
    : sets > 0 ? `+${sets} ${sets === 1 ? "set" : "sets"}`
    : mode === "final" ? `−${-sets} ${sets === -1 ? "set" : "sets"}`
    : null;
  return [
    started && cmp.topWeightDelta !== 0 ? `Top weight ${fmtSignedKg(cmp.topWeightDelta)}` : null,
    started && cmp.e1rmDelta !== 0 ? `e1RM ${fmtSignedKg(cmp.e1rmDelta)}` : null,
    setChip,
  ].filter((c): c is string => c !== null);
}
