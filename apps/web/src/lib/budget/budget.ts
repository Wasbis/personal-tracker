// Monthly budget and progress (docs/02 R13, W2-05).
// Spent counts only expenses (transfers, settlements, and income never count), and only the part Abid bears:
// personal_abid in full, plus the shared part at the configured percentage (Q-009).
import { and, asc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { auditLog, budget, category, setting, transaction, transactionItem } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { jakartaDate } from "@/lib/ledger/dates";
import { LedgerError } from "@/lib/ledger/errors";
import { allocateCosts, type BorneBy, type ItemBorneBy } from "@/lib/ledger/reimbursement";

export const SHARED_SHARE_KEY = "budget.shared_share_percent";
export const DEFAULT_SHARED_SHARE_PERCENT = 50;
// Names the transaction form gives to tax/service and discount lines (keuangan/actions.ts). Coupled by name until the
// schema gets an explicit item kind, which needs a migration and the owner's approval.
const ADJUSTMENT_NAMES = new Set(["Pajak dan service", "Diskon"]);

// ---------- Pure helpers ----------

/** "2026-12" to its first day "2026-12-01", or null when malformed. */
export function monthStart(month: string): string | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  return m ? `${m[1]}-${m[2]}-01` : null;
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The last `count` month keys ending at `current`, oldest first: recentMonths("2026-12", 3) is 2026-10, 2026-11, 2026-12. */
export function recentMonths(current: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => addMonths(current, i - (count - 1)));
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-12" to "Des". Empty string when malformed. */
export function shortMonthLabel(month: string): string {
  const m = /^\d{4}-(0[1-9]|1[0-2])$/.exec(month);
  return m ? SHORT_MONTHS[Number(m[1]) - 1] : "";
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The instants where a Jakarta calendar month starts and ends, as [from, to). */
export function monthRange(month: string): { from: Date; to: Date } {
  const from = new Date(`${month}-01T00:00:00+07:00`);
  const to = new Date(`${addMonths(month, 1)}-01T00:00:00+07:00`);
  return { from, to };
}

/** Days left in the month counting today, min 1 (R13). Future month: all its days. Past month: null (no daily figure). */
export function daysRemaining(month: string, today: string): number | null {
  const current = today.slice(0, 7);
  if (month > current) return daysInMonth(month);
  if (month < current) return null;
  return Math.max(1, daysInMonth(month) - Number(today.slice(8, 10)) + 1);
}

export type BudgetStatus = "ok" | "warn" | "over";
export type BudgetLine = {
  amount: number;
  spent: number;
  remaining: number;
  /** Null for a past month, where a daily allowance means nothing. */
  perDay: number | null;
  /** Null when the budget is Rp 0. */
  percent: number | null;
  status: BudgetStatus;
};

export function calculateBudgetLine(amount: number, spent: number, daysLeft: number | null): BudgetLine {
  const remaining = amount - spent;
  const percent = amount > 0 ? Math.round((spent / amount) * 100) : null;
  const status: BudgetStatus = spent > amount || (amount === 0 && spent > 0) ? "over" : percent !== null && percent >= 80 ? "warn" : "ok";
  return {
    amount,
    spent,
    remaining,
    perDay: daysLeft === null ? null : remaining > 0 ? Math.floor(remaining / daysLeft) : 0,
    percent,
    status,
  };
}

/** Abid's part of one expense: personal_abid in full plus the shared part at `sharedPercent` (Q-009). */
export function abidPortion(input: {
  totalAmount: number;
  borneBy: BorneBy;
  items?: Array<{ lineAmount: number; borneBy: ItemBorneBy }>;
  adjustments?: Array<{ amount: number }>;
  sharedPercent: number;
}): number {
  const shares = allocateCosts(input);
  return (shares.abid ?? 0) + Math.round(((shares.pool ?? 0) * input.sharedPercent) / 100);
}

// ---------- Settings ----------

export async function getSharedSharePercent(db: Db): Promise<number> {
  const [row] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, SHARED_SHARE_KEY));
  const parsed = z.int().min(0).max(100).safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT_SHARED_SHARE_PERCENT;
}

