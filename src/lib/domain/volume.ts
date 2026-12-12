export interface WeightReps {
  weight: number;
  reps: number;
}
export const setVolume = (s: WeightReps): number => s.weight * s.reps;
export const totalVolume = (sets: readonly WeightReps[]): number =>
  sets.reduce((sum, s) => sum + setVolume(s), 0);
