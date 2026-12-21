// Weighted reviews (docs/02 R12, W2-03). The weight used at review time is stored per score (weight_snapshot),
// so changing a weight later never touches old reviews unless the user asks for a recalculation.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { place, review, reviewParameter, reviewScore, REVIEWERS, visit } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { PlaceError } from "./errors";
import { weightedScore } from "./score";

export { weightedScore };

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- Parameters ----------

export type ReviewParameter = { id: string; name: string; weight: number; sortOrder: number; active: boolean };

export async function listParameters(db: Db, options: { includeInactive?: boolean } = {}): Promise<ReviewParameter[]> {
  return db
    .select({
      id: reviewParameter.id,
      name: reviewParameter.name,
      weight: reviewParameter.weight,
      sortOrder: reviewParameter.sortOrder,
      active: reviewParameter.active,
    })
    .from(reviewParameter)
    .where(options.includeInactive ? undefined : eq(reviewParameter.active, true))
    .orderBy(asc(reviewParameter.sortOrder), asc(reviewParameter.name));
}

const parameterSchema = z.object({
  name: z.string().trim().min(1).max(40),
  weight: z.number().min(0.1).max(5),
  active: z.boolean().default(true),
});
export type ParameterInput = z.input<typeof parameterSchema>;

const asWeight = (w: number) => Math.round(w * 100) / 100;

