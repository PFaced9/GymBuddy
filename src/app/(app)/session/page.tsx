"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ActiveSession } from "@/features/logging/active-session";

/**
 * The workout lives at /session?id=… (not /session/[id]) so one static page can be cached by the service
 * worker and opened offline for any workout id.
 */
function Workout() {
  const id = useSearchParams().get("id");
  if (!id) {
    return <div className="grid min-h-dvh place-items-center p-6"><EmptyState icon="alert" title="No workout selected" action={{ label: "Back to home", href: "/" }} /></div>;
  }
  return <ActiveSession sessionId={id} />;
}

export default function SessionPage() {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center" role="status"><span className="text-sm text-muted">Loading workout…</span></div>}>
      <Workout />
    </Suspense>
  );
}
