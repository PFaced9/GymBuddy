"use client";
import { useRef, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * The current time, captured once per mount on the client. Returns null during prerender/hydration so
 * a build-time timestamp is never frozen into the static shell. Callers render their loading state on null.
 */
export function useNow(): Date | null {
  const ref = useRef<Date | null>(null);
  return useSyncExternalStore<Date | null>(noopSubscribe, () => (ref.current ??= new Date()), () => null);
}