export async function createParameter(db: Db, input: ParameterInput): Promise<void> {
  const parsed = parameterSchema.safeParse(input);
  if (!parsed.success) throw new PlaceError("INVALID_INPUT");
  const [dup] = await db.select({ id: reviewParameter.id }).from(reviewParameter).where(eq(reviewParameter.name, parsed.data.name));
  if (dup) throw new PlaceError("PARAMETER_DUPLICATE");
  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${reviewParameter.sortOrder}), -1) + 1`.mapWith(Number) }).from(reviewParameter);
  await db.insert(reviewParameter).values({ ...parsed.data, weight: asWeight(parsed.data.weight), sortOrder: next });
}

export async function updateParameter(db: Db, id: string, input: ParameterInput): Promise<void> {
  const parsed = parameterSchema.safeParse(input);
  if (!parsed.success) throw new PlaceError("INVALID_INPUT");
  const [dup] = await db
    .select({ id: reviewParameter.id })
    .from(reviewParameter)
    .where(and(eq(reviewParameter.name, parsed.data.name), sql`${reviewParameter.id} <> ${id}`));
  if (dup) throw new PlaceError("PARAMETER_DUPLICATE");
  const updated = await db
    .update(reviewParameter)
    .set({ ...parsed.data, weight: asWeight(parsed.data.weight) })
    .where(eq(reviewParameter.id, id))
    .returning({ id: reviewParameter.id });
  if (updated.length === 0) throw new PlaceError("PARAMETER_NOT_FOUND");
}

/** Recomputes every review with the current weights (the "hitung ulang" choice in R12). Returns the number of reviews. */
export async function recalculateReviews(db: Db): Promise<number> {
  return db.transaction(async (tx) => {
    const params = new Map((await tx.select({ id: reviewParameter.id, weight: reviewParameter.weight }).from(reviewParameter)).map((p) => [p.id, p.weight]));
    const scores = await tx.select().from(reviewScore);
    const byReview = new Map<string, typeof scores>();
    for (const s of scores) byReview.set(s.reviewId, [...(byReview.get(s.reviewId) ?? []), s]);

    for (const [reviewId, list] of byReview) {
      for (const s of list) {
        await tx.update(reviewScore).set({ weightSnapshot: params.get(s.parameterId) ?? s.weightSnapshot }).where(eq(reviewScore.id, s.id));
      }
      const score = weightedScore(list.map((s) => ({ score: s.score, weight: params.get(s.parameterId) ?? s.weightSnapshot })));
      await tx.update(review).set({ weightedScore: score, updatedAt: new Date() }).where(eq(review.id, reviewId));
    }
    return byReview.size;
  });
}

// ---------- Reviews ----------

const reviewSchema = z.object({
  visitId: z.uuid(),
  reviewer: z.enum(REVIEWERS),
  /** parameter id to score 1..5. Parameters left out are simply not rated. */
  scores: z.record(z.uuid(), z.int().min(1).max(5)),
  pros: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
  cons: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
  suitableFor: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
});
export type ReviewInput = z.input<typeof reviewSchema>;

/** One review per visit and reviewer: saving again replaces the earlier one (scores are re-snapshotted). */
export async function saveReview(db: Db, input: ReviewInput): Promise<{ id: string; weightedScore: number | null }> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlaceError(parsed.error.issues.some((i) => i.path[0] === "scores") ? "INVALID_SCORE" : "INVALID_INPUT");
  }
  const v = parsed.data;
  const paramIds = Object.keys(v.scores);

  return db.transaction(async (tx) => {
    const [vis] = await tx
      .select({ id: visit.id })
      .from(visit)
      .innerJoin(place, and(eq(place.id, visit.placeId), isNull(place.deletedAt)))
      .where(and(eq(visit.id, v.visitId), isNull(visit.deletedAt)));
    if (!vis) throw new PlaceError("VISIT_NOT_FOUND");

    const params = paramIds.length === 0 ? [] : await tx.select().from(reviewParameter).where(inArray(reviewParameter.id, paramIds));
    if (params.length !== paramIds.length) throw new PlaceError("PARAMETER_NOT_FOUND");
    const rows = params.map((p) => ({ parameterId: p.id, score: v.scores[p.id], weightSnapshot: p.weight }));
    const total = weightedScore(rows.map((r) => ({ score: r.score, weight: r.weightSnapshot })));

    const header = { weightedScore: total, pros: v.pros ?? null, cons: v.cons ?? null, suitableFor: v.suitableFor.length > 0 ? v.suitableFor : null };
    const [existing] = await tx
      .select({ id: review.id })
      .from(review)
      .where(and(eq(review.visitId, v.visitId), eq(review.reviewerPartyCode, v.reviewer)));

    let reviewId: string;
    if (existing) {
      reviewId = existing.id;
      await tx.update(review).set({ ...header, updatedAt: new Date() }).where(eq(review.id, reviewId));
      await tx.delete(reviewScore).where(eq(reviewScore.reviewId, reviewId));
    } else {
      const [created] = await tx.insert(review).values({ visitId: v.visitId, reviewerPartyCode: v.reviewer, ...header }).returning({ id: review.id });
      reviewId = created.id;
    }
    if (rows.length > 0) await tx.insert(reviewScore).values(rows.map((r) => ({ ...r, reviewId })));
    return { id: reviewId, weightedScore: total };
  });
}

export type ReviewDetail = {
  id: string;
  reviewer: "abid" | "x";
  weightedScore: number | null;
  pros: string | null;
  cons: string | null;
  suitableFor: string[];
  scores: Array<{ parameterId: string; name: string; score: number; weightSnapshot: number }>;
};

export async function getReviewsForVisit(db: Db, visitId: string): Promise<ReviewDetail[]> {
  const reviews = await db.select().from(review).where(eq(review.visitId, visitId)).orderBy(asc(review.reviewerPartyCode));
  if (reviews.length === 0) return [];
  const scores = await db
    .select({
      reviewId: reviewScore.reviewId,
      parameterId: reviewScore.parameterId,
      name: reviewParameter.name,
      score: reviewScore.score,
      weightSnapshot: reviewScore.weightSnapshot,
      sortOrder: reviewParameter.sortOrder,
    })
    .from(reviewScore)
    .innerJoin(reviewParameter, eq(reviewParameter.id, reviewScore.parameterId))
    .where(inArray(reviewScore.reviewId, reviews.map((r) => r.id)))
    .orderBy(asc(reviewParameter.sortOrder));
  return reviews.map((r) => ({
    id: r.id,
    reviewer: r.reviewerPartyCode as "abid" | "x",
    weightedScore: r.weightedScore,
    pros: r.pros,
    cons: r.cons,
    suitableFor: r.suitableFor ?? [],
    scores: scores.filter((s) => s.reviewId === r.id),
  }));
}

export type PlaceScoreSummary = { reviewCount: number; overall: number | null; abid: number | null; x: number | null; abidCount: number; xCount: number };

/** Average score per place, overall and per reviewer, so Abid and X can be compared (W2-03). */
export async function placeScoreSummary(db: Db, placeId: string): Promise<PlaceScoreSummary> {
  const rows = await db
    .select({ reviewer: review.reviewerPartyCode, score: review.weightedScore })
    .from(review)
    .innerJoin(visit, and(eq(visit.id, review.visitId), isNull(visit.deletedAt)))
    .where(eq(visit.placeId, placeId));
  const scored = rows.filter((r) => r.score !== null) as Array<{ reviewer: string; score: number }>;
  const mean = (list: number[]) => (list.length === 0 ? null : round2(list.reduce((a, b) => a + b, 0) / list.length));
  const of = (who: string) => scored.filter((r) => r.reviewer === who).map((r) => r.score);
  return {
    reviewCount: rows.length,
    overall: mean(scored.map((r) => r.score)),
    abid: mean(of("abid")),
    x: mean(of("x")),
    abidCount: of("abid").length,
    xCount: of("x").length,
  };
}
