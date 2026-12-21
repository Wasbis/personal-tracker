import { PGlite } from "@electric-sql/pglite";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, SEED_IDS, type Db } from "@/lib/db/seed";
import {
  createAccount,
  getAccount,
  listAccounts,
  recentEntries,
  setAccountArchived,
  summarizeAccounts,
  type AccountWithBalance,
} from "./accounts";
import { jakartaDate, occurredAtFromDate } from "./dates";
import { LedgerError } from "./errors";
import { createTransfer } from "./transfer";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
const NOW = new Date("2026-11-20T10:00:00Z");

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
}, 60_000);

const open = (name: string, openingBalance = 0, extra: Partial<Parameters<typeof createAccount>[1]> = {}) =>
  createAccount(db, { name, type: "bank", ownerPartyCode: "abid", openingBalance, ...extra });

const balanceOf = async (id: string) => (await getAccount(db, id))?.balance;

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ name: "LedgerError", code });
}

describe("accounts and balances", () => {
  it("computes balance as opening balance plus ledger entries", async () => {
    const { id } = await open("BCA balance test", 1_000_000);
    expect(await balanceOf(id)).toBe(1_000_000);

    // A 250.000 expense paid from this account (ledger: account -250.000, external +250.000).
    await pg.transaction(async (tx) => {
      const [t] = await tx
        .insert(schema.transaction)
        .values({
          type: "expense",
          occurredAt: NOW,
          totalAmount: 250_000,
          fundedByPartyId: SEED_IDS.partyAbid,
          borneBy: "personal_abid",
        })
        .returning();
      await tx.insert(schema.ledgerEntry).values([
        { transactionId: t.id, accountId: id, amount: -250_000 },
        { transactionId: t.id, accountId: SEED_IDS.accountExternal, amount: 250_000 },
      ]);
    });
    expect(await balanceOf(id)).toBe(750_000);
  });

  it("ignores soft-deleted transactions", async () => {
    const { id } = await open("BCA deleted test", 500_000);
    let txId = "";
    await pg.transaction(async (tx) => {
      const [t] = await tx
        .insert(schema.transaction)
        .values({
          type: "expense",
          occurredAt: NOW,
          totalAmount: 100_000,
          fundedByPartyId: SEED_IDS.partyAbid,
          borneBy: "personal_abid",
        })
        .returning();
      txId = t.id;
      await tx.insert(schema.ledgerEntry).values([
        { transactionId: t.id, accountId: id, amount: -100_000 },
        { transactionId: t.id, accountId: SEED_IDS.accountExternal, amount: 100_000 },
      ]);
    });
    expect(await balanceOf(id)).toBe(400_000);
    await pg.update(schema.transaction).set({ deletedAt: NOW }).where(eq(schema.transaction.id, txId));
    expect(await balanceOf(id)).toBe(500_000);
  });

  it("never lists the system account and shows the virtual Dana Bersama account", async () => {
    const accounts = await listAccounts(db);
    expect(accounts.find((a) => a.type === "external")).toBeUndefined();
    expect(accounts.find((a) => a.id === SEED_IDS.accountPool)).toMatchObject({ isVirtual: true, ownerPartyCode: "pool" });
  });

  it("rejects a duplicate name for the same owner but allows it for another owner", async () => {
    await open("Dompet duplikat");
    await expectCode(open("  dompet DUPLIKAT "), "DUPLICATE_NAME");
    await expect(open("Dompet duplikat", 0, { ownerPartyCode: "x" })).resolves.toMatchObject({ created: true });
  });

  it("validates the opening balance sign by account type", async () => {
    await expectCode(open("Negatif bank", -1), "INVALID_INPUT");
    await expectCode(open("Kartu positif", 1, { type: "credit" }), "INVALID_INPUT");
    const { id } = await open("Kartu kredit tes", -2_000_000, { type: "credit" });
    expect(await balanceOf(id)).toBe(-2_000_000);
  });

  it("rejects empty names and unknown types", async () => {
    await expectCode(open("   "), "INVALID_INPUT");
    await expectCode(open("Aneh", 0, { type: "external" as never }), "INVALID_INPUT");
  });

  it("is idempotent when the client supplies the same id", async () => {
    const id = crypto.randomUUID();
    const first = await open("Idempoten", 0, { id });
    const again = await open("Idempoten", 0, { id });
    expect(first).toEqual({ id, created: true });
    expect(again).toEqual({ id, created: false });
    const rows = await pg.select({ n: count() }).from(schema.account).where(eq(schema.account.name, "Idempoten"));
    expect(rows[0].n).toBe(1);
  });

  it("writes an audit log entry for creation", async () => {
    const { id } = await open("Audit akun");
    const logs = await pg.select().from(schema.auditLog).where(eq(schema.auditLog.entityId, id));
    expect(logs.map((l) => l.action)).toEqual(["create"]);
  });
});

