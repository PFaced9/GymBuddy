import type { Exercise, MuscleGroup } from "@/lib/types";
import { deterministicUuid } from "./ids";

/** base = typical starting working weight (kg), inc = smallest sensible jump, heavy = low-rep compound. */
interface SeedExercise {
  name: string;
  muscleGroup: MuscleGroup;
  base: number;
  inc: number;
  heavy?: boolean;
}

export const SEED_EXERCISE_DEFS: readonly SeedExercise[] = [
  // chest
  { name: "Barbell Bench Press", muscleGroup: "chest", base: 60, inc: 2.5, heavy: true },
  { name: "Incline Dumbbell Press", muscleGroup: "chest", base: 22, inc: 2, },
  { name: "Machine Chest Press", muscleGroup: "chest", base: 45, inc: 2.5 },
  { name: "Cable Fly", muscleGroup: "chest", base: 12, inc: 2.5 },
  { name: "Dumbbell Bench Press", muscleGroup: "chest", base: 26, inc: 2 },
  // shoulders
  { name: "Overhead Press", muscleGroup: "shoulders", base: 37.5, inc: 2.5, heavy: true },
  { name: "Seated Dumbbell Press", muscleGroup: "shoulders", base: 18, inc: 2 },
  { name: "Lateral Raise", muscleGroup: "shoulders", base: 8, inc: 1 },
  { name: "Rear Delt Fly", muscleGroup: "shoulders", base: 8, inc: 1 },
  { name: "Face Pull", muscleGroup: "shoulders", base: 20, inc: 2.5 },
  // triceps
  { name: "Triceps Pushdown", muscleGroup: "triceps", base: 25, inc: 2.5 },
  { name: "Overhead Triceps Extension", muscleGroup: "triceps", base: 20, inc: 2.5 },
  { name: "Skull Crusher", muscleGroup: "triceps", base: 25, inc: 2.5 },
  { name: "Close-Grip Bench Press", muscleGroup: "triceps", base: 50, inc: 2.5, heavy: true },
  // back
  { name: "Barbell Row", muscleGroup: "back", base: 60, inc: 2.5, heavy: true },
  { name: "Lat Pulldown", muscleGroup: "back", base: 50, inc: 2.5 },
  { name: "Seated Cable Row", muscleGroup: "back", base: 50, inc: 2.5 },
  { name: "Pull-Up", muscleGroup: "back", base: 0, inc: 2.5 },
  { name: "One-Arm Dumbbell Row", muscleGroup: "back", base: 28, inc: 2 },
  { name: "T-Bar Row", muscleGroup: "back", base: 40, inc: 2.5 },
  { name: "Deadlift", muscleGroup: "back", base: 100, inc: 5, heavy: true },
  // biceps
  { name: "Barbell Curl", muscleGroup: "biceps", base: 30, inc: 2.5 },
  { name: "Dumbbell Curl", muscleGroup: "biceps", base: 12, inc: 2 },
  { name: "Hammer Curl", muscleGroup: "biceps", base: 14, inc: 2 },
  { name: "Preacher Curl", muscleGroup: "biceps", base: 25, inc: 2.5 },
  // quads
  { name: "Back Squat", muscleGroup: "quads", base: 80, inc: 5, heavy: true },
  { name: "Leg Press", muscleGroup: "quads", base: 140, inc: 10 },
  { name: "Leg Extension", muscleGroup: "quads", base: 40, inc: 2.5 },
  { name: "Bulgarian Split Squat", muscleGroup: "quads", base: 16, inc: 2 },
  { name: "Hack Squat", muscleGroup: "quads", base: 60, inc: 5 },
  // hamstrings
  { name: "Romanian Deadlift", muscleGroup: "hamstrings", base: 70, inc: 5, heavy: true },
  { name: "Lying Leg Curl", muscleGroup: "hamstrings", base: 35, inc: 2.5 },
  { name: "Seated Leg Curl", muscleGroup: "hamstrings", base: 40, inc: 2.5 },
  // glutes
  { name: "Hip Thrust", muscleGroup: "glutes", base: 80, inc: 5 },
  { name: "Cable Kickback", muscleGroup: "glutes", base: 15, inc: 2.5 },
  // calves
  { name: "Standing Calf Raise", muscleGroup: "calves", base: 60, inc: 5 },
  { name: "Seated Calf Raise", muscleGroup: "calves", base: 35, inc: 2.5 },
  // core
  { name: "Cable Crunch", muscleGroup: "core", base: 35, inc: 2.5 },
  { name: "Hanging Leg Raise", muscleGroup: "core", base: 0, inc: 2.5 },
  { name: "Ab Wheel Rollout", muscleGroup: "core", base: 0, inc: 2.5 },
];

export const exerciseId = (name: string): string => deterministicUuid(`exercise:${name}`);

export const SEED_EXERCISES: readonly Exercise[] = SEED_EXERCISE_DEFS.map((d) => ({
  id: exerciseId(d.name),
  ownerId: null,
  name: d.name,
  muscleGroup: d.muscleGroup,
}));
