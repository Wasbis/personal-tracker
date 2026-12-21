import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount } from "@/lib/ledger/accounts";
import { LedgerError } from "@/lib/ledger/errors";
import { createTransaction, listCategories } from "@/lib/ledger/transactions";
import { createTransfer } from "@/lib/ledger/transfer";
import {
  abidPortion,
  addMonths,
  calculateBudgetLine,
  clearBudget,
  copyBudgetsFromPreviousMonth,
  daysRemaining,
  getBudgetOverview,
  getSharedSharePercent,
  monthRange,
  recentMonths,
  setBudget,
  setSharedSharePercent,
  shortMonthLabel,
} from "./budget";

describe("recentMonths and shortMonthLabel", () => {
  it("lists months oldest first, across a year boundary", () => {
    expect(recentMonths("2026-12", 3)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(recentMonths("2026-02", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(recentMonths("2026-12", 1)).toEqual(["2026-12"]);
    expect(recentMonths("2026-12", 0)).toEqual([]);
  });
  it("labels months in Indonesian", () => {
    expect(shortMonthLabel("2026-08")).toBe("Agu");
    expect(shortMonthLabel("2026-05")).toBe("Mei");
    expect(shortMonthLabel("2026-13")).toBe("");
  });
});

describe("pure helpers", () => {
  it("moves between months across a year boundary", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("uses Jakarta month boundaries (UTC+7)", () => {
    expect(monthRange("2026-12").from.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(monthRange("2026-12").to.toISOString()).toBe("2026-12-31T17:00:00.000Z");
  });

  it("days remaining counts today and is at least 1", () => {
    expect(daysRemaining("2026-12", "2026-12-21")).toBe(11);
    expect(daysRemaining("2026-12", "2026-12-31")).toBe(1);
    expect(daysRemaining("2027-02", "2026-12-21")).toBe(28);
    expect(daysRemaining("2026-11", "2026-12-21")).toBeNull();
  });

  it("calculates remaining, per day, percent, and status", () => {
    expect(calculateBudgetLine(1_000_000, 400_000, 10)).toEqual({ amount: 1_000_000, spent: 400_000, remaining: 600_000, perDay: 60_000, percent: 40, status: "ok" });
    expect(calculateBudgetLine(1_000_000, 850_000, 3)).toMatchObject({ remaining: 150_000, perDay: 50_000, percent: 85, status: "warn" });
    expect(calculateBudgetLine(1_000_000, 1_200_000, 5)).toMatchObject({ remaining: -200_000, perDay: 0, percent: 120, status: "over" });
    expect(calculateBudgetLine(100_000, 10_000, null).perDay).toBeNull();
    expect(calculateBudgetLine(100, 33, 1).perDay).toBe(67);
    expect(calculateBudgetLine(100, 1, 3).perDay).toBe(33); // floor, never promises more than is left
    expect(calculateBudgetLine(0, 0, 5)).toMatchObject({ percent: null, status: "ok" });
    expect(calculateBudgetLine(0, 1, 5).status).toBe("over");
  });

  it("counts Abid's part: personal in full, shared at the percentage, X's part not at all", () => {
    expect(abidPortion({ totalAmount: 100_000, borneBy: "personal_abid", sharedPercent: 50 })).toBe(100_000);
    expect(abidPortion({ totalAmount: 100_000, borneBy: "personal_x", sharedPercent: 50 })).toBe(0);
    expect(abidPortion({ totalAmount: 100_000, borneBy: "shared", sharedPercent: 50 })).toBe(50_000);
    expect(abidPortion({ totalAmount: 100_000, borneBy: "shared", sharedPercent: 30 })).toBe(30_000);
  });

  it("splits per item and spreads tax in proportion", () => {
    // Abid 60.000, shared 40.000, tax 10.000 -> Abid 66.000, shared 44.000 -> Abid part 66.000 + 22.000
    expect(
      abidPortion({
        totalAmount: 110_000,
        borneBy: "split",
        items: [{ lineAmount: 60_000, borneBy: "personal_abid" }, { lineAmount: 40_000, borneBy: "shared" }],
        adjustments: [{ amount: 10_000 }],
        sharedPercent: 50,
      }),
    ).toBe(88_000);
  });
});

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
const NOW = new Date("2026-12-21T05:00:00Z"); // 12:00 Jakarta, 11 days left in December

let bca: string;
let cats: Record<string, string>;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  bca = (await createAccount(db, { name: "BCA", type: "bank", ownerPartyCode: "abid", openingBalance: 10_000_000 })).id;
  await createAccount(db, { name: "Tunai", type: "cash", ownerPartyCode: "abid", openingBalance: 0 });
  cats = Object.fromEntries((await listCategories(db, "expense")).map((c) => [c.name, c.id]));

  const spend = (at: string, totalAmount: number, categoryId: string | undefined, borneBy: "shared" | "personal_abid" | "personal_x", fundedBy: "abid" | "x" | "pool" = "abid") =>
    createTransaction(db, { type: "expense", occurredAt: new Date(at), totalAmount, paidFromAccountId: bca, fundedBy, borneBy, categoryId });
  await spend("2026-12-02T05:00:00Z", 100_000, cats["Nongkrong"], "personal_abid");
  await spend("2026-12-03T05:00:00Z", 200_000, cats["Nongkrong"], "shared"); // Abid part 100.000
  await spend("2026-12-04T05:00:00Z", 300_000, cats["Nongkrong"], "personal_x"); // not Abid's
  await spend("2026-12-05T05:00:00Z", 50_000, cats["Kopi & Cafe"], "personal_abid"); // child of Makan & Minum
  await spend("2026-12-06T05:00:00Z", 70_000, cats["Makan"], "personal_abid"); // child of Makan & Minum
  await spend("2026-12-07T05:00:00Z", 40_000, cats["Makan & Minum"], "personal_abid"); // the parent itself
  await spend("2026-12-08T05:00:00Z", 25_000, undefined, "personal_abid"); // no category
  await spend("2026-11-30T16:59:00Z", 999_000, cats["Nongkrong"], "personal_abid"); // 23:59 Jakarta on 30 Nov: November
  await spend("2026-11-30T17:01:00Z", 11_000, cats["Nongkrong"], "personal_abid"); // 00:01 Jakarta on 1 Dec: December
  await spend("2027-01-01T01:00:00Z", 5_000, cats["Nongkrong"], "personal_abid"); // January
  // Transfers never count (R2).
  const tunai = (await db.select().from(schema.account)).find((a) => a.name === "Tunai")!.id;
  await createTransfer(db, { fromAccountId: bca, toAccountId: tunai, amount: 500_000, occurredAt: new Date("2026-12-09T05:00:00Z") });
  // Income never counts.
  await createTransaction(db, { type: "income", occurredAt: new Date("2026-12-10T05:00:00Z"), totalAmount: 8_000_000, toAccountId: bca });
  // A deleted expense never counts.
  const gone = await spend("2026-12-11T05:00:00Z", 777_000, cats["Nongkrong"], "personal_abid");
  const { deleteTransaction } = await import("@/lib/ledger/transactions");
  await deleteTransaction(db, gone.id);
}, 60_000);

describe("getBudgetOverview", () => {
  it("sums only Abid's expenses of the Jakarta month, no transfers, income, or deleted ones", async () => {
    const o = await getBudgetOverview(db, "2026-12", NOW);
    // 100.000 + 100.000 + 0 + 50.000 + 70.000 + 40.000 + 25.000 + 11.000
    expect(o.spentTotal).toBe(396_000);
    expect(o.uncategorisedSpent).toBe(25_000);
  });

  it("has no total and no lines without budgets, but still lists spent categories", async () => {
    const o = await getBudgetOverview(db, "2026-12", NOW);
    expect(o.total).toBeNull();
    expect(o.categories.find((c) => c.name === "Nongkrong")).toMatchObject({ spent: 211_000, hasBudget: false });
  });

  it("applies the budget, remaining, and per day", async () => {
    await setBudget(db, { month: "2026-12", categoryId: null, amount: 2_000_000 });
    await setBudget(db, { month: "2026-12", categoryId: cats["Nongkrong"], amount: 400_000 });
    const o = await getBudgetOverview(db, "2026-12", NOW);
    expect(o.daysLeft).toBe(11);
    // remaining 1.604.000 / 11 days = 145.818,18 -> 145.818
    expect(o.total).toMatchObject({ amount: 2_000_000, spent: 396_000, remaining: 1_604_000, perDay: 145_818, percent: 20 });
    expect(o.categories.find((c) => c.name === "Nongkrong")).toMatchObject({ remaining: 189_000, percent: 53, status: "ok", hasBudget: true });
  });

  it("includes child categories in the parent (R13)", async () => {
    await setBudget(db, { month: "2026-12", categoryId: cats["Makan & Minum"], amount: 300_000 });
    const o = await getBudgetOverview(db, "2026-12", NOW);
    expect(o.categories.find((c) => c.name === "Makan & Minum")).toMatchObject({ spent: 160_000 }); // 50 + 70 + 40
    expect(o.categories.find((c) => c.name === "Kopi & Cafe")).toMatchObject({ spent: 50_000, hasBudget: false });
  });

  it("follows the shared percentage setting", async () => {
    expect(await getSharedSharePercent(db)).toBe(50);
    await setSharedSharePercent(db, 100);
    expect((await getBudgetOverview(db, "2026-12", NOW)).spentTotal).toBe(496_000); // the shared 200.000 now counts fully
    await setSharedSharePercent(db, 50);
  });

  it("shows no daily figure for a past month and the full month for a future one", async () => {
    expect((await getBudgetOverview(db, "2026-11", NOW)).daysLeft).toBeNull();
    expect((await getBudgetOverview(db, "2027-01", NOW)).spentTotal).toBe(5_000);
    expect((await getBudgetOverview(db, "2027-01", NOW)).daysLeft).toBe(31);
  });

  it("rejects a malformed month", async () => {
    await expect(getBudgetOverview(db, "2026-13", NOW)).rejects.toThrow(LedgerError);
  });
});

describe("setBudget, clearBudget, copy", () => {
  it("updates instead of duplicating, and writes the audit log", async () => {
    await setBudget(db, { month: "2026-12", categoryId: null, amount: 2_500_000 });
    const rows = (await db.select().from(schema.budget)).filter((b) => b.month === "2026-12-01" && b.categoryId === null);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(2_500_000);
    const audits = (await db.select().from(schema.auditLog)).filter((a) => a.entityType === "budget" && a.entityId === rows[0].id);
    expect(audits.map((a) => a.action)).toEqual(["create", "update"]);
  });

  it("rejects bad amounts and non-expense categories", async () => {
    await expect(setBudget(db, { month: "2026-12", categoryId: null, amount: -1 })).rejects.toThrow(LedgerError);
    await expect(setBudget(db, { month: "2026-12", categoryId: null, amount: 1.5 })).rejects.toThrow(LedgerError);
    const income = (await listCategories(db, "income"))[0].id;
    await expect(setBudget(db, { month: "2026-12", categoryId: income, amount: 1000 })).rejects.toThrow(LedgerError);
  });

  it("clears a budget", async () => {
    await clearBudget(db, "2026-12", cats["Makan & Minum"]);
    const o = await getBudgetOverview(db, "2026-12", NOW);
    expect(o.categories.find((c) => c.name === "Makan & Minum")?.hasBudget).toBe(false);
    await clearBudget(db, "2026-12", cats["Makan & Minum"]); // nothing left, no error
  });

  it("copies the previous month once, and only into an empty month", async () => {
    expect(await copyBudgetsFromPreviousMonth(db, "2027-03")).toBe(2); // total + Nongkrong from December
    expect(await copyBudgetsFromPreviousMonth(db, "2027-03")).toBe(0);
    expect(await copyBudgetsFromPreviousMonth(db, "2026-01")).toBe(0); // nothing earlier
    expect((await getBudgetOverview(db, "2027-03", NOW)).total?.amount).toBe(2_500_000);
  });
});

describe("split expenses", () => {
  it("count Abid's items and a proportional part of tax (stored as named adjustment items)", async () => {
    const t = await createTransaction(db, {
      type: "expense",
      occurredAt: new Date("2026-10-05T05:00:00Z"),
      totalAmount: 110_000,
      paidFromAccountId: bca,
      fundedBy: "abid",
      borneBy: "split",
      categoryId: cats["Makan"],
      items: [
        { name: "Nasi", unitPrice: 60_000, lineAmount: 60_000, borneBy: "personal_abid" },
        { name: "Teh", unitPrice: 40_000, lineAmount: 40_000, borneBy: "shared" },
      ],
      adjustments: [{ name: "Pajak dan service", amount: 10_000 }],
    });
    expect(t.created).toBe(true);
    const o = await getBudgetOverview(db, "2026-10", NOW);
    expect(o.spentTotal).toBe(88_000);
  });
});
