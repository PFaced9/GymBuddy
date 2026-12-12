import { format, startOfWeek, subWeeks } from "date-fns";

const weekKey = (d: Date): string =>
  format(startOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd");

/**
 * Consecutive Monday-based weeks with at least one session, counting back from
 * now. The current week never breaks the streak until it has ended: if it has
 * no session yet, counting starts from last week.
 */
export function currentStreakWeeks(sessionStarts: readonly Date[], now: Date): number {
  const weeks = new Set(sessionStarts.map(weekKey));
  let cursor = startOfWeek(now, { weekStartsOn: 1 });
  if (!weeks.has(weekKey(cursor))) cursor = subWeeks(cursor, 1);
  let streak = 0;
  while (weeks.has(weekKey(cursor))) {
    streak += 1;
    cursor = subWeeks(cursor, 1);
  }
  return streak;
}
