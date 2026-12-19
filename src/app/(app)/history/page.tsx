"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { HistoryView } from "@/features/history/history-view";
import { SessionDetail } from "@/features/history/session-detail";

/** /history lists workouts; /history?id=… opens one. Query params (not /history/[id]) keep the app statically exportable. */
function History() {
  const id = useSearchParams().get("id");
  return id ? <SessionDetail sessionId={id} /> : <HistoryView />;
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-muted" role="status">Loading…</div>}>
      <History />
    </Suspense>
  );
}
