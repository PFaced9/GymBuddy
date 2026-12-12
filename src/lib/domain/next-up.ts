export interface DayRef {
  id: string;
  position: number;
}
export interface FinishedSessionRef {
  splitDayId: string | null;
  startedAt: string;
}

/**
 * The split day to suggest next: the day after the most recent FINISHED session
 * that belonged to this split, wrapping around. Falls back to the first day when
 * there is no history (or the last day was removed from the split).
 */
export function nextUpDayId(
  days: readonly DayRef[],
  finishedSessions: readonly FinishedSessionRef[],
): string | null {
  const ordered = [...days].sort((a, b) => a.position - b.position);
  if (ordered.length === 0) return null;
  const dayIds = new Set(ordered.map((d) => d.id));
  const last = finishedSessions
    .filter((s) => s.splitDayId !== null && dayIds.has(s.splitDayId))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (!last) return ordered[0].id;
  const idx = ordered.findIndex((d) => d.id === last.splitDayId);
  return ordered[(idx + 1) % ordered.length].id;
}
