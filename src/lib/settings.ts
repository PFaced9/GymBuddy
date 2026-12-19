"use client";
import { useMemo, useSyncExternalStore } from "react";
import { DEFAULT_REST_SEC } from "@/lib/domain/rest";

export interface Settings {
  restSec: number; // default rest countdown after a set
  autoRest: boolean; // start the countdown when a set is ticked
  sound: boolean; // beep + vibrate when rest ends
}
const KEY = "gb-settings";
const DEFAULTS: Settings = { restSec: DEFAULT_REST_SEC, autoRest: true, sound: true };
const listeners = new Set<() => void>();

const read = (): string => {
  try { return window.localStorage.getItem(KEY) ?? ""; } catch { return ""; }
};
const parse = (raw: string): Settings => {
  try {
    const v = JSON.parse(raw || "{}") as Partial<Settings>;
    return {
      restSec: typeof v.restSec === "number" && v.restSec >= 15 && v.restSec <= 600 ? Math.round(v.restSec) : DEFAULTS.restSec,
      autoRest: typeof v.autoRest === "boolean" ? v.autoRest : DEFAULTS.autoRest,
      sound: typeof v.sound === "boolean" ? v.sound : DEFAULTS.sound,
    };
  } catch { return DEFAULTS; }
};

export function updateSettings(patch: Partial<Settings>): void {
  const next = { ...parse(read()), ...patch };
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: keep defaults */ }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

/** Raw string is the snapshot (stable between renders); parsed object is memoised from it. */
export function useSettings(): Settings {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => parse(raw), [raw]);
}
