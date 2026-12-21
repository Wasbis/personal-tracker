// Generates the PWA icons into public/icons. Run: `npm run icons`. Output is committed.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Brand colors of the purple design system (docs/04, D-040): hero gradient behind a white glyph.
const BG_FROM = "#1c0044";
const BG_TO = "#4c00bb";
const FG = "#ffffff";

// A "J" with a dot (a footprint trail / map pin). `inset` shrinks the glyph for the maskable safe zone.
const svg = (inset: number) => `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BG_FROM}"/><stop offset="1" stop-color="${BG_TO}"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${1 - inset}) translate(-256 -256)">
    <circle cx="318" cy="150" r="34" fill="${FG}"/>
    <path d="M318 232 V334 a76 76 0 0 1 -152 0" fill="none" stroke="${FG}" stroke-width="58" stroke-linecap="round"/>
  </g>
</svg>`;

const out = path.resolve(import.meta.dirname, "../public/icons");
await mkdir(out, { recursive: true });

const render = (inset: number, size: number, file: string) =>
  sharp(Buffer.from(svg(inset))).resize(size, size).png().toFile(path.join(out, file));

await Promise.all([
  render(0.1, 192, "icon-192.png"),
  render(0.1, 512, "icon-512.png"),
  render(0.3, 512, "maskable-512.png"),
  render(0.1, 180, "apple-touch-icon.png"),
]);
console.log("icons written to", out);
