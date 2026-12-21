// Duplicate detection for scans (docs/06 section 4). Run before the confirmation screen and again when saving.
//
//   definite  block unless the user says "tetap simpan": same image already saved, or same reference number and total.
//   likely    warn: same total, close in time, similar merchant.
//   possible  small note: a visually similar image (perceptual hash within 6 bits).
//
// Each match carries the existing transaction so the UI can show both side by side. Deleted transactions never match,
// so removing a wrong entry and scanning again is not blocked.
import { and, between, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { merchant, scanJob, transaction } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { sameMerchant } from "./merchant";

export type DuplicateLevel = "definite" | "likely" | "possible";
export type DuplicateReason = "same_image" | "same_reference" | "same_amount_time_merchant" | "similar_image";

export type DuplicateCandidate = {
  /** The scan being checked, so it never matches itself. */
  scanJobId?: string;
  imageSha256?: string | null;
  /** 64-bit perceptual hash as 16 hex characters. */
  imagePhash?: string | null;
  referenceNo?: string | null;
  totalAmount: number | null;
  occurredAt: Date | null;
  /** False when the scan only had a date. Widens the time window to 3 days. */
  occurredAtHasTime: boolean;
  merchantName?: string | null;
};

export type ExistingTransaction = {
  id: string;
  type: string;
  occurredAt: Date;
  totalAmount: number;
  merchantName: string | null;
  source: string;
};

export type DuplicateMatch = {
  level: DuplicateLevel;
  reason: DuplicateReason;
  transaction: ExistingTransaction;
};

export const WINDOW_HOURS = 24;
export const WINDOW_HOURS_DATE_ONLY = 72;
export const MIN_REFERENCE_LENGTH = 6;
export const MAX_PHASH_DISTANCE = 6;

const HOUR = 60 * 60 * 1000;
const JAKARTA_OFFSET_MS = 7 * HOUR;
const LEVEL_ORDER: Record<DuplicateLevel, number> = { definite: 0, likely: 1, possible: 2 };

/** Number of differing bits between two 64-bit hashes written as hex. Null when either is malformed. */
export function hammingHex(a: string, b: string): number | null {
  if (!/^[0-9a-f]{16}$/i.test(a) || !/^[0-9a-f]{16}$/i.test(b)) return null;
  let diff = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let bits = 0;
  while (diff > BigInt(0)) {
    bits += Number(diff & BigInt(1));
    diff >>= BigInt(1);
  }
  return bits;
}

/**
 * Manual entries for a past day are stored at 12:00 Jakarta (occurredAtFromDate), so that exact time means "date only".
 * A real clock time that lands on exactly 12:00:00.000 is rare, and widening the window for it is harmless.
 */
export function isDateOnlyTime(at: Date): boolean {
  const local = new Date(at.getTime() + JAKARTA_OFFSET_MS);
  return local.getUTCHours() === 12 && local.getUTCMinutes() === 0 && local.getUTCSeconds() === 0 && local.getUTCMilliseconds() === 0;
}

const SELECT_TX = {
  id: transaction.id,
  type: transaction.type,
  occurredAt: transaction.occurredAt,
  totalAmount: transaction.totalAmount,
  merchantName: merchant.displayName,
  source: transaction.source,
};

export async function findDuplicates(db: Db, c: DuplicateCandidate): Promise<DuplicateMatch[]> {
  const matches = new Map<string, DuplicateMatch>(); // one entry per transaction, strongest level wins
  const add = (level: DuplicateLevel, reason: DuplicateReason, tx: ExistingTransaction) => {
    const key = tx.id;
    const have = matches.get(key);
    if (!have || LEVEL_ORDER[level] < LEVEL_ORDER[have.level]) matches.set(key, { level, reason, transaction: tx });
  };

  // Scans that were saved into a transaction that still exists.
  const savedScan = and(eq(scanJob.status, "saved"), isNull(transaction.deletedAt), c.scanJobId ? ne(scanJob.id, c.scanJobId) : undefined);

  if (c.imageSha256) {
    const rows = await db
      .select(SELECT_TX)
      .from(scanJob)
      .innerJoin(transaction, eq(transaction.scanJobId, scanJob.id))
      .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
      .where(and(savedScan, eq(scanJob.imageSha256, c.imageSha256)));
    for (const tx of rows) add("definite", "same_image", tx);
  }

  const ref = c.referenceNo?.trim();
  if (ref && ref.length >= MIN_REFERENCE_LENGTH && c.totalAmount !== null) {
    const rows = await db
      .select(SELECT_TX)
      .from(scanJob)
      .innerJoin(transaction, eq(transaction.scanJobId, scanJob.id))
      .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
      .where(
        and(
          savedScan,
          eq(transaction.totalAmount, c.totalAmount),
          sql`lower(${scanJob.rawOutput}->'reference_no'->>'value') = lower(${ref})`,
        ),
      );
    for (const tx of rows) add("definite", "same_reference", tx);
  }

  if (c.totalAmount !== null && c.occurredAt && c.merchantName) {
    const widest = Math.max(WINDOW_HOURS_DATE_ONLY, WINDOW_HOURS) * HOUR;
    const rows = await db
      .select(SELECT_TX)
      .from(transaction)
      .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
      .where(
        and(
          isNull(transaction.deletedAt),
          inArray(transaction.type, ["expense", "income", "transfer"]),
          eq(transaction.totalAmount, c.totalAmount),
          between(transaction.occurredAt, new Date(c.occurredAt.getTime() - widest), new Date(c.occurredAt.getTime() + widest)),
        ),
      );
    for (const tx of rows) {
      const dateOnly = !c.occurredAtHasTime || isDateOnlyTime(tx.occurredAt);
      const window = (dateOnly ? WINDOW_HOURS_DATE_ONLY : WINDOW_HOURS) * HOUR;
      if (Math.abs(tx.occurredAt.getTime() - c.occurredAt.getTime()) <= window && sameMerchant(c.merchantName, tx.merchantName)) {
        add("likely", "same_amount_time_merchant", tx);
      }
    }
  }

  if (c.imagePhash) {
    const rows = await db
      .select({ ...SELECT_TX, phash: scanJob.imagePhash })
      .from(scanJob)
      .innerJoin(transaction, eq(transaction.scanJobId, scanJob.id))
      .leftJoin(merchant, eq(merchant.id, transaction.merchantId))
      .where(and(savedScan, sql`${scanJob.imagePhash} is not null`));
    for (const { phash, ...tx } of rows) {
      const d = phash ? hammingHex(c.imagePhash, phash) : null;
      if (d !== null && d <= MAX_PHASH_DISTANCE) add("possible", "similar_image", tx);
    }
  }

  return [...matches.values()].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

/** V8 meets duplicates: a definite match blocks saving until the user chooses "tetap simpan". */
export function blocksSaving(matches: DuplicateMatch[], forceSave: boolean): boolean {
  return !forceSave && matches.some((m) => m.level === "definite");
}
