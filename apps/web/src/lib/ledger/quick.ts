// Quick add support (W1-08, US-TRX-3): smart defaults and one-tap templates.
// Templates live in the `setting` key/value table, so no schema change is needed (D-031).
import { and, desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { account, category, setting, transaction } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { LedgerError } from "./errors";

const FREQUENT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_TEMPLATES = 12;
const TEMPLATES_KEY = "transaction_templates";

export type QuickDefaults = {
  /** Account of the latest expense, or null when there is no history yet. */
  lastAccountId: string | null;
  /** Expense categories used most in the last 90 days, most used first. */
  frequentCategoryIds: string[];
};

export async function getQuickDefaults(db: Db, now: Date, limit = 6): Promise<QuickDefaults> {
  const [last] = await db
    .select({ accountId: transaction.paidFromAccountId })
    .from(transaction)
    .innerJoin(account, eq(account.id, transaction.paidFromAccountId))
    .where(and(eq(transaction.type, "expense"), isNull(transaction.deletedAt), eq(account.archived, false), isNull(account.deletedAt)))
    .orderBy(desc(transaction.occurredAt), desc(transaction.createdAt))
    .limit(1);

  const uses = sql<number>`count(*)`.mapWith(Number);
  const frequent = await db
    .select({ id: category.id, uses })
    .from(transaction)
    .innerJoin(category, eq(category.id, transaction.categoryId))
    .where(
      and(
        eq(transaction.type, "expense"),
        isNull(transaction.deletedAt),
        isNull(category.deletedAt),
        isNotNull(transaction.categoryId),
        gte(transaction.occurredAt, new Date(now.getTime() - FREQUENT_WINDOW_MS)),
      ),
    )
    .groupBy(category.id)
    .orderBy(desc(uses), category.name)
    .limit(limit);

  return { lastAccountId: last?.accountId ?? null, frequentCategoryIds: frequent.map((f) => f.id) };
}

const templateSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(30),
  totalAmount: z.int().positive().max(1_000_000_000_000),
  paidFromAccountId: z.uuid(),
  categoryId: z.uuid().nullable(),
  fundedBy: z.enum(["abid", "x", "pool"]),
  borneBy: z.enum(["shared", "personal_abid", "personal_x"]),
});

export type TransactionTemplate = z.infer<typeof templateSchema>;
export type TemplateInput = z.input<typeof templateSchema>;

export async function listTemplates(db: Db): Promise<TransactionTemplate[]> {
  const [row] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, TEMPLATES_KEY));
  const parsed = z.array(templateSchema).safeParse(row?.value ?? []);
  return parsed.success ? parsed.data : [];
}

async function writeTemplates(db: Db, templates: TransactionTemplate[]): Promise<void> {
  await db
    .insert(setting)
    .values({ key: TEMPLATES_KEY, value: templates })
    .onConflictDoUpdate({ target: setting.key, set: { value: templates, updatedAt: new Date() } });
}

/** Adds a template, or replaces the one with the same id (retries are safe). */
export async function saveTemplate(db: Db, input: TemplateInput): Promise<void> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) throw new LedgerError("INVALID_INPUT");
  await db.transaction(async (tx) => {
    const all = await listTemplates(tx as unknown as Db);
    const others = all.filter((t) => t.id !== parsed.data.id);
    if (others.length >= MAX_TEMPLATES) throw new LedgerError("TEMPLATE_LIMIT");
    await writeTemplates(tx as unknown as Db, [...others, parsed.data]);
  });
}

export async function deleteTemplate(db: Db, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const all = await listTemplates(tx as unknown as Db);
    await writeTemplates(tx as unknown as Db, all.filter((t) => t.id !== id));
  });
}

export async function getTemplate(db: Db, id: string): Promise<TransactionTemplate> {
  const found = (await listTemplates(db)).find((t) => t.id === id);
  if (!found) throw new LedgerError("TEMPLATE_NOT_FOUND");
  return found;
}