describe("transfer", () => {
  const total = async () => {
    const all = await listAccounts(db, { includeArchived: true });
    return all.reduce((sum, a) => sum + a.balance, 0);
  };
  const expenseCount = async () =>
    (await pg.select({ n: count() }).from(schema.transaction).where(eq(schema.transaction.type, "expense")))[0].n;

  it("moves money between accounts without changing the total and without creating an expense", async () => {
    const from = await open("Transfer asal", 1_000_000);
    const to = await open("Transfer tujuan", 200_000, { type: "ewallet" });
    const totalBefore = await total();
    const expensesBefore = await expenseCount();

    const { id, created } = await createTransfer(db, {
      fromAccountId: from.id,
      toAccountId: to.id,
      amount: 300_000,
      occurredAt: NOW,
      note: "isi GoPay",
    });
    expect(created).toBe(true);

    expect(await balanceOf(from.id)).toBe(700_000);
    expect(await balanceOf(to.id)).toBe(500_000);
    expect(await total()).toBe(totalBefore);
    expect(await expenseCount()).toBe(expensesBefore);

    const [tx] = await pg.select().from(schema.transaction).where(eq(schema.transaction.id, id));
    expect(tx).toMatchObject({
      type: "transfer",
      totalAmount: 300_000,
      categoryId: null,
      fundedByPartyId: null,
      borneBy: null,
    });
    const entries = await pg.select().from(schema.ledgerEntry).where(eq(schema.ledgerEntry.transactionId, id));
    expect(entries.reduce((s, e) => s + e.amount, 0)).toBe(0);
  });

  it("is idempotent for the same client id", async () => {
    const from = await open("Idem asal", 100_000);
    const to = await open("Idem tujuan");
    const id = crypto.randomUUID();
    const input = { id, fromAccountId: from.id, toAccountId: to.id, amount: 40_000, occurredAt: NOW };
    expect(await createTransfer(db, input)).toEqual({ id, created: true });
    expect(await createTransfer(db, input)).toEqual({ id, created: false });
    expect(await balanceOf(from.id)).toBe(60_000);
    expect(await balanceOf(to.id)).toBe(40_000);
  });

  it("allows a transfer that leaves the source negative (balance can lag reality)", async () => {
    const from = await open("Negatif asal", 10_000);
    const to = await open("Negatif tujuan");
    await createTransfer(db, { fromAccountId: from.id, toAccountId: to.id, amount: 50_000, occurredAt: NOW });
    expect(await balanceOf(from.id)).toBe(-40_000);
  });

  it("rejects invalid transfers", async () => {
    const a = await open("Valid A", 100_000);
    const b = await open("Valid B");
    const base = { fromAccountId: a.id, toAccountId: b.id, amount: 1_000, occurredAt: NOW };

    await expectCode(createTransfer(db, { ...base, toAccountId: a.id }), "SAME_ACCOUNT");
    await expectCode(createTransfer(db, { ...base, amount: 0 }), "INVALID_AMOUNT");
    await expectCode(createTransfer(db, { ...base, amount: -5 }), "INVALID_AMOUNT");
    await expectCode(createTransfer(db, { ...base, amount: 1.5 }), "INVALID_AMOUNT");
    await expectCode(createTransfer(db, { ...base, toAccountId: crypto.randomUUID() }), "ACCOUNT_NOT_FOUND");
    await expectCode(createTransfer(db, { ...base, toAccountId: SEED_IDS.accountExternal }), "ACCOUNT_NOT_FOUND");
    expect(await balanceOf(a.id)).toBe(100_000);
  });

  it("rejects a transfer involving an archived account", async () => {
    const a = await open("Arsip A", 100_000);
    const b = await open("Arsip B");
    await setAccountArchived(db, b.id, true);
    await expectCode(
      createTransfer(db, { fromAccountId: a.id, toAccountId: b.id, amount: 1_000, occurredAt: NOW }),
      "ACCOUNT_ARCHIVED",
    );
  });

  it("lists the transfer with its counterpart in recent entries", async () => {
    const from = await open("Riwayat asal", 100_000);
    const to = await open("Riwayat tujuan");
    await createTransfer(db, { fromAccountId: from.id, toAccountId: to.id, amount: 25_000, occurredAt: NOW });
    const entries = await recentEntries(db, from.id);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: "transfer", amount: -25_000, counterpartName: "Riwayat tujuan" });
  });

  it("rolls back the transfer when a later step in the same DB transaction fails", async () => {
    const from = await open("Rollback asal", 100_000);
    const before = (await pg.select({ n: count() }).from(schema.transaction))[0].n;
    // Make the final audit insert fail (NOT VALID: only new rows are checked) and expect no partial write.
    await pg.execute(sql`alter table audit_log add constraint audit_fail check (entity_type <> 'transaction') not valid`);
    try {
      const to = await open("Rollback tujuan");
      await expect(
        createTransfer(db, { fromAccountId: from.id, toAccountId: to.id, amount: 1_000, occurredAt: NOW }),
      ).rejects.toThrow();
    } finally {
      await pg.execute(sql`alter table audit_log drop constraint audit_fail`);
    }
    expect((await pg.select({ n: count() }).from(schema.transaction))[0].n).toBe(before);
    expect(await balanceOf(from.id)).toBe(100_000);
  });
});

