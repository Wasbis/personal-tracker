import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, SEED_IDS, type Db } from "@/lib/db/seed";
import { createAccount, getAccount, listAccounts, summarizeAccounts } from "./accounts";
import { LedgerError } from "./errors";
import { createTransfer } from "./transfer";
import { createTransaction, deleteTransaction, getTransaction, listCategories, listTransactions, updateTransaction } from "./transactions";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
const AT = new Date("2026-11-10T07:32:00Z");

let bca: string;
let gopay: string;
let makan: string;
let gaji: string;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  bca = (await createAccount(db, { name: "BCA", type: "bank", ownerPartyCode: "abid", openingBalance: 5_000_000 })).id;
  gopay = (await createAccount(db, { name: "GoPay", type: "ewallet", ownerPartyCode: "x", openingBalance: 1_000_000 })).id;
  makan = (await listCategories(db, "expense")).find((c) => c.name === "Makan")!.id;
  gaji = (await listCategories(db, "income")).find((c) => c.name === "Gaji")!.id;
}, 60_000);

const balance = async (id: string) => (await getAccount(db, id))!.balance;
const totalBalance = async () => Object.values(summarizeAccounts(await listAccounts(db)).byParty).reduce((a, b) => a + b, 0);
const ledgerSum = async (txId: string) =>
  (await pg.select().from(schema.ledgerEntry).where(eq(schema.ledgerEntry.transactionId, txId))).reduce(
    (s, e) => s + e.amount,
    0,
  );

describe("createTransaction: ledger", () => {
  it("expense lowers the account and the ledger sums to zero (R1)", async () => {
    const before = await balance(bca);
    const r = await createTransaction(db, {
      type: "expense", occurredAt: AT, totalAmount: 200_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "shared",
      categoryId: makan, merchantName: "Resto Padi",
    });
    expect(r.created).toBe(true);
    expect(await balance(bca)).toBe(before - 200_000);
    expect(await ledgerSum(r.id)).toBe(0);
  });

  it("income raises the account", async () => {
    const before = await balance(bca);
    const r = await createTransaction(db, { type: "income", occurredAt: AT, totalAmount: 3_000_000, toAccountId: bca, categoryId: gaji });
    expect(await balance(bca)).toBe(before + 3_000_000);
    expect(await ledgerSum(r.id)).toBe(0);
  });

  it("a transfer does not change the total across all accounts, an expense does", async () => {
    const before = await totalBalance();
    await createTransfer(db, { fromAccountId: bca, toAccountId: gopay, amount: 100_000, occurredAt: AT });
    expect(await totalBalance()).toBe(before);
    await createTransaction(db, { type: "expense", occurredAt: AT, totalAmount: 10_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "personal_abid" });
    expect(await totalBalance()).toBe(before - 10_000);
  });

  it("is idempotent for the same client id", async () => {
    const input = { id: "0192f0c1-0000-7000-8000-000000000001", type: "expense" as const, occurredAt: AT, totalAmount: 5_000, paidFromAccountId: bca, fundedBy: "abid" as const, borneBy: "personal_abid" as const };
    const before = await balance(bca);
    expect((await createTransaction(db, input)).created).toBe(true);
    expect((await createTransaction(db, input)).created).toBe(false);
    expect(await balance(bca)).toBe(before - 5_000);
  });
});

