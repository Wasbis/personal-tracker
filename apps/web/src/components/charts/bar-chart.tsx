"use client";

import { useState } from "react";
import { axisTicks, barHeight } from "@/lib/charts";
import { formatRupiah, formatRupiahCompact } from "@/lib/money";

export type BarDatum = { label: string; income: number; expense: number };

const W = 327;
const H = 220;
const TOP = 12;
const LEFT = 44;
const BAR = 12;
const BASE = H - 28; // y of the axis baseline; labels sit below it

function short(n: number): string {
  return formatRupiahCompact(n).replace(/^Rp /, "");
}

/**
 * Income vs expense bars, drawn with SVG (no chart library, D-040). Each group is a focusable button that shows a
 * tooltip with the full amounts; the text of every group is also its accessible name.
 */
export function BarChart({ data, ariaLabel }: { data: BarDatum[]; ariaLabel: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...data.flatMap((d) => [d.income, d.expense]));
  const ticks = axisTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const plot = BASE - TOP;
  const slot = data.length > 0 ? (W - LEFT) / data.length : 0;
  const act = active === null ? null : data[active];

  return (
    <figure className="relative" aria-label={ariaLabel}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="group" aria-label={ariaLabel}>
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
        {data.map((d, i) => {
          const cx = LEFT + slot * i + slot / 2;
          const hi = barHeight(d.income, top, plot);
          const he = barHeight(d.expense, top, plot);
          const selected = active === i;
          return (
            <g
              key={d.label}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${d.label}: pemasukan ${formatRupiah(d.income)}, pengeluaran ${formatRupiah(d.expense)}`}
              className="cursor-pointer outline-none [&:focus-visible>rect.hit]:stroke-focus"
              onClick={() => setActive(selected ? null : i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActive(selected ? null : i);
                }
              }}
            >
              <rect className="hit fill-transparent stroke-transparent" x={cx - slot / 2} y={0} width={slot} height={H} rx={8} strokeWidth={2} />
              <rect
                x={cx - BAR - 3}
                y={BASE - hi}
                width={BAR}
                height={hi}
                rx={6}
                className="animate-grow fill-ink"
                style={{ transformBox: "fill-box", transformOrigin: "bottom", animationDelay: `${i * 80}ms` }}
              />
              <rect
                x={cx + 3}
                y={BASE - he}
                width={BAR}
                height={he}
                rx={6}
                className="animate-grow fill-primary"
                style={{ transformBox: "fill-box", transformOrigin: "bottom", animationDelay: `${i * 80 + 40}ms` }}
              />
              <text x={cx} y={H - 6} textAnchor="middle" className={`text-[12px] ${selected ? "fill-ink font-bold" : "fill-ink-muted"}`}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {act && active !== null ? (
        <div
          role="status"
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-sm bg-ink px-3 py-2 text-xs leading-relaxed text-bg"
          style={{ left: `${Math.min(80, Math.max(20, ((LEFT + (W - LEFT) * ((active + 0.5) / data.length)) / W) * 100))}%` }}
        >
          <p className="font-bold">{act.label}</p>
          <p>Masuk {formatRupiah(act.income)}</p>
          <p>Keluar {formatRupiah(act.expense)}</p>
        </div>
      ) : null}

      <figcaption className="mt-2 flex justify-center gap-6 text-sm text-ink-muted">
        <span className="flex items-center gap-1.5">
          <i aria-hidden className="size-3 rounded-xs bg-ink" />
          Pemasukan
        </span>
        <span className="flex items-center gap-1.5">
          <i aria-hidden className="size-3 rounded-xs bg-primary" />
          Pengeluaran
        </span>
      </figcaption>
    </figure>
  );
}
