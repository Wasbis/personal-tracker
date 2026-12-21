// Account service: create, archive, list with balances, summary. Rules in docs/02 (section 5, R1, R2, R14).
// Balance is never stored: balance = opening_balance + SUM(ledger_entry.amount) over non-deleted transactions.
import { and, asc, desc, eq, isNull, ne, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { account, auditLog, institution, ledgerEntry, party, transaction, type PARTY_CODES } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { institutionKindsFor, OWNER_CODES, USER_ACCOUNT_TYPES } from "./constants";
import { LedgerError } from "./errors";

export type PartyCode = (typeof PARTY_CODES)[number];

export type AccountWithBalance = {
  id: string;
  name: string;
  type: string;
  ownerPartyCode: PartyCode | null;
  institutionName: string | null;
  institutionLogo: string | null;
  isVirtual: boolean;
  archived: boolean;
  openingBalance: number;
  balance: number;
};

const createAccountSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(60),
    type: z.enum(USER_ACCOUNT_TYPES),
    ownerPartyCode: z.enum(OWNER_CODES),
    institutionId: z.uuid().optional(),
    /** Signed. Credit cards carry debt as a negative balance, every other type cannot start negative. */
    openingBalance: z.int(),
  })
  .refine((v) => (v.type === "credit" ? v.openingBalance <= 0 : v.openingBalance >= 0), {
    path: ["openingBalance"],
  });

export type CreateAccountInput = z.input<typeof createAccountSchema>;

const ledgerSum = sql<number>`coalesce(sum(${ledgerEntry.amount}) filter (where ${transaction.deletedAt} is null), 0)`.mapWith(
  Number,
);

async function selectAccounts(db: Db, extra?: SQL): Promise<AccountWithBalance[]> {
  const rows = await db
    .select({
      id: account.id,
      name: account.name,
      type: account.type,
      isVirtual: account.isVirtual,
      archived: account.archived,
      openingBalance: account.openingBalance,
      ownerPartyCode: party.code,
      institutionName: institution.name,
      institutionLogo: institution.logoPath,
      ledger: ledgerSum,
    })
    .from(account)
    .leftJoin(party, eq(party.id, account.ownerPartyId))
    .leftJoin(institution, eq(institution.id, account.institutionId))
    .leftJoin(ledgerEntry, eq(ledgerEntry.accountId, account.id))
    .leftJoin(transaction, eq(transaction.id, ledgerEntry.transactionId))
    .where(and(isNull(account.deletedAt), eq(account.isSystem, false), extra))
    .groupBy(account.id, party.code, institution.name, institution.logoPath)
    .orderBy(asc(party.code), asc(account.name));

  return rows.map(({ ledger, ...a }) => ({
    ...a,
    ownerPartyCode: a.ownerPartyCode as PartyCode | null,
    balance: a.openingBalance + ledger,
  }));
}

/** Visible accounts (system accounts never shown) with computed balances. */
export function listAccounts(db: Db, options: { includeArchived?: boolean } = {}): Promise<AccountWithBalance[]> {
  return selectAccounts(db, options.includeArchived ? undefined : eq(account.archived, false));
}

export async function getAccount(db: Db, id: string): Promise<AccountWithBalance | null> {
  return (await selectAccounts(db, eq(account.id, id)))[0] ?? null;
}

/**
 * Net worth counts Abid's own active accounts only. X's accounts and Dana Bersama are reported
 * separately in `byParty` because that money is not Abid's wealth (Q-014: pool can be negative).
 */
export function summarizeAccounts(accounts: AccountWithBalance[]) {
  const byParty: Record<PartyCode, number> = { abid: 0, x: 0, pool: 0 };
  const byType: Record<string, number> = {};
  for (const a of accounts) {
    if (a.archived || !a.ownerPartyCode) continue;
    byParty[a.ownerPartyCode] += a.balance;
    if (a.ownerPartyCode === "abid") byType[a.type] = (byType[a.type] ?? 0) + a.balance;
  }
  return { netWorthAmount: byParty.abid, byType, byParty };
}

