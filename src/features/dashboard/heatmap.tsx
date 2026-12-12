"use client";
import { format } from "date-fns";
import { useMemo, useState } from "react";
import { TipBox } from "@/components/charts/chart-tooltip";
import { cn } from "@/lib/cn";
import { fmtVolume } from "@/lib/format";
import type { HeatDay } from "@/lib/analytics";

const CELL = 20;
const GAP = 4;
const level = (d: HeatDay, max: number): 0 | 1 | 2 | 3 | 4 => {
  if (d.sessions === 0 && d.volume === 0) return 0;
  const r = d.volume / max;
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
};

/** GitHub-style grid: columns are Monday-based weeks, rows Mon..Sun. One-hue sequential ramp, low -> high. */
export function Heatmap({ days, maxVolume, now }: { days: readonly HeatDay[]; maxVolume: number; now: Date }) {
  const [hover, setHover] = useState<{ day: HeatDay; x: number; y: number } | null>(null);
  const weeks = useMemo(() => {
    const out: HeatDay[][] = [];
    for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7));
    return out;
  }, [days]);
  const monthLabels = weeks.map((w, i) => {
    const m = format(w[0].date, "MMM");
    return i === 0 || m !== format(weeks[i - 1][0].date, "MMM") ? m : "";
  });

  return (
    <div className="relative overflow-x-auto pb-1" onPointerLeave={() => setHover(null)}>
      <div className="inline-flex gap-2">
        <div className="flex flex-col pt-5 text-[11px] text-muted" style={{ gap: GAP }} aria-hidden>
          {["Mon", "", "Wed", "", "Fri", "", ""].map((l, i) => <span key={i} style={{ height: CELL, lineHeight: `${CELL}px` }}>{l}</span>)}
        </div>
        <div role="img" aria-label="Training consistency, one square per day, darker means more volume">
          <div className="flex text-[11px] text-muted" style={{ gap: GAP, height: 20 }} aria-hidden>
            {monthLabels.map((m, i) => <span key={i} className="overflow-visible whitespace-nowrap" style={{ width: CELL }}>{m}</span>)}
          </div>
          <div className="flex" style={{ gap: GAP }}>
            {weeks.map((w) => (
              <div key={w[0].key} className="flex flex-col" style={{ gap: GAP }}>
                {w.map((d) => {
                  const future = d.date > now;
                  return (
                    <div
                      key={d.key}
                      aria-label={`${format(d.date, "EEE d MMM")}: ${d.sessions} ${d.sessions === 1 ? "session" : "sessions"}, ${fmtVolume(d.volume)}`}
                      onPointerEnter={(e) => {
                        const box = e.currentTarget.getBoundingClientRect();
                        const host = e.currentTarget.closest(".relative")?.getBoundingClientRect();
                        if (host) setHover({ day: d, x: box.left - host.left + CELL / 2, y: box.top - host.top });
                      }}
                      className={cn("rounded-[4px] transition-transform hover:scale-125", future && "opacity-25")}
                      style={{ width: CELL, height: CELL, background: `var(--heat-${level(d, maxVolume)})` }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 pl-9 text-[11px] text-muted" aria-hidden>
        Less
        {[0, 1, 2, 3, 4].map((l) => <span key={l} className="size-3 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />)}
        More
      </div>
      {hover && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full pb-2" style={{ left: hover.x, top: hover.y }}>
          <TipBox
            title={format(hover.day.date, "EEE d MMM yyyy")}
            rows={[{ name: hover.day.sessions === 1 ? "session" : "sessions", color: "var(--series-1)", value: `${hover.day.sessions}` }, { name: "volume", color: "var(--series-1)", value: fmtVolume(hover.day.volume) }]}
          />
        </div>
      )}
    </div>
  );
}
