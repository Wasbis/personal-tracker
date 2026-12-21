// Indonesian labels for place, visit, and review values. Keep UI strings here (AGENTS.md: strings centralized).
import type { PLACE_STATUS, VISIT_PURPOSE } from "@/lib/db/schema";

export const PLACE_STATUS_LABELS: Record<(typeof PLACE_STATUS)[number], string> = {
  wishlist: "Wishlist",
  visited: "Pernah ke sini",
  revisit: "Mau balik lagi",
  blacklist: "Jangan ke sini lagi",
};

/** A mark next to the text so status is never conveyed by color alone (docs/04). */
export const PLACE_STATUS_MARKS: Record<(typeof PLACE_STATUS)[number], string> = {
  wishlist: "☆",
  visited: "✓",
  revisit: "↻",
  blacklist: "✕",
};

export const PLACE_STATUS_TEXT_CLASS: Record<(typeof PLACE_STATUS)[number], string> = {
  wishlist: "text-place-wishlist",
  visited: "text-place-visited",
  revisit: "text-place-revisit",
  blacklist: "text-place-blacklist",
};

export const VISIT_PURPOSE_LABELS: Record<(typeof VISIT_PURPOSE)[number], string> = {
  hangout: "Nongkrong",
  work: "Kerja",
  date: "Date",
  meeting: "Meeting",
  sport: "Olahraga",
};

export const PLACE_CATEGORY_PRESETS = ["cafe", "restoran", "warung", "bar", "tempat kerja", "taman", "belanja", "wisata", "lainnya"];

export const PLACE_SORT_LABELS = {
  recent: "Terbaru ditambah",
  name: "Nama",
  distance: "Terdekat",
  score: "Skor tertinggi",
  cost: "Termurah",
} as const;

export const SCORE_LABELS = ["", "Buruk", "Kurang", "Cukup", "Bagus", "Sangat bagus"];
