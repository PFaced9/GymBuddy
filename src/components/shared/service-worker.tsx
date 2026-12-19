"use client";
import { useEffect } from "react";

/** Registers the offline service worker. Production only: in dev it would cache stale chunks and fight hot reload. */
export function ServiceWorker() {
  useEffect(() => {
    // The Android app bundles every file itself, so it needs no service worker.
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_NATIVE === "1" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => { /* insecure origin or blocked: app still works online */ });
  }, []);
  return null;
}