export async function setSharedSharePercent(db: Db, percent: number): Promise<void> {
  const parsed = z.int().min(0).max(100).safeParse(percent);
  if (!parsed.success) throw new LedgerError("INVALID_PERCENT");
  await db
    .insert(setting)
    .values({ key: SHARED_SHARE_KEY, value: parsed.data })
    .onConflictDoUpdate({ target: setting.key, set: { value: parsed.data, updatedAt: new Date() } });
}

// ---------- Spending ----------

type Spent = { total: number; byCategory: Map<string | null, number> };

/** Abid's expense per category for one Jakarta month. Key null holds uncategorised spending. */
export async function monthlySpent(db: Db, month: string, sharedPercent: number): Promise<Spent> {
  const { from, to } = monthRange(month);
  const rows = await db
    .select({ id: transaction.id, categoryId: transaction.categoryId, totalAmount: transaction.totalAmount, borneBy: transaction.borneBy })
    .from(transaction)
    .where(and(eq(transaction.type, "expense"), isNull(transaction.deletedAt), gte(transaction.occurredAt, from), lt(transaction.occurredAt, to)));

  const splitIds = rows.filter((r) => r.borneBy === "split").map((r) => r.id);
  const items = splitIds.length === 0 ? [] : await db.select().from(transactionItem).where(inArray(transactionItem.transactionId, splitIds));

  const byCategory = new Map<string | null, number>();
  let total = 0;
  for (const r of rows) {
    const own = items.filter((i) => i.transactionId === r.id);
    // Tax, service, and discount are stored as named shared items (transactions.ts writeBody). Allocation spreads
    // them in proportion to the real items, so they must be passed as adjustments, not as items.
    const adjustments = own.filter((i) => ADJUSTMENT_NAMES.has(i.name) && i.categoryId === null);
    const real = own.filter((i) => !adjustments.includes(i));
    const portion = abidPortion({
      totalAmount: r.totalAmount,
      borneBy: r.borneBy as BorneBy,
      items: real.map((i) => ({ lineAmount: i.lineAmount, borneBy: i.borneBy as ItemBorneBy })),
      adjustments: adjustments.map((i) => ({ amount: i.lineAmount })),
      sharedPercent,
    });
    total += portion;
    byCategory.set(r.categoryId, (byCategory.get(r.categoryId) ?? 0) + portion);
  }
  return { total, byCategory };
}

// ---------- Budgets ----------

export type BudgetCategoryLine = BudgetLine & {
  categoryId: string;
  name: string;
  parentId: string | null;
  /** False when the category has spending but no budget set. */
  hasBudget: boolean;
};

export type BudgetOverview = {
  month: string;
  sharedPercent: number;
  daysLeft: number | null;
  /** Null when no total budget is set. */
  total: BudgetLine | null;
  /** All of Abid's spending this month, with or without a budget. */
  spentTotal: number;
  uncategorisedSpent: number;
  categories: BudgetCategoryLine[];
};

export async function getBudgetOverview(db: Db, month: string, now: Date): Promise<BudgetOverview> {
  const start = monthStart(month);
  if (!start) throw new LedgerError("INVALID_MONTH");
  const sharedPercent = await getSharedSharePercent(db);
  const daysLeft = daysRemaining(month, jakartaDate(now));

  const [rows, categories, spent] = await Promise.all([
    db.select({ categoryId: budget.categoryId, amount: budget.amount }).from(budget).where(eq(budget.month, start)),
    db
      .select({ id: category.id, name: category.name, parentId: category.parentId })
      .from(category)
      .where(and(eq(category.kind, "expense"), isNull(category.deletedAt)))
      .orderBy(asc(category.name)),
    monthlySpent(db, month, sharedPercent),
  ]);
  const budgetOf = new Map(rows.filter((r) => r.categoryId !== null).map((r) => [r.categoryId as string, r.amount]));
  const totalAmount = rows.find((r) => r.categoryId === null)?.amount ?? null;

  // A category's spending includes its children (R13).
  const spentIn = (id: string) =>
    (spent.byCategory.get(id) ?? 0) + categories.filter((c) => c.parentId === id).reduce((sum, c) => sum + (spent.byCategory.get(c.id) ?? 0), 0);

  const lines: BudgetCategoryLine[] = categories
    .filter((c) => budgetOf.has(c.id) || spentIn(c.id) > 0)
    .map((c) => ({
      ...calculateBudgetLine(budgetOf.get(c.id) ?? 0, spentIn(c.id), daysLeft),
      categoryId: c.id,
      name: c.name,
      parentId: c.parentId,
      hasBudget: budgetOf.has(c.id),
    }));

  return {
    month,
    sharedPercent,
    daysLeft,
    total: totalAmount === null ? null : calculateBudgetLine(totalAmount, spent.total, daysLeft),
    spentTotal: spent.total,
    uncategorisedSpent: spent.byCategory.get(null) ?? 0,
    categories: lines,
  };
}

