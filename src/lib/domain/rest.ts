/** Longer than this between two sets is a break (phone, water, queue), not a rest worth recording. */
export const REST_CAP_SEC = 15 * 60;
export const DEFAULT_REST_SEC = 90;

/** Whole seconds rested before a set completed at `nowIso`, given when the previous set was completed. */
export function restTakenSec(prevCompletedAtIso: string | null, nowIso: string): number | null {
  if (!prevCompletedAtIso) return null;
  const sec = Math.round((new Date(nowIso).getTime() - new Date(prevCompletedAtIso).getTime()) / 1000);
  return sec >= 0 && sec <= REST_CAP_SEC ? sec : null;
}
