// Guards the design tokens in globals.css (docs/04): WCAG AA contrast for each text and background pair,
// and the two dark blocks (explicit and "system") must stay identical.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(import.meta.dirname, "globals.css"), "utf8");

function block(start: string): string {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`missing block ${start}`);
  const open = css.indexOf("{", from);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`unterminated block ${start}`);
}

function vars(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const light = vars(block(":root {"));
const dark = vars(block(':root[data-theme="dark"]'));
const system = vars(block(':root[data-theme="system"]'));

function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text tokens that must reach 4.5:1 on the page and card surfaces.
const TEXT = [
  "ink", "ink-muted", "primary", "income", "expense", "transfer", "owed-pending", "owed-settled",
  "place-wishlist", "place-visited", "place-revisit", "place-blacklist", "party-abid", "party-x", "party-shared",
  "warn", "error", "success",
];
const SURFACES = ["bg", "surface", "surface-2"];

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("tokens %s", (_name, t) => {
  it.each(TEXT.flatMap((fg) => SURFACES.map((bg) => [fg, bg] as const)))("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it("text on the primary button is at least 4.5:1", () => {
    expect(contrast(t["primary-ink"], t.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it("primary text on the soft primary tint is at least 4.5:1", () => {
    expect(contrast(t.primary, t["primary-soft"])).toBeGreaterThanOrEqual(4.5);
  });

  it("ink on every pastel card is at least 4.5:1", () => {
    for (const c of ["card-peach", "card-yellow", "card-lilac", "card-mint", "card-sky"]) {
      expect(contrast(t.ink, t[c]), c).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("hero header", () => {
  it("light text is readable on both ends of the gradient", () => {
    const stops = [...light["gradient-hero"].matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]);
    expect(stops.length).toBe(2);
    for (const s of stops) {
      expect(contrast(light["hero-ink"], s)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(light["hero-ink-muted"], s)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("buttons and brand surfaces", () => {
  it("light text is readable on every stop of the CTA gradient", () => {
    const stops = [...light["gradient-cta"].matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]);
    expect(stops.length).toBe(3);
    for (const s of stops) expect(contrast(light["hero-ink"], s), s).toBeGreaterThanOrEqual(4.5);
  });

  it("light text is readable on the fixed brand and deep purple in both modes", () => {
    for (const t of [light, { ...light, ...dark }]) {
      expect(contrast(t["hero-ink"], t.brand)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["hero-ink"], t["primary-deep"])).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("theme blocks", () => {
  it("system dark block has exactly the dark tokens", () => {
    expect(system).toEqual(dark);
  });

  it("dark overrides every colour token that light defines", () => {
    const colourKeys = Object.keys(light).filter((k) => /^#/.test(light[k]) && !k.startsWith("hero-") && k !== "primary-deep" && k !== "brand");
    for (const k of colourKeys) expect(dark, k).toHaveProperty(k);
  });
});