const budgetSchema = z.object({
  month: z.string().refine((m) => monthStart(m) !== null),
  categoryId: z.uuid().nullable(),
  amount: z.int().min(0).max(1_000_000_000_000),
});
export type BudgetInput = z.input<typeof budgetSchema>;

/** Sets a monthly budget for one category, or the monthly total when categoryId is null. */
export async function setBudget(db: Db, input: BudgetInput): Promise<void> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) throw new LedgerError(parsed.error.issues.some((i) => i.path[0] === "month") ? "INVALID_MONTH" : "INVALID_AMOUNT");
  const { categoryId, amount } = parsed.data;
  const month = monthStart(parsed.data.month) as string;

  await db.transaction(async (tx) => {
    if (categoryId) {
      const [c] = await tx
        .select({ id: category.id })
        .from(category)
        .where(and(eq(category.id, categoryId), eq(category.kind, "expense"), isNull(category.deletedAt)));
      if (!c) throw new LedgerError("CATEGORY_NOT_FOUND");
    }
    const where = and(eq(budget.month, month), categoryId ? eq(budget.categoryId, categoryId) : isNull(budget.categoryId));
    const [existing] = await tx.select({ id: budget.id, amount: budget.amount }).from(budget).where(where);
    let id: string;
    if (existing) {
      id = existing.id;
      await tx.update(budget).set({ amount, updatedAt: new Date() }).where(eq(budget.id, id));
    } else {
      [{ id }] = await tx.insert(budget).values({ month, categoryId, amount }).returning({ id: budget.id });
    }
    await tx.insert(auditLog).values({
      entityType: "budget",
      entityId: id,
      action: existing ? "update" : "create",
      before: existing ? { amount: existing.amount } : null,
      after: { month, categoryId, amount },
      source: "manual",
    });
  });
}

/** Removes a budget so the category no longer has a limit that month. */
export async function clearBudget(db: Db, month: string, categoryId: string | null): Promise<void> {
  const start = monthStart(month);
  if (!start) throw new LedgerError("INVALID_MONTH");
  await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(budget)
      .where(and(eq(budget.month, start), categoryId ? eq(budget.categoryId, categoryId) : isNull(budget.categoryId)))
      .returning({ id: budget.id, amount: budget.amount });
    if (!row) return;
    await tx.insert(auditLog).values({ entityType: "budget", entityId: row.id, action: "delete", before: { month: start, categoryId, amount: row.amount }, source: "manual" });
  });
}

/**
 * Copies the budgets of the latest earlier month that has any into this month, only where this month has none yet.
 * Returns how many rows were copied.
 */
export async function copyBudgetsFromPreviousMonth(db: Db, month: string): Promise<number> {
  const start = monthStart(month);
  if (!start) throw new LedgerError("INVALID_MONTH");
  return db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: budget.id }).from(budget).where(eq(budget.month, start)).limit(1);
    if (existing) return 0;
    const [latest] = await tx.select({ month: budget.month }).from(budget).where(lt(budget.month, start)).orderBy(sql`${budget.month} DESC`).limit(1);
    if (!latest) return 0;
    const source = await tx.select({ categoryId: budget.categoryId, amount: budget.amount }).from(budget).where(eq(budget.month, latest.month));
    await tx.insert(budget).values(source.map((s) => ({ ...s, month: start })));
    return source.length;
  });
}