describe("createTransaction: reimbursements (docs/02 section 7)", () => {
  const rows = async (txId: string) => (await getTransaction(db, txId))!;

  it("S1: Abid pays shared, pool owes Abid", async () => {
    const r = await createTransaction(db, { type: "expense", occurredAt: AT, totalAmount: 200_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "shared" });
    const t = await rows(r.id);
    expect(t.reimbursementStatus).toBe("pending");
    expect(t.reimbursements).toMatchObject([{ creditor: "abid", debtor: "pool", amount: 200_000, status: "pending" }]);
  });

  it("S3: pool pays shared, no reimbursement", async () => {
    const r = await createTransaction(db, { type: "expense", occurredAt: AT, totalAmount: 300_000, paidFromAccountId: SEED_IDS.accountPool, fundedBy: "pool", borneBy: "shared" });
    const t = await rows(r.id);
    expect(t.reimbursementStatus).toBe("none");
    expect(t.reimbursements).toEqual([]);
  });

  it("S5: split receipt with tax saves items and two reimbursements", async () => {
    const r = await createTransaction(db, {
      type: "expense", occurredAt: AT, totalAmount: 330_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "split",
      items: [
        { name: "Nasi goreng", unitPrice: 45_000, lineAmount: 45_000, borneBy: "personal_abid" },
        { name: "Es teh", unitPrice: 15_000, lineAmount: 15_000, borneBy: "personal_abid" },
        { name: "Ayam bakar", unitPrice: 90_000, lineAmount: 90_000, borneBy: "shared" },
        { name: "Kopi susu", unitPrice: 30_000, lineAmount: 30_000, borneBy: "personal_x" },
        { name: "Pizza", unitPrice: 120_000, lineAmount: 120_000, borneBy: "shared" },
      ],
      adjustments: [{ name: "Pajak 10%", amount: 30_000 }],
    });
    const t = await rows(r.id);
    expect(t.items).toHaveLength(6);
    expect(t.items.reduce((s, i) => s + i.lineAmount, 0)).toBe(330_000);
    expect(t.reimbursements.map((x) => [x.debtor, x.amount]).sort()).toEqual([["pool", 231_000], ["x", 33_000]]);
    expect(await ledgerSum(r.id)).toBe(0);
  });

  it("rejects items that do not add up, and writes nothing", async () => {
    const before = await balance(bca);
    const bad = createTransaction(db, {
      type: "expense", occurredAt: AT, totalAmount: 100_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "split",
      items: [{ name: "A", unitPrice: 90_000, lineAmount: 90_000, borneBy: "shared" }],
    });
    await expect(bad).rejects.toMatchObject({ code: "ITEMS_MISMATCH" });
    expect(await balance(bca)).toBe(before);
  });
});

describe("createTransaction: validation", () => {
  const base = { type: "expense" as const, occurredAt: AT, totalAmount: 1_000, fundedBy: "abid" as const, borneBy: "shared" as const };

  it("rejects an unknown, system, or archived account", async () => {
    await expect(createTransaction(db, { ...base, paidFromAccountId: SEED_IDS.accountExternal })).rejects.toMatchObject({ code: "ACCOUNT_NOT_FOUND" });
    const old = (await createAccount(db, { name: "Lama", type: "cash", ownerPartyCode: "abid", openingBalance: 0 })).id;
    await db.update(schema.account).set({ archived: true }).where(eq(schema.account.id, old));
    await expect(createTransaction(db, { ...base, paidFromAccountId: old })).rejects.toMatchObject({ code: "ACCOUNT_ARCHIVED" });
  });

  it("rejects a category of the wrong kind", async () => {
    await expect(createTransaction(db, { ...base, paidFromAccountId: bca, categoryId: gaji })).rejects.toMatchObject({ code: "CATEGORY_NOT_FOUND" });
  });

  it("rejects non-positive and float amounts", async () => {
    for (const totalAmount of [0, -5, 10.5]) {
      await expect(createTransaction(db, { ...base, paidFromAccountId: bca, totalAmount })).rejects.toBeInstanceOf(LedgerError);
    }
  });
});

describe("deleteTransaction", () => {
  it("soft deletes, restores the balance, and voids reimbursements", async () => {
    const before = await balance(bca);
    const r = await createTransaction(db, { type: "expense", occurredAt: AT, totalAmount: 50_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "shared" });
    await deleteTransaction(db, r.id);
    expect(await balance(bca)).toBe(before);
    expect(await getTransaction(db, r.id)).toBeNull();
    const [row] = await pg.select().from(schema.reimbursement).where(eq(schema.reimbursement.transactionId, r.id));
    expect(row.status).toBe("void");
    await expect(deleteTransaction(db, r.id)).rejects.toMatchObject({ code: "TRANSACTION_NOT_FOUND" });
  });

  it("is blocked once a settlement exists", async () => {
    const r = await createTransaction(db, { type: "expense", occurredAt: AT, totalAmount: 40_000, paidFromAccountId: bca, fundedBy: "abid", borneBy: "shared" });
    const t = await createTransfer(db, { fromAccountId: gopay, toAccountId: bca, amount: 40_000, occurredAt: AT });
    const [reimb] = await pg.select().from(schema.reimbursement).where(eq(schema.reimbursement.transactionId, r.id));
    await pg.insert(schema.reimbursementSettlement).values({ reimbursementId: reimb.id, settlementTransactionId: t.id, appliedAmount: 40_000 });
    await expect(deleteTransaction(db, r.id)).rejects.toMatchObject({ code: "SETTLEMENT_LOCKED" });
  });
});

