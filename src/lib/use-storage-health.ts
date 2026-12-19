"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { readMode } from "@/lib/db/dexie";
import { useSessions } from "@/lib/db/hooks";
import { backupState, daysSince, isIos, needsInstall, readLastBackup, recordBackup, type BackupState, type KeyValueStore } from "@/lib/storage-health";

// localStorage can throw on access (private mode, blocked storage); the helpers catch inside getItem/setItem.
const ls: KeyValueStore = {
  getItem: (k) => window.localStorage.getItem(k),
  setItem: (k, v) => window.localStorage.setItem(k, v),
};

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

/** Call once a backup file has been handed to the user. */
export function markBackedUp(): void {
  recordBackup(ls, new Date());
  listeners.forEach((l) => l());
}

interface Env { ios: boolean; standalone: boolean; persisted: boolean | null }

export interface StorageHealth {
  ready: boolean;
  lastBackup: string | null;
  backup: BackupState;
  /** Whole days since the last backup; null if never. Computed after mount (the clock can't be read while prerendering). */
  backupAgeDays: number | null;
  /** iPhone/iPad still in a Safari tab: its data can be cleared after ~7 days unused. */
  installNeeded: boolean;
  /** Browser has promised not to evict this site's data under storage pressure (null = unknown). */
  persisted: boolean | null;
  workouts: number;
}

export function useStorageHealth(): StorageHealth {
  const sessions = useSessions();
  const mode = useSyncExternalStore(() => () => {}, readMode, () => "real" as const);
  const lastBackup = useSyncExternalStore(subscribe, () => readLastBackup(ls), () => null);
  const [env, setEnv] = useState<Env | null>(null);

  useEffect(() => {
    // Browser-only facts, read after mount so server and first client render match.
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const ios = isIos(navigator.userAgent, navigator.maxTouchPoints);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnv({ ios, standalone, persisted: null });
    void (async () => {
      try {
        const persisted = (await navigator.storage?.persisted?.()) ?? null;
        setEnv((e) => (e ? { ...e, persisted } : e));
      } catch { /* unsupported */ }
    })();
  }, []);

  // Demo data is fake, so it never needs backing up and never nags.
  const workouts = mode === "demo" ? 0 : (sessions?.filter((s) => s.endedAt).length ?? 0);
  const native = process.env.NEXT_PUBLIC_NATIVE === "1";
  const ready = env !== null && sessions !== undefined;
  const now = ready ? new Date() : null; // only read the clock in the browser; Next forbids it during prerender
  return {
    ready,
    lastBackup,
    backup: now ? backupState(lastBackup, workouts, now) : "empty",
    backupAgeDays: now ? daysSince(lastBackup, now) : null,
    installNeeded: env !== null && workouts > 0 && needsInstall({ ios: env.ios, standalone: env.standalone, native }),
    persisted: env?.persisted ?? null,
    workouts,
  };
}
