"use client";
import dynamic from "next/dynamic";
import { NextUp } from "@/features/logging/next-up";
import { useIsDesktop } from "@/lib/use-media";

// Recharts stays out of the phone bundle: the dashboard only loads on >=1024px.
const Dashboard = dynamic(() => import("@/features/dashboard/dashboard").then((m) => m.Dashboard), {
  ssr: false,
  loading: () => <div className="p-8 text-sm text-muted" role="status">Loading dashboard…</div>,
});

export default function HomePage() {
  const desktop = useIsDesktop();
  if (desktop === null) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;
  return desktop ? <Dashboard /> : <NextUp />;
}