describe("updateTransaction (R6)", () => {
  const exp = (over: Record<string, unknown> = {}) => ({
    type: "expense" as const, occurredAt: AT, totalAmount: 100_000, paidFromAccountId: bca, fundedBy: "abid" as const,
    borneBy: "shared" as const, ...over,
  });

  it("changes amount and account: old account restored, new one charged, ledger still sums to zero", async () => {
    const r = await createTransaction(db, exp());
    const bcaAfterCreate = await balance(bca);
    const gopayBefore = await balance(gopay);
    await updateTransaction(db, r.id, exp({ totalAmount: 60_000, paidFromAccountId: gopay, fundedBy: "x" }));
    expect(await balance(bca)).toBe(bcaAfterCreate + 100_000);
    expect(await balance(gopay)).toBe(gopayBefore - 60_000);
    expect(await ledgerSum(r.id)).toBe(0);
    const t = (await getTransaction(db, r.id))!;
    expect(t.totalAmount).toBe(60_000);
    expect(t.accountId).toBe(gopay);
    expect(t.reimbursements).toMatchObject([{ creditor: "x", debtor: "pool", amount: 60_000 }]);
  });

  it("rebuilds reimbursements and the status when who bears the cost changes", async () => {
    const r = await createTransaction(db, exp());
    expect((await getTransaction(db, r.id))!.reimbursementStatus).toBe("pending");
    await updateTransaction(db, r.id, exp({ borneBy: "personal_abid" }));
    const t = (await getTransaction(db, r.id))!;
    expect(t.reimbursementStatus).toBe("none");
    expect(t.reimbursements).toEqual([]);
    await updateTransaction(db, r.id, exp({
      totalAmount: 330_000, borneBy: "split",
      items: [
        { name: "A", unitPrice: 100_000, lineAmount: 100_000, borneBy: "personal_abid" },
        { name: "B", unitPrice: 200_000, lineAmount: 200_000, borneBy: "shared" },
      ],
      adjustments: [{ name: "Pajak", amount: 30_000 }],
    }));
    const split = (await getTransaction(db, r.id))!;
    expect(split.items).toHaveLength(3);
    expect(split.reimbursements.map((x) => [x.debtor, x.amount])).toEqual([["pool", 220_000]]);
    await updateTransaction(db, r.id, exp({ totalAmount: 50_000, borneBy: "shared" }));
    expect((await getTransaction(db, r.id))!.items).toEqual([]);
  });

  it("edits income and keeps the other side of the ledger at zero", async () => {
    const before = await balance(bca);
    const r = await createTransaction(db, { type: "income", occurredAt: AT, totalAmount: 1_000_000, toAccountId: bca, categoryId: gaji });
    await updateTransaction(db, r.id, { type: "income", occurredAt: AT, totalAmount: 1_500_000, toAccountId: gopay, categoryId: gaji });
    expect(await balance(bca)).toBe(before);
    expect(await ledgerSum(r.id)).toBe(0);
    expect((await getTransaction(db, r.id))!.accountId).toBe(gopay);
  });

  it("is refused once a settlement exists", async () => {
    const r = await createTransaction(db, exp({ totalAmount: 20_000 }));
    const t = await createTransfer(db, { fromAccountId: gopay, toAccountId: bca, amount: 20_000, occurredAt: AT });
    const [reimb] = await pg.select().from(schema.reimbursement).where(eq(schema.reimbursement.transactionId, r.id));
    await pg.insert(schema.reimbursementSettlement).values({ reimbursementId: reimb.id, settlementTransactionId: t.id, appliedAmount: 20_000 });
    await expect(updateTransaction(db, r.id, exp({ totalAmount: 25_000 }))).rejects.toMatchObject({ code: "SETTLEMENT_LOCKED" });
    expect((await getTransaction(db, r.id))!.totalAmount).toBe(20_000);
  });

  it("rejects a type change, a missing or deleted transaction, and bad data, leaving the row untouched", async () => {
    const r = await createTransaction(db, exp({ totalAmount: 30_000 }));
    await expect(updateTransaction(db, r.id, { type: "income", occurredAt: AT, totalAmount: 30_000, toAccountId: bca })).rejects.toMatchObject({ code: "NOT_SUPPORTED" });
    await expect(updateTransaction(db, r.id, exp({ totalAmount: 0 }))).rejects.toMatchObject({ code: "INVALID_AMOUNT" });
    await expect(updateTransaction(db, r.id, exp({ categoryId: gaji }))).rejects.toMatchObject({ code: "CATEGORY_NOT_FOUND" });
    await expect(updateTransaction(db, "0192f0c1-0000-7000-8000-00000000ffff", exp())).rejects.toMatchObject({ code: "TRANSACTION_NOT_FOUND" });
    const before = await balance(bca);
    expect((await getTransaction(db, r.id))!.totalAmount).toBe(30_000);
    await deleteTransaction(db, r.id);
    await expect(updateTransaction(db, r.id, exp())).rejects.toMatchObject({ code: "TRANSACTION_NOT_FOUND" });
    expect(await balance(bca)).toBe(before + 30_000);
  });

  it("allows keeping an archived account on an old transaction but not moving to one", async () => {
    const old = (await createAccount(db, { name: "Dompet lama", type: "cash", ownerPartyCode: "abid", openingBalance: 100_000 })).id;
    const r = await createTransaction(db, exp({ paidFromAccountId: old, totalAmount: 100_000 }));
    await db.update(schema.account).set({ archived: true }).where(eq(schema.account.id, old));
    await updateTransaction(db, r.id, exp({ paidFromAccountId: old, totalAmount: 90_000 }));
    expect((await getTransaction(db, r.id))!.totalAmount).toBe(90_000);
    const other = await createTransaction(db, exp({ totalAmount: 1_000 }));
    await expect(updateTransaction(db, other.id, exp({ paidFromAccountId: old }))).rejects.toMatchObject({ code: "ACCOUNT_ARCHIVED" });
  });
});

