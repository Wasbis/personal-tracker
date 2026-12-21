// Scan jobs: store the image, read it, and hand the confirmation screen everything it needs.
// Nothing is saved as a transaction here. The user confirms first (V8), then `markScanSaved` links the two.
import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { attachment, scanJob, transaction } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { saveImage } from "@/lib/uploads/storage";
import { jakartaDate } from "@/lib/ledger/dates";
import { buildDraft, splitOccurredAt, type ScanDraft } from "./draft";
import { findDuplicates, type DuplicateMatch } from "./duplicates";
import { OCR_FAILURE_MESSAGES, runOcr, type OcrOutcome } from "./ocr-client";
import { scanResultSchema, type ScanResult } from "./schema";
import { validateScan, type Validation } from "./validate";

export type Reader = (bytes: Uint8Array, mime: string) => Promise<OcrOutcome>;

/** Stores the image, runs OCR, and records the job. A failed read still gives a job, so the user can fill the form by hand. */
export async function createScanJob(db: Db, bytes: Uint8Array, mime: string, read: Reader = runOcr): Promise<{ jobId: string; ok: boolean }> {
  const attachmentId = await saveImage(db, bytes);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const outcome = await read(bytes, mime);

  const [job] = await db
    .insert(scanJob)
    .values(
      outcome.ok
        ? {
            status: "review",
            modelName: process.env.OCR_ENGINE || "ocr",
            imageAttachmentId: attachmentId,
            imageSha256: sha256,
            imagePhash: outcome.phash,
            rawOutput: outcome.result,
            durationMs: outcome.elapsedMs,
          }
        : {
            status: "failed",
            imageAttachmentId: attachmentId,
            imageSha256: sha256,
            durationMs: outcome.elapsedMs,
            errorMessage: outcome.reason,
          },
    )
    .returning({ id: scanJob.id });
  return { jobId: job.id, ok: outcome.ok };
}

export type ScanView = {
  id: string;
  status: string;
  imageAttachmentId: string | null;
  /** Null when the read failed: the form starts empty. */
  result: ScanResult | null;
  failureMessage: string | null;
  draft: ScanDraft | null;
  validation: Validation | null;
  duplicates: DuplicateMatch[];
  /** Set once saved, so the page can send the user to the transaction instead. */
  transactionId: string | null;
};

export async function getScanView(db: Db, id: string, now: Date = new Date()): Promise<ScanView | null> {
  const [job] = await db.select().from(scanJob).where(eq(scanJob.id, id));
  if (!job) return null;

  const parsed = job.rawOutput ? scanResultSchema.safeParse(job.rawOutput) : null;
  const result = parsed?.success ? parsed.data : null;
  const draft = result ? buildDraft(result) : null;

  const failed = job.status === "failed" || (job.rawOutput && !result);
  const reason = job.errorMessage as keyof typeof OCR_FAILURE_MESSAGES | null;
  const failureMessage = failed ? (reason && OCR_FAILURE_MESSAGES[reason]) || OCR_FAILURE_MESSAGES.bad_output : null;

  const [saved] = job.status === "saved" ? await db.select({ id: transaction.id }).from(transaction).where(eq(transaction.scanJobId, job.id)) : [];

  const duplicates =
    job.status === "review" || job.status === "failed"
      ? await findDuplicates(db, {
          scanJobId: job.id,
          imageSha256: job.imageSha256,
          imagePhash: job.imagePhash,
          referenceNo: result?.reference_no.value ?? null,
          totalAmount: result?.total_amount.value ?? null,
          occurredAt: result?.occurred_at.value ? new Date(result.occurred_at.value) : null,
          occurredAtHasTime: draft?.hasTime ?? false,
          merchantName: result?.merchant_name.value ?? null,
        })
      : [];

  return {
    id: job.id,
    status: job.status,
    imageAttachmentId: job.imageAttachmentId,
    result,
    failureMessage,
    draft,
    validation: result ? validateScan(result, now) : null,
    duplicates,
    transactionId: saved?.id ?? null,
  };
}

/** What the user typed on the confirmation screen, for the check done again at save time. */
export type SaveCandidate = { totalAmount: number; occurredAt: Date; hasTime: boolean; merchantName?: string };

/** The same duplicate check as the screen, run again with the corrected values, because the user may have changed them. */
export async function duplicatesAtSave(db: Db, jobId: string, c: SaveCandidate): Promise<DuplicateMatch[]> {
  const [job] = await db.select().from(scanJob).where(eq(scanJob.id, jobId));
  if (!job) return [];
  const parsed = job.rawOutput ? scanResultSchema.safeParse(job.rawOutput) : null;
  return findDuplicates(db, {
    scanJobId: job.id,
    imageSha256: job.imageSha256,
    imagePhash: job.imagePhash,
    referenceNo: parsed?.success ? parsed.data.reference_no.value : null,
    totalAmount: c.totalAmount,
    occurredAt: c.occurredAt,
    occurredAtHasTime: c.hasTime,
    merchantName: c.merchantName ?? null,
  });
}

/** Links a confirmed scan to its transaction. Safe to repeat for the same pair. Returns false when the job is gone or already used elsewhere. */
export async function markScanSaved(db: Db, jobId: string, transactionId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [job] = await tx.select().from(scanJob).where(eq(scanJob.id, jobId));
    if (!job) return false;
    if (job.status === "saved") {
      const [linked] = await tx.select({ id: transaction.id }).from(transaction).where(and(eq(transaction.id, transactionId), eq(transaction.scanJobId, jobId)));
      return Boolean(linked);
    }
    if (!["review", "failed"].includes(job.status)) return false;
    await tx.update(transaction).set({ scanJobId: jobId }).where(eq(transaction.id, transactionId));
    await tx.update(scanJob).set({ status: "saved", updatedAt: new Date() }).where(eq(scanJob.id, jobId));
    if (job.imageAttachmentId) {
      await tx.update(attachment).set({ ownerType: "transaction", ownerId: transactionId }).where(eq(attachment.id, job.imageAttachmentId));
    }
    return true;
  });
}

/** "Buang": the user does not want this scan. The image row stays unowned, like any other abandoned upload. */
export async function discardScan(db: Db, jobId: string): Promise<void> {
  await db.update(scanJob).set({ status: "discarded", updatedAt: new Date() }).where(and(eq(scanJob.id, jobId), inArray(scanJob.status, ["review", "failed"])));
}

/**
 * The exact printed time, when the user kept the printed date. A date input alone loses the time of day, so an unchanged
 * date keeps the clock from the image. Null when the date was changed, no time was printed, or the instant is in the future.
 */
export async function printedInstant(db: Db, jobId: string, date: string, now: Date = new Date()): Promise<Date | null> {
  const [job] = await db.select({ raw: scanJob.rawOutput }).from(scanJob).where(eq(scanJob.id, jobId));
  const parsed = job?.raw ? scanResultSchema.safeParse(job.raw) : null;
  const value = parsed?.success ? parsed.data.occurred_at.value : null;
  const printed = splitOccurredAt(value);
  if (!value || !printed.hasTime || printed.date !== date) return null;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) || at.getTime() > now.getTime() || jakartaDate(at) !== date ? null : at;
}
