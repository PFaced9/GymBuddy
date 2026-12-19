import { addDays, format, parseISO } from "date-fns";

/** 60 -> "60", 62.5 -> "62.5" (never "62.50"). */
export const fmtWeight = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

/** +70 -> "+70 kg", -2.5 -> "−2.5 kg" (real minus sign), +2000 -> "+2,000 kg", 0 -> "0 kg". */
export const fmtSignedKg = (n: number): string => (n === 0 ? "0 kg" : `${n > 0 ? "+" : "−"}${fmtTotal(Math.abs(n))} kg`);

/** A fraction as a signed percent with one decimal: 0.0833 -> "+8.3%", -0.04 -> "−4.0%", ~0 -> "0%". */
export function fmtPct(p: number): string {
  const v = Math.round(p * 1000) / 10;
  return v === 0 ? "0%" : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`;
}

/** A headline total: one decimal at most, thousands grouped ("2,227.5", "6,086"). */
export const fmtTotal = (n: number): string => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });

/** Always kilograms with thousands separators (for columns where mixed kg/t would be hard to compare). */
export const fmtKg = (kg: number): string => `${Math.round(kg).toLocaleString("en-US")} kg`;

/** A volume as a bare figure plus its unit, so a UI can keep the unit out of the number. Tonnes from 10,000 kg. */
export function volumeParts(kg: number): { value: string; unit: "kg" | "t" } {
  if (kg >= 10_000) return { value: (Math.round(kg / 100) / 10).toFixed(1), unit: "t" }; // integer rounding: 12,450 kg is 12.5 t, not 12.4
  return { value: Math.round(kg).toLocaleString("en-US"), unit: "kg" };
}

export function fmtVolume(kg: number): string {
  const { value, unit } = volumeParts(kg);
  return `${value} ${unit}`;
}

export function fmtDuration(startIso: string, endIso: string | null): string {
  if (!endIso) return "in progress";
  const min = Math.max(0, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000));
  return min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m` : `${min}m`;
}

export const fmtDay = (iso: string): string => format(new Date(iso), "EEE d MMM");
export const fmtSets = (sets: readonly { weight: number; reps: number }[]): string =>
  sets.map((s) => `${fmtWeight(s.weight)}×${s.reps}`).join(", ");

/** 95 -> "1:35", 3725 -> "1:02:05". */
export function fmtClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/** "2026-12-07" (a Monday) -> "7–13 Dec"; spans name both months: "30 Nov–6 Dec". */
export function fmtWeekRange(weekStart: string): string {
  const from = parseISO(weekStart);
  const to = addDays(from, 6);
  return from.getMonth() === to.getMonth() ? `${format(from, "d")}–${format(to, "d MMM")}` : `${format(from, "d MMM")}–${format(to, "d MMM")}`;
}
