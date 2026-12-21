// Pure geometry for the SVG charts (no chart library, D-038). All money values are integer Rupiah.

/** Round a maximum up to a "nice" axis end: 1, 2, 2.5, 5 or 10 times a power of ten. Never below 1. */
export function niceCeil(max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (max <= m * pow) return m * pow;
  }
  return 10 * pow;
}

/** Evenly spaced tick values from 0 to the nice maximum, `count` intervals (so count + 1 ticks). */
export function axisTicks(max: number, count = 4): number[] {
  const top = niceCeil(max);
  return Array.from({ length: count + 1 }, (_, i) => Math.round((top / count) * i));
}

/** Height in px for a value on a 0..top axis inside `height` px. A positive value always gets at least `min` px. */
export function barHeight(value: number, top: number, height: number, min = 2): number {
  if (value <= 0 || top <= 0) return 0;
  return Math.max(min, Math.round((value / top) * height));
}

export type Point = { x: number; y: number };

/** Smooth SVG path through the points (midpoint cubic curves). Empty input gives an empty path. */
export function smoothPath(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    const mx = round((p.x + q.x) / 2);
    d += ` C${mx},${p.y} ${mx},${q.y} ${q.x},${q.y}`;
  }
  return d;
}

/** Evenly spread x positions inside [left, right] for `n` points (a single point sits in the middle). */
export function spreadX(n: number, left: number, right: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [round((left + right) / 2)];
  return Array.from({ length: n }, (_, i) => round(left + ((right - left) * i) / (n - 1)));
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
