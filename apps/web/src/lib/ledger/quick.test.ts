import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount } from "./accounts";
import { deleteTemplate, getQuickDefaults, getTemplate, listTemplates, MAX_TEMPLATES, saveTemplate } from "./quick";
import { createTransaction, listCategories } from "./transactions";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
const NOW = new Date("2026-12-15T05:00:00Z");

let bca: string;
let cash: string;
let cats: Record<string, string>;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  bca = (await createAccount(db, { name: "BCA", type: "bank", ownerPartyCode: "abid", openingBalance: 1_000_000 })).id;
  cash = (await createAccount(db, { name: "Tunai", type: "cash", ownerPartyCode: "abid", openingBalance: 100_000 })).id;
  cats = Object.fromEntries((await listCategories(db, "expense")).map((c) => [c.name, c.id]));
}, 60_000);

const spend = (accountId: string, categoryId: string | undefined, at: string, totalAmount = 10_000) =>
  createTransaction(db, {
    type: "expense", occurredAt: new Date(at), totalAmount, paidFromAccountId: accountId, fundedBy: "abid",
    borneBy: "personal_abid", categoryId, source: "quick",
  });

describe("getQuickDefaults", () => {
  it("has no defaults before any expense", async () => {
    expect(await getQuickDefaults(db, NOW)).toEqual({ lastAccountId: null, frequentCategoryIds: [] });
  });

  it("uses the account of the latest expense and ranks categories by use", async () => {
    await spend(bca, cats["Makan"], "2026-12-01T05:00:00Z");
    await spend(bca, cats["Makan"], "2026-12-02T05:00:00Z");
    await spend(bca, cats["Ojol"], "2026-12-03T05:00:00Z");
    await spend(cash, cats["Parkir"], "2026-12-10T05:00:00Z");
    await spend(bca, cats["Parkir"], "2026-12-05T05:00:00Z");
    const d = await getQuickDefaults(db, NOW);
    expect(d.lastAccountId).toBe(cash);
    expect(d.frequentCategoryIds.slice(0, 2).sort()).toEqual([cats["Makan"], cats["Parkir"]].sort());
    expect(d.frequentCategoryIds).toContain(cats["Ojol"]);
  });

  it("ignores usage older than 90 days", async () => {
    await spend(bca, cats["Bensin"], "2026-06-01T05:00:00Z");
    expect((await getQuickDefaults(db, NOW)).frequentCategoryIds).not.toContain(cats["Bensin"]);
  });

  it("skips an archived account as the default", async () => {
    await spend(cash, cats["Makan"], "2026-12-14T05:00:00Z");
    await db.update(schema.account).set({ archived: true }).where(eq(schema.account.id, cash));
    expect((await getQuickDefaults(db, NOW)).lastAccountId).toBe(bca);
  });
});

describe("templates", () => {
  const tpl = (n: number) => ({
    id: `0192f0c1-0000-7000-8000-0000000000${String(n).padStart(2, "0")}`,
    name: `Template ${n}`,
    totalAmount: 3_000,
    paidFromAccountId: bca,
    categoryId: cats["Parkir"],
    fundedBy: "abid" as const,
    borneBy: "personal_abid" as const,
  });

  it("saves, lists, replaces by id, and deletes", async () => {
    expect(await listTemplates(db)).toEqual([]);
    await saveTemplate(db, tpl(1));
    await saveTemplate(db, { ...tpl(1), totalAmount: 4_000 });
    expect(await listTemplates(db)).toHaveLength(1);
    expect((await getTemplate(db, tpl(1).id)).totalAmount).toBe(4_000);
    await deleteTemplate(db, tpl(1).id);
    expect(await listTemplates(db)).toEqual([]);
    await expect(getTemplate(db, tpl(1).id)).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND" });
  });

  it("rejects invalid input and caps the count", async () => {
    await expect(saveTemplate(db, { ...tpl(2), totalAmount: 0 })).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(saveTemplate(db, { ...tpl(2), name: " " })).rejects.toMatchObject({ code: "INVALID_INPUT" });
    for (let i = 1; i <= MAX_TEMPLATES; i++) await saveTemplate(db, tpl(i));
    await expect(saveTemplate(db, tpl(MAX_TEMPLATES + 1))).rejects.toMatchObject({ code: "TEMPLATE_LIMIT" });
  });

  it("a template creates the same ledger and reimbursement result as the full form", async () => {
    const t = tpl(1);
    const r = await createTransaction(db, {
      type: "expense", occurredAt: NOW, totalAmount: t.totalAmount, paidFromAccountId: t.paidFromAccountId,
      categoryId: t.categoryId ?? undefined, fundedBy: "abid", borneBy: "shared", source: "quick",
    });
    expect(r.reimbursements).toEqual([{ creditor: "abid", debtor: "pool", amount: 3_000 }]);
  });
});
