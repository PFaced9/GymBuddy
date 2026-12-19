"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ExercisesScreen } from "@/features/progression/exercises-screen";

/** /exercises lists them; /exercises?id=… opens one. Query params (not /exercises/[id]) keep the app statically exportable. */
function Exercises() {
  return <ExercisesScreen selectedId={useSearchParams().get("id") ?? undefined} />;
}

export default function ExercisesPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-muted" role="status">Loading…</div>}>
      <Exercises />
    </Suspense>
  );
}