describe("archive", () => {
  it("requires a zero balance to archive and lets the account be reactivated", async () => {
    const { id } = await open("Arsip saldo", 5_000);
    await expectCode(setAccountArchived(db, id, true), "BALANCE_NOT_ZERO");

    const empty = await open("Arsip kosong");
    await setAccountArchived(db, empty.id, true);
    expect((await listAccounts(db)).some((a) => a.id === empty.id)).toBe(false);
    expect((await listAccounts(db, { includeArchived: true })).some((a) => a.id === empty.id)).toBe(true);

    await setAccountArchived(db, empty.id, false);
    expect((await listAccounts(db)).some((a) => a.id === empty.id)).toBe(true);
  });

  it("protects Dana Bersama and unknown accounts", async () => {
    await expectCode(setAccountArchived(db, SEED_IDS.accountPool, true), "ACCOUNT_PROTECTED");
    await expectCode(setAccountArchived(db, crypto.randomUUID(), true), "ACCOUNT_NOT_FOUND");
    await expectCode(setAccountArchived(db, SEED_IDS.accountExternal, true), "ACCOUNT_NOT_FOUND");
  });
});

describe("summarizeAccounts", () => {
  const acc = (over: Partial<AccountWithBalance>): AccountWithBalance => ({
    id: "x",
    name: "n",
    type: "bank",
    ownerPartyCode: "abid",
    institutionName: null,
    institutionLogo: null,
    isVirtual: false,
    archived: false,
    openingBalance: 0,
    balance: 0,
    ...over,
  });

  it("counts only Abid's active accounts in net worth and subtracts credit card debt", () => {
    const summary = summarizeAccounts([
      acc({ balance: 5_000_000 }),
      acc({ type: "ewallet", balance: 500_000 }),
      acc({ type: "credit", balance: -1_200_000 }),
      acc({ balance: 9_999_999, archived: true }),
      acc({ ownerPartyCode: "x", balance: 700_000 }),
      acc({ ownerPartyCode: "pool", balance: -300_000, isVirtual: true }),
    ]);
    expect(summary.netWorthAmount).toBe(4_300_000);
    expect(summary.byType).toEqual({ bank: 5_000_000, ewallet: 500_000, credit: -1_200_000 });
    expect(summary.byParty).toEqual({ abid: 4_300_000, x: 700_000, pool: -300_000 });
  });
});

describe("Jakarta dates", () => {
  it("uses the Jakarta calendar day, which is ahead of UTC", () => {
    expect(jakartaDate(new Date("2026-11-20T18:00:00Z"))).toBe("2026-11-21");
    expect(jakartaDate(new Date("2026-11-20T16:59:00Z"))).toBe("2026-11-20");
  });

  it("keeps the current time for today and noon Jakarta for a past day", () => {
    expect(occurredAtFromDate("2026-11-20", NOW)).toEqual(NOW);
    expect(occurredAtFromDate("2026-11-18", NOW)?.toISOString()).toBe("2026-11-18T05:00:00.000Z");
  });

  it("rejects malformed, impossible and future dates", () => {
    expect(occurredAtFromDate("20-11-2026", NOW)).toBeNull();
    expect(occurredAtFromDate("2026-02-30", NOW)).toBeNull();
    expect(occurredAtFromDate("2026-11-21", NOW)).toBeNull();
  });
});

describe("LedgerError", () => {
  it("carries a user-facing Indonesian message", () => {
    expect(new LedgerError("SAME_ACCOUNT").message).toBe("Akun asal dan tujuan harus berbeda.");
  });
});