/** Creates an account. A client-supplied id makes retries idempotent (D-024): same id returns the existing row. */
export async function createAccount(db: Db, input: CreateAccountInput): Promise<{ id: string; created: boolean }> {
  const parsed = createAccountSchema.safeParse(input);
  if (!parsed.success) throw new LedgerError("INVALID_INPUT");
  const v = parsed.data;

  return db.transaction(async (tx) => {
    if (v.id) {
      const [existing] = await tx.select({ id: account.id }).from(account).where(eq(account.id, v.id)).limit(1);
      if (existing) return { id: existing.id, created: false };
    }

    const [owner] = await tx.select({ id: party.id }).from(party).where(eq(party.code, v.ownerPartyCode)).limit(1);
    if (!owner) throw new LedgerError("INVALID_INPUT");

    if (v.institutionId) {
      const [inst] = await tx
        .select({ kind: institution.kind, active: institution.active })
        .from(institution)
        .where(eq(institution.id, v.institutionId))
        .limit(1);
      if (!inst || !inst.active) throw new LedgerError("INSTITUTION_NOT_FOUND");
      if (!institutionKindsFor(v.type).includes(inst.kind)) throw new LedgerError("INSTITUTION_MISMATCH");
    }

    const [duplicate] = await tx
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          isNull(account.deletedAt),
          eq(account.ownerPartyId, owner.id),
          sql`lower(${account.name}) = lower(${v.name})`,
        ),
      )
      .limit(1);
    if (duplicate) throw new LedgerError("DUPLICATE_NAME");

    const [row] = await tx
      .insert(account)
      .values({
        ...(v.id ? { id: v.id } : {}),
        name: v.name,
        type: v.type,
        ownerPartyId: owner.id,
        institutionId: v.institutionId ?? null,
        openingBalance: v.openingBalance,
      })
      .returning({ id: account.id });

    await tx.insert(auditLog).values({
      entityType: "account",
      entityId: row.id,
      action: "create",
      after: { name: v.name, type: v.type, owner: v.ownerPartyCode, institutionId: v.institutionId ?? null, openingBalance: v.openingBalance },
      source: "manual",
    });
    return { id: row.id, created: true };
  });
}

/** Archive or reactivate an account. Archiving needs a zero balance so net worth never silently loses money. */
export async function setAccountArchived(db: Db, id: string, archived: boolean): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await selectAccounts(tx, eq(account.id, id));
    if (!row) throw new LedgerError("ACCOUNT_NOT_FOUND");
    if (row.archived === archived) return;
    if (archived) {
      if (row.ownerPartyCode === "pool") throw new LedgerError("ACCOUNT_PROTECTED");
      if (row.balance !== 0) throw new LedgerError("BALANCE_NOT_ZERO");
    }
    await tx.update(account).set({ archived, updatedAt: new Date() }).where(eq(account.id, id));
    await tx.insert(auditLog).values({
      entityType: "account",
      entityId: id,
      action: archived ? "archive" : "unarchive",
      before: { archived: row.archived },
      after: { archived },
      source: "manual",
    });
  });
}

export type AccountEntry = {
  transactionId: string;
  type: string;
  occurredAt: Date;
  note: string | null;
  amount: number;
  counterpartName: string | null;
};

/** Latest ledger entries of one account, newest first, with the other side of the transaction when there is one. */
export async function recentEntries(db: Db, accountId: string, limit = 20): Promise<AccountEntry[]> {
  const other = alias(ledgerEntry, "other_entry");
  const otherAccount = alias(account, "other_account");
  return db
    .select({
      transactionId: transaction.id,
      type: transaction.type,
      occurredAt: transaction.occurredAt,
      note: transaction.note,
      amount: ledgerEntry.amount,
      counterpartName: otherAccount.name,
    })
    .from(ledgerEntry)
    .innerJoin(transaction, eq(transaction.id, ledgerEntry.transactionId))
    .leftJoin(other, and(eq(other.transactionId, ledgerEntry.transactionId), ne(other.accountId, ledgerEntry.accountId)))
    .leftJoin(otherAccount, eq(otherAccount.id, other.accountId))
    .where(and(eq(ledgerEntry.accountId, accountId), isNull(transaction.deletedAt)))
    .orderBy(desc(transaction.occurredAt), desc(transaction.createdAt))
    .limit(limit);
}
