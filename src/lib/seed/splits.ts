export interface StarterDay {
  name: string;
  exercises: readonly { name: string; sets: number; reps: number }[];
}
export interface StarterSplit {
  key: string;
  name: string;
  targetDaysPerWeek: number;
  days: readonly StarterDay[];
}

export const STARTER_SPLITS: readonly StarterSplit[] = [
  {
    key: "ppl",
    name: "Push / Pull / Legs",
    targetDaysPerWeek: 3,
    days: [
      { name: "Push", exercises: [
        { name: "Barbell Bench Press", sets: 4, reps: 8 },
        { name: "Overhead Press", sets: 3, reps: 8 },
        { name: "Incline Dumbbell Press", sets: 3, reps: 10 },
        { name: "Lateral Raise", sets: 3, reps: 12 },
        { name: "Triceps Pushdown", sets: 3, reps: 12 },
        { name: "Overhead Triceps Extension", sets: 3, reps: 12 },
      ] },
      { name: "Pull", exercises: [
        { name: "Barbell Row", sets: 4, reps: 8 },
        { name: "Lat Pulldown", sets: 3, reps: 10 },
        { name: "Seated Cable Row", sets: 3, reps: 10 },
        { name: "Face Pull", sets: 3, reps: 15 },
        { name: "Barbell Curl", sets: 3, reps: 10 },
        { name: "Hammer Curl", sets: 3, reps: 12 },
      ] },
      { name: "Legs", exercises: [
        { name: "Back Squat", sets: 4, reps: 6 },
        { name: "Romanian Deadlift", sets: 3, reps: 8 },
        { name: "Leg Press", sets: 3, reps: 10 },
        { name: "Lying Leg Curl", sets: 3, reps: 12 },
        { name: "Standing Calf Raise", sets: 4, reps: 12 },
        { name: "Cable Crunch", sets: 3, reps: 12 },
      ] },
    ],
  },
  {
    key: "upper-lower",
    name: "Upper / Lower",
    targetDaysPerWeek: 4,
    days: [
      { name: "Upper", exercises: [
        { name: "Barbell Bench Press", sets: 4, reps: 8 },
        { name: "Barbell Row", sets: 4, reps: 8 },
        { name: "Overhead Press", sets: 3, reps: 8 },
        { name: "Lat Pulldown", sets: 3, reps: 10 },
        { name: "Barbell Curl", sets: 3, reps: 12 },
        { name: "Triceps Pushdown", sets: 3, reps: 12 },
      ] },
      { name: "Lower", exercises: [
        { name: "Back Squat", sets: 4, reps: 6 },
        { name: "Romanian Deadlift", sets: 3, reps: 8 },
        { name: "Leg Press", sets: 3, reps: 10 },
        { name: "Seated Leg Curl", sets: 3, reps: 12 },
        { name: "Standing Calf Raise", sets: 4, reps: 12 },
        { name: "Hanging Leg Raise", sets: 3, reps: 12 },
      ] },
    ],
  },
  {
    key: "full-body",
    name: "Full Body",
    targetDaysPerWeek: 3,
    days: [
      { name: "Full Body A", exercises: [
        { name: "Back Squat", sets: 3, reps: 6 },
        { name: "Barbell Bench Press", sets: 3, reps: 8 },
        { name: "Barbell Row", sets: 3, reps: 8 },
        { name: "Lateral Raise", sets: 2, reps: 12 },
        { name: "Dumbbell Curl", sets: 2, reps: 12 },
      ] },
      { name: "Full Body B", exercises: [
        { name: "Deadlift", sets: 3, reps: 5 },
        { name: "Overhead Press", sets: 3, reps: 8 },
        { name: "Lat Pulldown", sets: 3, reps: 10 },
        { name: "Leg Press", sets: 3, reps: 10 },
        { name: "Triceps Pushdown", sets: 2, reps: 12 },
      ] },
    ],
  },
];
