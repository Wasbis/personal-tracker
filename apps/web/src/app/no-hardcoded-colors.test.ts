// Design rule (DESIGN.md): components use CSS variables, never hex colours. Only metadata that browsers read
// before any CSS exists (theme colour, manifest) may carry hex values.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..");
const ALLOWED = new Set(["app/layout.tsx", "app/manifest.ts", "app/globals.css"]);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name) ? [full] : [];
  });
}

describe("hardcoded colours", () => {
  it("only appear in the allowed files", () => {
    const offenders = walk(SRC)
      .map((f) => path.relative(SRC, f).split(path.sep).join("/"))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])/.test(readFileSync(path.join(SRC, rel), "utf8").replace(/href="#[^"]*"/g, "").replace(/\{ href: "#[a-z]*"/g, "")));
    expect(offenders).toEqual([]);
  });
});
