/**
 * What protects the log on a phone, and how worried the user should be.
 *
 * Browser storage is not a safe deposit box. iOS Safari clears a site's data after ~7 days without a visit
 * unless the site is installed to the Home Screen, and every kind of browser storage dies with a cleared
 * cache or a changed web address. A backup file in Files/iCloud Drive is the one copy that survives all of it.
 */

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const BACKUP_KEY = "gb-last-backup";
export const STALE_AFTER_DAYS = 7;

export type BackupState = "empty" | "never" | "fresh" | "stale";

const DAY_MS = 86_400_000;

export function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now.getTime() - t) / DAY_MS)); // never negative: a screen's clock is read once, so a backup made since can look newer
}

export function backupState(lastBackupIso: string | null, sessionCount: number, now: Date): BackupState {
  if (sessionCount === 0) return "empty";
  const age = daysSince(lastBackupIso, now);
  if (age === null) return "never";
  return age >= STALE_AFTER_DAYS ? "stale" : "fresh";
}

export function readLastBackup(store: KeyValueStore): string | null {
  try { return store.getItem(BACKUP_KEY); } catch { return null; }
}

export function recordBackup(store: KeyValueStore, now: Date): void {
  try { store.setItem(BACKUP_KEY, now.toISOString()); } catch { /* private mode / quota: the reminder just repeats */ }
}

/** iPadOS 13+ reports a Mac user agent, so a "Mac" with a touch screen is an iPad. */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/** True for an iPhone/iPad still running in a Safari tab, where data is subject to the 7-day clear. */
export function needsInstall(env: { ios: boolean; standalone: boolean; native: boolean }): boolean {
  return env.ios && !env.standalone && !env.native;
}
