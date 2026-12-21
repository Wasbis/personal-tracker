// Visit service (docs/02 R11, W2-02). A visit can create its transaction in the same DB transaction.
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  attachment,
  party,
  place,
  review,
  transaction,
  visit,
  visitCompanion,
  VISIT_PURPOSE,
} from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { jakartaDate } from "@/lib/ledger/dates";
import { createTransaction, type TransactionInput } from "@/lib/ledger/transactions";
import { MAX_VISIT_IMAGES } from "@/lib/uploads/limits";
import { PlaceError } from "./errors";

const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

const companionSchema = z.union([
  z.object({ partyCode: z.enum(["abid", "x"]) }),
  z.object({ name: z.string().trim().min(1).max(40) }),
]);

const visitSchema = z.object({
  id: z.uuid().optional(),
  placeId: z.uuid(),
  visitedAt: z.date(),
  purpose: z.enum(VISIT_PURPOSE).optional(),
  companions: z.array(companionSchema).max(10).default([]),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || undefined),
  menuOrdered: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => v || undefined),
  attachmentIds: z.array(z.uuid()).max(MAX_VISIT_IMAGES).default([]),
  transactionId: z.uuid().optional(),
});

/** The transaction to create with the visit. The merchant defaults to the place name (R11). */
export type VisitTransactionDraft = Omit<Extract<TransactionInput, { type: "expense" }>, "occurredAt" | "type" | "source">;
export type VisitInput = z.input<typeof visitSchema> & { createTransaction?: VisitTransactionDraft };

/** "2026-12-21" and "14:32" (Jakarta) to an instant. Null when malformed or in the future. */
export function visitedAtFromInput(date: string, time: string, now: Date): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const at = new Date(`${date}T${time}:00+07:00`);
  if (Number.isNaN(at.getTime()) || at.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) return null;
  return jakartaDate(at) === date ? at : null;
}

export async function createVisit(db: Db, input: VisitInput): Promise<{ id: string; created: boolean; transactionId: string | null }> {
  const { createTransaction: draft, ...rest } = input;
  const parsed = visitSchema.safeParse(rest);
  if (!parsed.success) throw new PlaceError("INVALID_INPUT");
  const v = parsed.data;
  if (v.visitedAt.getTime() > Date.now() + FUTURE_TOLERANCE_MS) throw new PlaceError("INVALID_DATE");
  if (v.transactionId && draft) throw new PlaceError("INVALID_INPUT");

  return db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    if (v.id) {
      const [existing] = await tx.select({ id: visit.id, transactionId: visit.transactionId }).from(visit).where(eq(visit.id, v.id));
      if (existing) return { id: existing.id, created: false, transactionId: existing.transactionId };
    }

    const [p] = await tx
      .select({ id: place.id, name: place.name, status: place.status })
      .from(place)
      .where(and(eq(place.id, v.placeId), isNull(place.deletedAt)));
    if (!p) throw new PlaceError("PLACE_NOT_FOUND");

    let transactionId = v.transactionId ?? null;
    if (transactionId) {
      const [linked] = await tx.select({ id: visit.id }).from(visit).where(and(eq(visit.transactionId, transactionId), isNull(visit.deletedAt)));
      if (linked) throw new PlaceError("TRANSACTION_ALREADY_LINKED");
    }
    if (draft) {
      // Same service as the finance screens, so the ledger and reimbursements stay correct (R1, R4).
      const made = await createTransaction(t, {
        ...draft,
        type: "expense",
        occurredAt: v.visitedAt,
        merchantName: draft.merchantName ?? p.name,
        source: "manual",
      });
      transactionId = made.id;
    }

    const [created] = await tx
      .insert(visit)
      .values({
        ...(v.id ? { id: v.id } : {}),
        placeId: v.placeId,
        visitedAt: v.visitedAt,
        purpose: v.purpose ?? null,
        note: v.note ?? null,
        menuOrdered: v.menuOrdered ?? null,
        transactionId,
      })
      .returning({ id: visit.id });

    if (v.companions.length > 0) {
      const parties = await tx.select({ id: party.id, code: party.code }).from(party);
      await tx.insert(visitCompanion).values(
        v.companions.map((c) =>
          "partyCode" in c
            ? { visitId: created.id, partyId: parties.find((x) => x.code === c.partyCode)?.id ?? null, name: null }
            : { visitId: created.id, partyId: null, name: c.name },
        ),
      );
    }

    if (v.attachmentIds.length > 0) {
      const claimed = await tx
        .update(attachment)
        .set({ ownerType: "visit", ownerId: created.id })
        .where(and(inArray(attachment.id, v.attachmentIds), isNull(attachment.ownerId), isNull(attachment.deletedAt)))
        .returning({ id: attachment.id });
      if (claimed.length !== v.attachmentIds.length) throw new PlaceError("INVALID_INPUT");
    }

    // R11 and W2-02: a visit makes a wishlist place "visited". Revisit and blacklist are deliberate choices and stay.
    if (p.status === "wishlist") {
      await tx.update(place).set({ status: "visited", updatedAt: new Date() }).where(eq(place.id, p.id));
    }
    return { id: created.id, created: true, transactionId };
  });
}

