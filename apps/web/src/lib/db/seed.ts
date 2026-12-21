// Idempotent seed: parties, system accounts, categories, review parameters, settings.
// Fixed deterministic ids (derived from a key) make re-running safe. See docs/02-DATA-MODEL.md.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { INSTITUTIONS } from "./institutions-data";
import type { Db } from "./types";
import * as schema from "./schema";

export type { Db };

/** Deterministic UUID (v5-style) from a key, so seeded rows keep stable ids. */
export function seedId(key: string): string {
  const h = createHash("sha1").update(`jejak:${key}`).digest("hex");
  const variant = ((parseInt(h.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(18, 20)}-${h.slice(20, 32)}`;
}

export const SEED_IDS = {
  partyAbid: seedId("party:abid"),
  partyX: seedId("party:x"),
  partyPool: seedId("party:pool"),
  accountExternal: seedId("account:external"),
  accountPool: seedId("account:pool"),
} as const;

const EXPENSE_CATEGORIES: Record<string, string[]> = {
  "Makan & Minum": ["Makan", "Kopi & Cafe"],
  Nongkrong: [],
  Transport: ["Bensin", "Parkir", "Ojol"],
  Belanja: [],
  Tagihan: ["Listrik & Air", "Internet & Pulsa", "Langganan"],
  Hiburan: [],
  Kesehatan: [],
  Olahraga: [],
  Lainnya: [],
};
const INCOME_CATEGORIES = ["Gaji", "Bonus", "Lainnya (pemasukan)"];

const REVIEW_PARAMETERS: Array<[string, number]> = [
  ["Kopi", 1],
  ["Makanan", 1],
  ["Suasana", 1],
  ["Kenyamanan kerja", 1],
  ["Colokan", 0.5],
  ["Wifi", 0.5],
  ["Noise", 0.5],
  ["Harga vs value", 1.5],
  ["Parkir", 0.5],
  ["Kebersihan toilet", 0.5],
];

/**
 * `logosDir` (for example ./public/logos) makes the seed link `<code>.png` files that exist there.
 * Names, kinds and order are refreshed from the list; logos and the `active` flag you set are kept.
 */
export async function seed(db: Db, options: { logosDir?: string } = {}): Promise<void> {
  await db
    .insert(schema.party)
    .values([
      { id: SEED_IDS.partyAbid, code: "abid", name: "Abid", kind: "person" },
      { id: SEED_IDS.partyX, code: "x", name: "X", kind: "person" },
      { id: SEED_IDS.partyPool, code: "pool", name: "Dana Bersama", kind: "pool" },
    ])
    .onConflictDoNothing();

  await db
    .insert(schema.account)
    .values([
      // Counter-account for income and expense entries (double-entry). Never shown in account lists.
      { id: SEED_IDS.accountExternal, name: "Eksternal", type: "external", isSystem: true },
      // Dana Bersama: virtual account, convertible to a real account later (Q-001, docs/02 section 9).
      {
        id: SEED_IDS.accountPool,
        name: "Dana Bersama",
        type: "bank",
        isVirtual: true,
        ownerPartyId: SEED_IDS.partyPool,
      },
    ])
    .onConflictDoNothing();

  const categoryRows: Array<typeof schema.category.$inferInsert> = [];
  for (const [parent, children] of Object.entries(EXPENSE_CATEGORIES)) {
    const parentId = seedId(`category:expense:${parent}`);
    categoryRows.push({ id: parentId, name: parent, kind: "expense" });
    for (const child of children) {
      categoryRows.push({ id: seedId(`category:expense:${parent}:${child}`), parentId, name: child, kind: "expense" });
    }
  }
  for (const name of INCOME_CATEGORIES) {
    categoryRows.push({ id: seedId(`category:income:${name}`), name, kind: "income" });
  }
  await db.insert(schema.category).values(categoryRows).onConflictDoNothing();

  await db
    .insert(schema.reviewParameter)
    .values(
      REVIEW_PARAMETERS.map(([name, weight], i) => ({
        id: seedId(`review-parameter:${name}`),
        name,
        weight,
        sortOrder: i,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(schema.setting)
    .values([
      // Q-009: share of "shared" expenses counted against Abid's budget (percent).
      { key: "budget.shared_share_percent", value: 50 },
    ])
    .onConflictDoNothing();

  for (const [i, inst] of INSTITUTIONS.entries()) {
    const logoPath = options.logosDir && existsSync(join(options.logosDir, `${inst.code}.png`)) ? `/logos/${inst.code}.png` : null;
    await db
      .insert(schema.institution)
      .values({ id: seedId(`institution:${inst.code}`), ...inst, sortOrder: i, logoPath })
      .onConflictDoUpdate({
        target: schema.institution.code,
        set: { name: inst.name, kind: inst.kind, sortOrder: i, ...(logoPath ? { logoPath } : {}) },
      });
  }
}
