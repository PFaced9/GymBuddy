"use client";
import dynamic from "next/dynamic";

const ProgressView = dynamic(() => import("@/features/progress/progress-view").then((m) => m.ProgressView), {
  ssr: false,
  loading: () => <div className="p-8 text-sm text-muted" role="status">Loading…</div>,
});

export default function ProgressPage() {
  return <ProgressView />;
}
