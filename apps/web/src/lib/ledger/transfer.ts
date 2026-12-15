// Transfer between two accounts (docs/02 R1, R2): two ledger entries that sum to zero, no category,
// no funded_by or borne_by, never counted as income or expense.
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { account, auditLog, ledgerEntry, transaction } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { LedgerError } from "./errors";

const MAX_AMOUNT = 1_000_000_000_000;

const transferSchema = z.object({
  id: z.uuid().optional(),
  fromAccountId: z.uuid(),
  toAccountId: z.uuid(),
  amount: z.int().positive().max(MAX_AMOUNT),
  occurredAt: z.date(),
  note: z.string().trim().max(200).optional(),
});

export type TransferInput = z.input<typeof transferSchema>;

/**
 * Creates a transfer in one DB transaction. A client-supplied id makes retries idempotent (D-024):
 * the same id returns the existing transfer and writes nothing.
 */
export async function createTransfer(db: Db, input: TransferInput): Promise<{ id: string; created: boolean }> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) {
    const amountIssue = parsed.error.issues.some((i) => i.path[0] === "amount");
    throw new LedgerError(amountIssue ? "INVALID_AMOUNT" : "INVALID_INPUT");
  }
  const v = parsed.data;
  if (v.fromAccountId === v.toAccountId) throw new LedgerError("SAME_ACCOUNT");

  return db.transaction(async (tx) => {
    const accounts = await tx
      .select({ id: account.id, archived: account.archived })
      .from(account)
      .where(
        and(
          inArray(account.id, [v.fromAccountId, v.toAccountId]),
          isNull(account.deletedAt),
          eq(account.isSystem, false),
        ),
      );
    if (accounts.length !== 2) throw new LedgerError("ACCOUNT_NOT_FOUND");
    if (accounts.some((a) => a.archived)) throw new LedgerError("ACCOUNT_ARCHIVED");

    const [created] = await tx
      .insert(transaction)
      .values({
        ...(v.id ? { id: v.id } : {}),
        type: "transfer",
        occurredAt: v.occurredAt,
        totalAmount: v.amount,
        note: v.note || null,
        source: "manual",
      })
      .onConflictDoNothing()
      .returning({ id: transaction.id });

    if (!created) return { id: v.id as string, created: false };

    await tx.insert(ledgerEntry).values([
      { transactionId: created.id, accountId: v.fromAccountId, amount: -v.amount },
      { transactionId: created.id, accountId: v.toAccountId, amount: v.amount },
    ]);
    await tx.insert(auditLog).values({
      entityType: "transaction",
      entityId: created.id,
      action: "create",
      after: { type: "transfer", from: v.fromAccountId, to: v.toAccountId, amount: v.amount },
      source: "manual",
    });
    return { id: created.id, created: true };
  });
}
