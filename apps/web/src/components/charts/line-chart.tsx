"use client";

import { useId, useState } from "react";
import { axisTicks, barHeight, smoothPath, spreadX } from "@/lib/charts";
import { formatRupiah, formatRupiahCompact } from "@/lib/money";

export type LinePoint = { label: string; value: number };

const W = 327;
const H = 200;
const TOP = 12;
const LEFT = 44;
const RIGHT = W - 12;
const BASE = H - 28;

function short(n: number): string {
  return formatRupiahCompact(n).replace(/^Rp /, "");
}

/** Spending over time as one smooth line with a soft area under it. Points are focusable and show their exact amount. */
export function LineChart({ points, ariaLabel }: { points: LinePoint[]; ariaLabel: string }) {
  const [active, setActive] = useState<number | null>(null);
  const gradId = useId();
  const max = Math.max(0, ...points.map((p) => p.value));
  const ticks = axisTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const plot = BASE - TOP;
  const xs = spreadX(points.length, LEFT + 12, RIGHT - 4);
  const pts = points.map((p, i) => ({ x: xs[i], y: BASE - barHeight(p.value, top, plot, 0) }));
  const path = smoothPath(pts);
  const area = pts.length > 1 ? `${path} L${pts[pts.length - 1].x},${BASE} L${pts[0].x},${BASE} Z` : "";

  return (
    <figure className="relative" aria-label={ariaLabel}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="group" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.25" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const y = BASE - barHeight(t, top, plot, 0);
          return (
            <g key={t}>
              <text x={0} y={y + 4} className="fill-ink-muted text-[11px]">
                {short(t)}
              </text>
              <line x1={LEFT} x2={W} y1={y} y2={y} className="stroke-border" strokeDasharray="5 5" />
            </g>
          );
        })}
        {area ? <path d={area} fill={`url(#${gradId})`} className="animate-fade" /> : null}
        {path ? (
          <path d={path} pathLength={1} strokeDasharray={1} fill="none" className="animate-draw stroke-primary" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        {points.map((p, i) => {
          const selected = active === i;
          return (
            <g
              key={p.label}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${p.label}: ${formatRupiah(p.value)}`}
              className="cursor-pointer outline-none [&:focus-visible>circle.hit]:stroke-focus"
              onClick={() => setActive(selected ? null : i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActive(selected ? null : i);
                }
              }}
            >
              <circle className="hit fill-transparent stroke-transparent" cx={pts[i].x} cy={pts[i].y} r={22} strokeWidth={2} />
              <circle cx={pts[i].x} cy={pts[i].y} r={selected ? 6 : 4} className="fill-surface stroke-primary" strokeWidth={2.5} />
              <text x={pts[i].x} y={H - 6} textAnchor="middle" className={`text-[11px] ${selected ? "fill-ink font-bold" : "fill-ink-muted"}`}>
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
      {active !== null ? (
        <p role="status" className="pointer-events-none absolute right-0 top-0 rounded-sm bg-ink px-3 py-2 text-xs text-bg">
          {points[active].label}: {formatRupiah(points[active].value)}
        </p>
      ) : null}
    </figure>
  );
}
