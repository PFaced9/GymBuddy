import { Suspense } from "react";
import { CloudBackupSync } from "./cloud-backup-sync";
import { DataGate } from "./data-gate";
import { BottomNav, Sidebar } from "./nav";

/** Phone: bottom nav. Laptop (>=1024px): left sidebar. Pure CSS switch, so no layout flash. The nav is part of the static shell; only the main area waits for the local DB. */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={null}><Sidebar /></Suspense>
      <main className="pb-24 lg:pb-10 lg:pl-60"><DataGate>{children}</DataGate></main>
      <CloudBackupSync />
      <Suspense fallback={null}><BottomNav /></Suspense>
    </div>
  );
}
