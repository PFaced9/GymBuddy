"use client";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts";
import { TipBox } from "./chart-tooltip";

export interface ColumnPoint {
  key: string;
  label: string;
  v: number;
  title?: string; // tooltip heading, defaults to label
}

interface Props {
  data: readonly ColumnPoint[];
  name: string;
  unit?: string;
  color?: string;
  target?: { value: number; label: string };
  height?: number;
  label: string;
  formatY?: (n: number) => string;
}

/** Single-series columns: <=24px thick, 4px rounded top, square on the baseline. */
export function ColumnChart({ data, name, unit, color = "var(--series-1)", target, height = 220, label, formatY }: Props) {
  if (data.length === 0) return <div className="grid place-items-center text-sm text-muted" style={{ height }}>No data in this range.</div>;
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data as ColumnPoint[]} margin={{ top: 8, right: target ? 84 : 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickMargin={8} minTickGap={16} />
          <YAxis width={44} allowDecimals={false} tickFormatter={(n: number) => (formatY ? formatY(n) : String(n))} />
          <Tooltip
            cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
            content={(tp: TooltipContentProps) => {
              const pt = tp.payload?.[0]?.payload as ColumnPoint | undefined;
              if (!tp.active || !pt) return null;
              return <TipBox title={pt.title ?? pt.label} rows={[{ name, color, value: `${formatY ? formatY(pt.v) : pt.v}${unit ? ` ${unit}` : ""}` }]} />;
            }}
          />
          {target && <ReferenceLine y={target.value} stroke="var(--muted)" strokeWidth={1} label={{ value: target.label, position: "right", fill: "var(--muted)", fontSize: 12 }} />}
          <Bar dataKey="v" fill={color} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