/** Soft delete. The linked transaction is left alone: delete it from the finance screens if it was a mistake. */
export async function deleteVisit(db: Db, id: string): Promise<{ placeId: string }> {
  const now = new Date();
  const [row] = await db
    .update(visit)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(visit.id, id), isNull(visit.deletedAt)))
    .returning({ placeId: visit.placeId });
  if (!row) throw new PlaceError("VISIT_NOT_FOUND");
  return row;
}

export type VisitListItem = {
  id: string;
  placeId: string;
  visitedAt: Date;
  purpose: string | null;
  note: string | null;
  menuOrdered: string | null;
  transactionId: string | null;
  costAmount: number | null;
  avgScore: number | null;
  companions: string[];
  photoIds: string[];
  reviewers: string[];
};

/** Visits of one place, newest first, with cost (R11), photos, companions, and review scores. */
export async function listVisitsForPlace(db: Db, placeId: string): Promise<VisitListItem[]> {
  const rows = await db
    .select({
      id: visit.id,
      placeId: visit.placeId,
      visitedAt: visit.visitedAt,
      purpose: visit.purpose,
      note: visit.note,
      menuOrdered: visit.menuOrdered,
      transactionId: visit.transactionId,
      costAmount: transaction.totalAmount,
      txDeletedAt: transaction.deletedAt,
    })
    .from(visit)
    .leftJoin(transaction, eq(transaction.id, visit.transactionId))
    .where(and(eq(visit.placeId, placeId), isNull(visit.deletedAt)))
    .orderBy(desc(visit.visitedAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [companions, photos, reviews] = await Promise.all([
    db
      .select({ visitId: visitCompanion.visitId, name: visitCompanion.name, code: party.code })
      .from(visitCompanion)
      .leftJoin(party, eq(party.id, visitCompanion.partyId))
      .where(inArray(visitCompanion.visitId, ids)),
    db
      .select({ ownerId: attachment.ownerId, id: attachment.id })
      .from(attachment)
      .where(and(eq(attachment.ownerType, "visit"), inArray(attachment.ownerId, ids), isNull(attachment.deletedAt)))
      .orderBy(asc(attachment.createdAt)),
    db
      .select({ visitId: review.visitId, reviewer: review.reviewerPartyCode, score: review.weightedScore })
      .from(review)
      .where(inArray(review.visitId, ids)),
  ]);

  return rows.map((r) => {
    const scores = reviews.filter((x) => x.visitId === r.id && x.score !== null).map((x) => x.score as number);
    return {
      id: r.id,
      placeId: r.placeId,
      visitedAt: r.visitedAt,
      purpose: r.purpose,
      note: r.note,
      menuOrdered: r.menuOrdered,
      transactionId: r.txDeletedAt ? null : r.transactionId,
      costAmount: r.txDeletedAt ? null : r.costAmount,
      avgScore: scores.length === 0 ? null : Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100,
      companions: companions.filter((c) => c.visitId === r.id).map((c) => (c.code ? (c.code === "x" ? "X" : "Abid") : (c.name as string))),
      photoIds: photos.filter((p) => p.ownerId === r.id).map((p) => p.id),
      reviewers: reviews.filter((x) => x.visitId === r.id).map((x) => x.reviewer),
    };
  });
}

export async function getVisit(db: Db, id: string): Promise<{ id: string; placeId: string; placeName: string; visitedAt: Date } | null> {
  const [row] = await db
    .select({ id: visit.id, placeId: visit.placeId, placeName: place.name, visitedAt: visit.visitedAt })
    .from(visit)
    .innerJoin(place, and(eq(place.id, visit.placeId), isNull(place.deletedAt)))
    .where(and(eq(visit.id, id), isNull(visit.deletedAt)));
  return row ?? null;
}

/** Cost per visit and the average over visits that have a transaction (R11, W4-02 builds on this). */
export function summarizeVisits(visits: VisitListItem[]): { visitCount: number; costedCount: number; totalAmount: number; avgAmount: number | null } {
  const costs = visits.map((v) => v.costAmount).filter((c): c is number => c !== null);
  const totalAmount = costs.reduce((a, b) => a + b, 0);
  return { visitCount: visits.length, costedCount: costs.length, totalAmount, avgAmount: costs.length === 0 ? null : Math.round(totalAmount / costs.length) };
}
