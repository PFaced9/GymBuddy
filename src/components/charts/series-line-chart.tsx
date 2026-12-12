"use client";
import { format } from "date-fns";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts";
import { TipBox } from "./chart-tooltip";

export interface LinePoint {
  t: number; // ms timestamp
  v: number;
  pr?: boolean;
}

interface Props {
  data: readonly LinePoint[];
  name: string;
  unit?: string;
  color?: string;
  integerY?: boolean;
  height?: number;
  label: string; // accessible description
}

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: LinePoint;
}

/** Round-number axis: pads the data a little and snaps to a clean step, so ticks read 60 / 65 / 70, not 57 / 59 / 61. */
function niceAxis(values: readonly number[], integer: boolean): { domain: [number, number]; ticks: number[] } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, Math.abs(max) * 0.1);
  const steps = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].filter((s) => !integer || Number.isInteger(s));
  const step = steps.find((s) => span / s <= 3) ?? 1000;
  const lo = Math.floor((min - span * 0.1) / step) * step;
  const hi = Math.ceil((max + span * 0.1) / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  return { domain: [lo, hi], ticks };
}

const fmt = (n: number, unit?: string) => `${Number.isInteger(n) ? n : n.toFixed(1)}${unit ? ` ${unit}` : ""}`;

/** One 2px line; PR sessions get an accent marker, the latest point an end-dot. Both carry a 2px surface ring. */
export function SeriesLineChart({ data, name, unit, color = "var(--series-1)", integerY = false, height = 220, label }: Props) {
  if (data.length < 2) {
    return <div className="grid place-items-center text-sm text-muted" style={{ height }}>Log this exercise in at least 2 sessions to see a trend.</div>;
  }
  const lastIndex = data.length - 1;
  const axis = niceAxis(data.map((p) => p.v), integerY);
  const dot = (p: DotProps) => {
    const { cx, cy, index = 0, payload } = p;
    if (cx === undefined || cy === undefined) return <g key={`d${index}`} />;
    if (payload?.pr) return <circle key={`d${index}`} cx={cx} cy={cy} r={6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />;
    if (index === lastIndex) return <circle key={`d${index}`} cx={cx} cy={cy} r={4} fill={color} stroke="var(--surface)" strokeWidth={2} />;
    return <g key={`d${index}`} />;
  };
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data as LinePoint[]} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(t: number) => format(t, "d MMM")} tickMargin={8} minTickGap={32} />
          <YAxis width={44} allowDecimals={!integerY} domain={axis.domain} ticks={axis.ticks} tickFormatter={(n: number) => fmt(n)} />
          <Tooltip
            cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
            content={(tp: TooltipContentProps) => {
              const pt = tp.payload?.[0]?.payload as LinePoint | undefined;
              if (!tp.active || !pt) return null;
              return <TipBox title={format(pt.t, "EEE d MMM yyyy")} rows={[{ name, color, value: fmt(pt.v, unit) }]} pr={pt.pr} />;
            }}
          />
          <Line type="linear" dataKey="v" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dot={dot} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
