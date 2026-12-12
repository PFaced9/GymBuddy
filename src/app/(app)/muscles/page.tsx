"use client";
import dynamic from "next/dynamic";

const Muscles = dynamic(() => import("@/features/muscles/muscles").then((m) => m.Muscles), {
  ssr: false,
  loading: () => <div className="p-8 text-sm text-muted" role="status">Loading…</div>,
});

export default function MusclesPage() {
  return <Muscles />;
}
