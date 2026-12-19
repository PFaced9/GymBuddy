"use client";
import { useCallback, useEffect, useState } from "react";
import { ensureSeeded, requestPersistence } from "@/lib/db/dexie";
import { EmptyState } from "./empty-state";

/** Opens the local database (and seeds demo data on first run) before any screen renders. */
export function DataGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const boot = useCallback(() => {
    setState("loading");
    ensureSeeded().then(() => { setState("ready"); void requestPersistence(); }, () => setState("error"));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time async boot of the local DB
  useEffect(() => { boot(); }, [boot]);

  if (state === "error") {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <EmptyState
          icon="alert"
          title="Can't open local storage"
          body="GymBuddy keeps your sets in this browser so logging works offline. Private browsing or a blocked-storage setting can prevent that."
          action={{ label: "Try again", onClick: boot }}
        />
      </div>
    );
  }
  // Children are always rendered (hidden until the DB is ready) so the static prerendered shell
  // includes every route segment; only the error state omits them, since their queries would throw.
  return (
    <>
      {state === "loading" && (
        <div className="grid min-h-[60dvh] place-items-center" role="status" aria-live="polite">
          <span className="text-sm text-muted">Loading your training…</span>
        </div>
      )}
      <div hidden={state !== "ready"}>{children}</div>
    </>
  );
}
