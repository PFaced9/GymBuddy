/** Epley estimated one-rep max. A single rep is its own 1RM. */
export function e1rm(weight: number, reps: number): number {
  if (!(weight > 0) || !(reps >= 1)) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}
