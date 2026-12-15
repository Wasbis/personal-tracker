// Transaction service for income and expense (docs/02 section 5, R1 to R6). Transfers live in transfer.ts.
// One DB transaction writes the transaction, its items, the two ledger entries, and the reimbursements (R4).
import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import {
  account,
  auditLog,
  category,
  ledgerEntry,
  merchant,
  party,
  reimbursement,
  reimbursementSettlement,
  transaction,
  transactionItem,
} from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { LedgerError } from "./errors";
import { calculateReimbursements, type PartyCode } from "./reimbursement";

const MAX_AMOUNT = 1_000_000_000_000;
const amount = z.int().positive().max(MAX_AMOUNT);

const itemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.int().min(1).default(1),
  unitPrice: z.int(),
  lineAmount: z.int(),
  categoryId: z.uuid().optional(),
  borneBy: z.enum(["shared", "personal_abid", "personal_x"]).default("shared"),
});

/** Tax, service charge, or discount (negative). Stored as a named item, spread over bearers by proportion (R3, R4). */
const adjustmentSchema = z.object({ name: z.string().trim().min(1).max(80), amount: z.int().refine((n) => n !== 0) });

const common = {
  id: z.uuid().optional(),
  occurredAt: z.date(),
  totalAmount: amount,
  merchantName: z.string().trim().max(80).optional(),
  categoryId: z.uuid().optional(),
  note: z.string().trim().max(200).optional(),
  source: z.enum(["manual", "quick"]).default("manual"),
};

const expenseSchema = z.object({
  ...common,
  type: z.literal("expense"),
  paidFromAccountId: z.uuid(),
  fundedBy: z.enum(["abid", "x", "pool"]),
  borneBy: z.enum(["shared", "personal_abid", "personal_x", "split"]),
  items: z.array(itemSchema).max(100).default([]),
  adjustments: z.array(adjustmentSchema).max(10).default([]),
});

const incomeSchema = z.object({ ...common, type: z.literal("income"), toAccountId: z.uuid() });

const transactionSchema = z.discriminatedUnion("type", [expenseSchema, incomeSchema]);

export type TransactionInput = z.input<typeof transactionSchema>;

export type CreatedTransaction = {
  id: string;
  created: boolean;
  reimbursements: Array<{ creditor: PartyCode; debtor: PartyCode; amount: number }>;
};

const normalizeMerchant = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Creates an income or expense. A client-supplied id makes retries idempotent (D-024): the same id returns
 * the existing transaction and writes nothing.
 */
