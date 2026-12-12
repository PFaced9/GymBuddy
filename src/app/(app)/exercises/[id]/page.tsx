"use client";
import { use } from "react";
import { ExercisesScreen } from "@/features/progression/exercises-screen";

export default function ExercisePage({ params }: PageProps<"/exercises/[id]">) {
  const { id } = use(params);
  return <ExercisesScreen selectedId={id} />;
}