describe("listTransactions", () => {
  it("is newest first, paginates without gaps or repeats, and hides deleted rows", async () => {
    const all: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listTransactions(db, { limit: 4, cursor });
      all.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(new Set(all).size).toBe(all.length);
    const full = await listTransactions(db, { limit: 100 });
    expect(all).toEqual(full.items.map((i) => i.id));
    const times = full.items.map((i) => i.occurredAt.getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("filters by account", async () => {
    const onGopay = await listTransactions(db, { accountId: gopay, limit: 100 });
    const expected = await pg.execute(sql`select distinct le.transaction_id as id from ledger_entry le
      join "transaction" t on t.id = le.transaction_id where le.account_id = ${gopay} and t.deleted_at is null`);
    expect(onGopay.items.map((i) => i.id).sort()).toEqual(expected.rows.map((r) => (r as { id: string }).id).sort());
    expect(onGopay.items.length).toBeGreaterThan(0);
  });

  it("names the receiving account on income rows", async () => {
    const r = await createTransaction(db, { type: "income", occurredAt: new Date("2026-12-01T00:00:00Z"), totalAmount: 7_000, toAccountId: gopay, categoryId: gaji });
    const row = (await listTransactions(db, { limit: 100 })).items.find((i) => i.id === r.id);
    expect(row?.accountName).toBe("GoPay");
  });

  it("rejects a malformed cursor", async () => {
    await expect(listTransactions(db, { cursor: "nonsense" })).rejects.toBeInstanceOf(LedgerError);
  });
});