export async function createTransaction(db: Db, input: TransactionInput): Promise<CreatedTransaction> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) {
    throw new LedgerError(parsed.error.issues.some((i) => i.path[0] === "totalAmount") ? "INVALID_AMOUNT" : "INVALID_INPUT");
  }
  const v = parsed.data;
  const isExpense = v.type === "expense";

  // Pure math first: fails before touching the database.
  const drafts = isExpense
    ? calculateReimbursements({
        totalAmount: v.totalAmount,
        fundedBy: v.fundedBy,
        borneBy: v.borneBy,
        items: v.items,
        adjustments: v.adjustments,
      })
    : [];
  if (isExpense && v.borneBy !== "split" && v.items.length + v.adjustments.length > 0) {
    const sum = v.items.reduce((s, i) => s + i.lineAmount, 0) + v.adjustments.reduce((s, a) => s + a.amount, 0);
    if (sum !== v.totalAmount) throw new LedgerError("ITEMS_MISMATCH");
  }

  return db.transaction(async (tx) => {
    const accountId = isExpense ? v.paidFromAccountId : v.toAccountId;
    const [acc] = await tx
      .select({ id: account.id, archived: account.archived })
      .from(account)
      .where(and(eq(account.id, accountId), isNull(account.deletedAt), eq(account.isSystem, false)));
    if (!acc) throw new LedgerError("ACCOUNT_NOT_FOUND");
    if (acc.archived) throw new LedgerError("ACCOUNT_ARCHIVED");

    const categoryIds = [v.categoryId, ...(isExpense ? v.items.map((i) => i.categoryId) : [])].filter(
      (c): c is string => !!c,
    );
    if (categoryIds.length > 0) {
      const unique = [...new Set(categoryIds)];
      const found = await tx
        .select({ id: category.id })
        .from(category)
        .where(and(inArray(category.id, unique), eq(category.kind, v.type), isNull(category.deletedAt)));
      if (found.length !== unique.length) throw new LedgerError("CATEGORY_NOT_FOUND");
    }

    const partyRows = await tx.select({ id: party.id, code: party.code }).from(party);
    const partyId = (code: PartyCode) => partyRows.find((p) => p.code === code)?.id as string;

    const [external] = await tx
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.type, "external"), eq(account.isSystem, true)));
    if (!external) throw new LedgerError("ACCOUNT_NOT_FOUND");

    let merchantId: string | null = null;
    if (v.merchantName) {
      const normalizedName = normalizeMerchant(v.merchantName);
      await tx.insert(merchant).values({ displayName: v.merchantName, normalizedName }).onConflictDoNothing();
      const [m] = await tx.select({ id: merchant.id }).from(merchant).where(eq(merchant.normalizedName, normalizedName));
      merchantId = m.id;
    }

    const [created] = await tx
      .insert(transaction)
      .values({
        ...(v.id ? { id: v.id } : {}),
        type: v.type,
        occurredAt: v.occurredAt,
        totalAmount: v.totalAmount,
        merchantId,
        categoryId: v.categoryId ?? null,
        paidFromAccountId: isExpense ? v.paidFromAccountId : null,
        fundedByPartyId: isExpense ? partyId(v.fundedBy) : null,
        borneBy: isExpense ? v.borneBy : null,
        reimbursementStatus: drafts.length > 0 ? "pending" : "none",
        note: v.note || null,
        source: v.source,
      })
      .onConflictDoNothing()
      .returning({ id: transaction.id });
    if (!created) return { id: v.id as string, created: false, reimbursements: [] };

    // Expense: money leaves the account, the external account takes the other side. Income is the mirror.
    const signed = isExpense ? -v.totalAmount : v.totalAmount;
    await tx.insert(ledgerEntry).values([
      { transactionId: created.id, accountId, amount: signed },
      { transactionId: created.id, accountId: external.id, amount: -signed },
    ]);

    if (isExpense) {
      const lines = [
        ...v.items.map((i) => ({ ...i, categoryId: i.categoryId ?? null })),
        ...v.adjustments.map((a) => ({
          name: a.name,
          quantity: 1,
          unitPrice: a.amount,
          lineAmount: a.amount,
          categoryId: null,
          borneBy: "shared" as const,
        })),
      ];
      if (lines.length > 0) {
        await tx.insert(transactionItem).values(lines.map((l, i) => ({ ...l, transactionId: created.id, sortOrder: i })));
      }
      if (drafts.length > 0) {
        await tx.insert(reimbursement).values(
          drafts.map((d) => ({
            transactionId: created.id,
            creditorPartyId: partyId(d.creditor),
            debtorPartyId: partyId(d.debtor),
            amount: d.amount,
          })),
        );
      }
    }

    await tx.insert(auditLog).values({
      entityType: "transaction",
      entityId: created.id,
      action: "create",
      after: { type: v.type, totalAmount: v.totalAmount, reimbursements: drafts },
      source: v.source,
    });
    return { id: created.id, created: true, reimbursements: drafts };
  });
}

/** Soft delete (R5, R6). Reimbursements become void. Blocked once any settlement exists. */
export async function deleteTransaction(db: Db, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: transaction.id, type: transaction.type, totalAmount: transaction.totalAmount })
      .from(transaction)
      .where(and(eq(transaction.id, id), isNull(transaction.deletedAt)));
    if (!row) throw new LedgerError("TRANSACTION_NOT_FOUND");
    if (row.type !== "expense" && row.type !== "income") throw new LedgerError("NOT_SUPPORTED");

    const [settled] = await tx
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(reimbursementSettlement)
      .innerJoin(reimbursement, eq(reimbursement.id, reimbursementSettlement.reimbursementId))
      .where(eq(reimbursement.transactionId, id));
    if (settled.n > 0) throw new LedgerError("SETTLEMENT_LOCKED");

    const now = new Date();
    await tx.update(transaction).set({ deletedAt: now, updatedAt: now, reimbursementStatus: "none" }).where(eq(transaction.id, id));
    await tx.update(reimbursement).set({ status: "void", updatedAt: now }).where(eq(reimbursement.transactionId, id));
    await tx.insert(auditLog).values({
      entityType: "transaction",
      entityId: id,
      action: "delete",
      before: { type: row.type, totalAmount: row.totalAmount },
      source: "manual",
    });
  });
}

export type TransactionListItem = {
  id: string;
  type: string;
  occurredAt: Date;
  totalAmount: number;
  merchantName: string | null;
  categoryName: string | null;
  accountName: string | null;
  reimbursementStatus: string;
  note: string | null;
};

/** Newest first, cursor pagination on (occurred_at, id). Excludes soft-deleted rows. Cursor is an opaque string. */
export async function listTransactions(
  db: Db,
  options: { limit?: number; cursor?: string; accountId?: string } = {},
): Promise<{ items: TransactionListItem[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  let cursorWhere;
  if (options.cursor) {
    const [at, cid] = Buffer.from(options.cursor, "base64url").toString().split("|");
    const date = new Date(at);
    if (Number.isNaN(date.getTime()) || !z.uuid().safeParse(cid).success) throw new LedgerError("INVALID_INPUT");
    cursorWhere = or(
      lt(transaction.occurredAt, date),
      and(eq(transaction.occurredAt, date), lt(transaction.id, cid)),
    );
  }
  const onAccount = options.accountId
    ? sql`exists (select 1 from ${ledgerEntry} where ${ledgerEntry.transactionId} = ${transaction.id} and ${ledgerEntry.accountId} = ${options.accountId})`
    : undefined;

  const rows = await db
    .select({
      id: transaction.id,
      type: transaction.type,
      occurredAt: transaction.occurredAt,
      totalAmount: transaction.totalAmount,
      merchantName: merchant.displayName,
      categoryName: category.name,
      accountName: account.name,
      reimbursementStatus: transaction.reimbursementStatus,
      note: transaction.note,
    })
    .from(transaction)
    .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .leftJoin(account, eq(account.id, transaction.paidFromAccountId))
    .where(and(isNull(transaction.deletedAt), cursorWhere, onAccount))
    .orderBy(desc(transaction.occurredAt), desc(transaction.id))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last ? Buffer.from(`${last.occurredAt.toISOString()}|${last.id}`).toString("base64url") : null;
  return { items: page, nextCursor };
}

export type TransactionDetail = TransactionListItem & {
  fundedBy: PartyCode | null;
  borneBy: string | null;
  source: string;
  items: Array<{ name: string; quantity: number; lineAmount: number; borneBy: string }>;
  ledger: Array<{ accountName: string; amount: number }>;
  reimbursements: Array<{
    id: string;
    creditor: PartyCode;
    debtor: PartyCode;
    amount: number;
    settledAmount: number;
    status: string;
  }>;
};

export async function getTransaction(db: Db, id: string): Promise<TransactionDetail | null> {
  const [base] = await db
    .select({
      id: transaction.id,
      type: transaction.type,
      occurredAt: transaction.occurredAt,
      totalAmount: transaction.totalAmount,
      merchantName: merchant.displayName,
      categoryName: category.name,
      accountName: account.name,
      reimbursementStatus: transaction.reimbursementStatus,
      note: transaction.note,
      fundedBy: party.code,
      borneBy: transaction.borneBy,
      source: transaction.source,
    })
    .from(transaction)
    .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .leftJoin(account, eq(account.id, transaction.paidFromAccountId))
    .leftJoin(party, eq(party.id, transaction.fundedByPartyId))
    .where(and(eq(transaction.id, id), isNull(transaction.deletedAt)));
  if (!base) return null;

  const creditor = party;
  const [items, ledger, reimbursementRows, parties] = await Promise.all([
    db
      .select({
        name: transactionItem.name,
        quantity: transactionItem.quantity,
        lineAmount: transactionItem.lineAmount,
        borneBy: transactionItem.borneBy,
      })
      .from(transactionItem)
      .where(eq(transactionItem.transactionId, id))
      .orderBy(transactionItem.sortOrder),
    db
      .select({ accountName: account.name, amount: ledgerEntry.amount })
      .from(ledgerEntry)
      .innerJoin(account, eq(account.id, ledgerEntry.accountId))
      .where(eq(ledgerEntry.transactionId, id)),
    db.select().from(reimbursement).where(eq(reimbursement.transactionId, id)),
    db.select({ id: creditor.id, code: creditor.code }).from(creditor),
  ]);
  const codeOf = (partyId: string) => parties.find((p) => p.id === partyId)?.code as PartyCode;

  return {
    ...base,
    fundedBy: base.fundedBy as PartyCode | null,
    items,
    ledger,
    reimbursements: reimbursementRows.map((r) => ({
      id: r.id,
      creditor: codeOf(r.creditorPartyId),
      debtor: codeOf(r.debtorPartyId),
      amount: r.amount,
      settledAmount: r.settledAmount,
      status: r.status,
    })),
  };
}

export type CategoryOption = { id: string; name: string; parentId: string | null };

/** Categories of one kind, parents first then children, for a two-level picker. */
export async function listCategories(db: Db, kind: "income" | "expense"): Promise<CategoryOption[]> {
  const rows = await db
    .select({ id: category.id, name: category.name, parentId: category.parentId })
    .from(category)
    .where(and(eq(category.kind, kind), isNull(category.deletedAt)))
    .orderBy(category.name);
  const parents = rows.filter((r) => !r.parentId);
  return parents.flatMap((p) => [p, ...rows.filter((r) => r.parentId === p.id)]);
}
