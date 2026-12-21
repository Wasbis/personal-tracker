// Place service: places, tags, wishlist plan, origin points, and the filtered list with distances (docs/02, W2-01, W2-04).
import { and, asc, avg, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { PLACE_STATUS } from "@/lib/db/schema";
import {
  originPoint,
  place,
  placeTag,
  review,
  transaction,
  visit,
  wishlistPlan,
} from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { PlaceError } from "./errors";
import { distanceMeters, estimateMinutes, parseMapsCoordinates, type LatLng } from "./geo";

export const MAX_ORIGINS = 10;
const MAX_TAGS = 10;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

const coordinate = (limit: number) => z.number().min(-limit).max(limit).optional();

const placeSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(30),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(MAX_TAGS).default([]),
    address: optionalText(200),
    lat: coordinate(90),
    lng: coordinate(180),
    mapsUrl: z
      .url({ protocol: /^https?$/ })
      .max(500)
      .optional(),
    openingHours: optionalText(120),
    priceMin: z.int().min(0).max(100_000_000).optional(),
    priceMax: z.int().min(0).max(100_000_000).optional(),
    status: z.enum(PLACE_STATUS).default("wishlist"),
    reason: optionalText(300),
    sourceRecommendation: optionalText(120),
    // Wishlist plan: only stored while the place is a wishlist or revisit candidate.
    priority: z.int().min(1).max(5).optional(),
    estimatedCost: z.int().min(0).max(1_000_000_000).optional(),
    plannedDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .refine((v) => v.priceMin === undefined || v.priceMax === undefined || v.priceMin <= v.priceMax, { path: ["priceMax"] });

export type PlaceInput = z.input<typeof placeSchema>;
type ParsedPlace = z.infer<typeof placeSchema>;

function parsePlace(input: PlaceInput): ParsedPlace {
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) throw new PlaceError("INVALID_INPUT");
  const v = parsed.data;
  // A Google Maps link that carries coordinates fills them in when the form left them empty.
  if (v.lat === undefined && v.lng === undefined && v.mapsUrl) {
    const point = parseMapsCoordinates(v.mapsUrl);
    if (point) return { ...v, ...point };
  }
  if ((v.lat === undefined) !== (v.lng === undefined)) throw new PlaceError("INVALID_COORDINATES");
  return { ...v, tags: [...new Set(v.tags)] };
}

const placeValues = (v: ParsedPlace) => ({
  name: v.name,
  category: v.category,
  address: v.address ?? null,
  lat: v.lat ?? null,
  lng: v.lng ?? null,
  mapsUrl: v.mapsUrl ?? null,
  openingHours: v.openingHours ?? null,
  priceMin: v.priceMin ?? null,
  priceMax: v.priceMax ?? null,
  status: v.status,
  reason: v.reason ?? null,
  sourceRecommendation: v.sourceRecommendation ?? null,
});

async function writePlan(tx: Db, placeId: string, v: ParsedPlace): Promise<void> {
  const hasPlan = v.priority !== undefined || v.estimatedCost !== undefined || v.plannedDate !== undefined;
  if (!hasPlan || v.status === "blacklist") {
    await tx.delete(wishlistPlan).where(eq(wishlistPlan.placeId, placeId));
    return;
  }
  const values = { priority: v.priority ?? 3, estimatedCost: v.estimatedCost ?? null, plannedDate: v.plannedDate ?? null };
  await tx
    .insert(wishlistPlan)
    .values({ placeId, ...values })
    .onConflictDoUpdate({ target: wishlistPlan.placeId, set: { ...values, updatedAt: new Date() } });
}

async function writeTags(tx: Db, placeId: string, tags: string[]): Promise<void> {
  await tx.delete(placeTag).where(eq(placeTag.placeId, placeId));
  if (tags.length > 0) await tx.insert(placeTag).values(tags.map((tag) => ({ placeId, tag })));
}

/** Creates a place. A client-supplied id makes retries idempotent (D-024). */
export async function createPlace(db: Db, input: PlaceInput): Promise<{ id: string; created: boolean }> {
  const v = parsePlace(input);
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(place)
      .values({ ...(v.id ? { id: v.id } : {}), ...placeValues(v) })
      .onConflictDoNothing()
      .returning({ id: place.id });
    if (!created) return { id: v.id as string, created: false };
    await writeTags(tx as unknown as Db, created.id, v.tags);
    await writePlan(tx as unknown as Db, created.id, v);
    return { id: created.id, created: true };
  });
}

export async function updatePlace(db: Db, id: string, input: PlaceInput): Promise<void> {
  const v = parsePlace(input);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(place)
      .set({ ...placeValues(v), updatedAt: new Date() })
      .where(and(eq(place.id, id), isNull(place.deletedAt)))
      .returning({ id: place.id });
    if (updated.length === 0) throw new PlaceError("PLACE_NOT_FOUND");
    await writeTags(tx as unknown as Db, id, v.tags);
    await writePlan(tx as unknown as Db, id, v);
  });
}

/** Soft delete. Visits and reviews stay in the database but are no longer reachable. */
export async function deletePlace(db: Db, id: string): Promise<void> {
  const now = new Date();
  const updated = await db
    .update(place)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(place.id, id), isNull(place.deletedAt)))
    .returning({ id: place.id });
  if (updated.length === 0) throw new PlaceError("PLACE_NOT_FOUND");
}

// ---------- Origin points (W2-04) ----------

const originSchema = z.object({
  name: z.string().trim().min(1).max(40),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type OriginInput = z.input<typeof originSchema>;
export type OriginPoint = { id: string; name: string; lat: number; lng: number };

export async function listOrigins(db: Db): Promise<OriginPoint[]> {
  return db
    .select({ id: originPoint.id, name: originPoint.name, lat: originPoint.lat, lng: originPoint.lng })
    .from(originPoint)
    .orderBy(asc(originPoint.createdAt));
}

export async function createOrigin(db: Db, input: OriginInput): Promise<void> {
  const parsed = originSchema.safeParse(input);
  if (!parsed.success) throw new PlaceError("INVALID_COORDINATES");
  const [{ n }] = await db.select({ n: count() }).from(originPoint);
  if (n >= MAX_ORIGINS) throw new PlaceError("ORIGIN_LIMIT");
  await db.insert(originPoint).values(parsed.data);
}

export async function updateOrigin(db: Db, id: string, input: OriginInput): Promise<void> {
  const parsed = originSchema.safeParse(input);
  if (!parsed.success) throw new PlaceError("INVALID_COORDINATES");
  const updated = await db
    .update(originPoint)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(originPoint.id, id))
    .returning({ id: originPoint.id });
  if (updated.length === 0) throw new PlaceError("ORIGIN_NOT_FOUND");
}

export async function deleteOrigin(db: Db, id: string): Promise<void> {
  const deleted = await db.delete(originPoint).where(eq(originPoint.id, id)).returning({ id: originPoint.id });
  if (deleted.length === 0) throw new PlaceError("ORIGIN_NOT_FOUND");
}

export type PlaceDistance = { originId: string; originName: string; meters: number; minutes: number };

export function distancesFrom(point: LatLng | null, origins: OriginPoint[]): PlaceDistance[] {
  if (!point) return [];
  return origins.map((o) => {
    const meters = distanceMeters(o, point);
    return { originId: o.id, originName: o.name, meters, minutes: estimateMinutes(meters) };
  });
}

// ---------- Listing ----------

export const PLACE_SORTS = ["recent", "name", "distance", "score", "cost"] as const;
export type PlaceSort = (typeof PLACE_SORTS)[number];

export type PlaceFilters = {
  status?: (typeof PLACE_STATUS)[number];
  category?: string;
  tag?: string;
  q?: string;
  sort?: PlaceSort;
  /** Distance filter and sort use this origin. Without it, the nearest of all origins counts. */
  originId?: string;
  maxDistanceMeters?: number;
};

export type PlaceListItem = {
  id: string;
  name: string;
  category: string;
  status: (typeof PLACE_STATUS)[number];
  address: string | null;
  lat: number | null;
  lng: number | null;
  tags: string[];
  priceMin: number | null;
  priceMax: number | null;
  priority: number | null;
  estimatedCost: number | null;
  visitCount: number;
  avgScore: number | null;
  avgCostAmount: number | null;
  distances: PlaceDistance[];
  /** Distance used for filter and sort, null when the place or the origins have no coordinates. */
  nearest: PlaceDistance | null;
  createdAt: Date;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function listPlaces(db: Db, filters: PlaceFilters = {}): Promise<PlaceListItem[]> {
  const rows = await db
    .select({
      id: place.id,
      name: place.name,
      category: place.category,
      status: place.status,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      priceMin: place.priceMin,
      priceMax: place.priceMax,
      createdAt: place.createdAt,
      priority: wishlistPlan.priority,
      estimatedCost: wishlistPlan.estimatedCost,
    })
    .from(place)
    .leftJoin(wishlistPlan, eq(wishlistPlan.placeId, place.id))
    .where(
      and(
        isNull(place.deletedAt),
        filters.status ? eq(place.status, filters.status) : undefined,
        filters.category ? eq(place.category, filters.category) : undefined,
        filters.q ? sql`lower(${place.name}) LIKE ${`%${filters.q.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`}` : undefined,
      ),
    );
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [tagRows, visitRows, scoreRows, origins] = await Promise.all([
    db.select({ placeId: placeTag.placeId, tag: placeTag.tag }).from(placeTag).where(inArray(placeTag.placeId, ids)).orderBy(asc(placeTag.tag)),
    db
      .select({
        placeId: visit.placeId,
        visitCount: count(),
        avgCost: avg(transaction.totalAmount),
      })
      .from(visit)
      .leftJoin(transaction, and(eq(transaction.id, visit.transactionId), isNull(transaction.deletedAt)))
      .where(and(inArray(visit.placeId, ids), isNull(visit.deletedAt)))
      .groupBy(visit.placeId),
    db
      .select({ placeId: visit.placeId, avgScore: avg(review.weightedScore) })
      .from(review)
      .innerJoin(visit, eq(visit.id, review.visitId))
      .where(and(inArray(visit.placeId, ids), isNull(visit.deletedAt)))
      .groupBy(visit.placeId),
    listOrigins(db),
  ]);

  const tagsByPlace = new Map<string, string[]>();
  for (const t of tagRows) tagsByPlace.set(t.placeId, [...(tagsByPlace.get(t.placeId) ?? []), t.tag]);
  const visitsByPlace = new Map(visitRows.map((r) => [r.placeId, r]));
  const scoreByPlace = new Map(scoreRows.map((r) => [r.placeId, r.avgScore === null ? null : round2(Number(r.avgScore))]));
  const selectedOrigins = filters.originId ? origins.filter((o) => o.id === filters.originId) : origins;

  let items: PlaceListItem[] = rows.map((r) => {
    const point = r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : null;
    const distances = distancesFrom(point, origins);
    const candidates = distancesFrom(point, selectedOrigins);
    const stats = visitsByPlace.get(r.id);
    return {
      ...r,
      status: r.status as PlaceListItem["status"],
      tags: tagsByPlace.get(r.id) ?? [],
      visitCount: stats?.visitCount ?? 0,
      avgScore: scoreByPlace.get(r.id) ?? null,
      avgCostAmount: stats?.avgCost == null ? null : Math.round(Number(stats.avgCost)),
      distances,
      nearest: candidates.reduce<PlaceDistance | null>((best, d) => (best === null || d.meters < best.meters ? d : best), null),
    };
  });

  if (filters.tag) items = items.filter((p) => p.tags.includes(filters.tag as string));
  if (filters.maxDistanceMeters !== undefined) {
    items = items.filter((p) => p.nearest !== null && p.nearest.meters <= (filters.maxDistanceMeters as number));
  }

  // Missing values sort last in both directions.
  const byNumber = (get: (p: PlaceListItem) => number | null, dir: 1 | -1) => (a: PlaceListItem, b: PlaceListItem) => {
    const x = get(a);
    const y = get(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x - y) * dir;
  };
  const sorters: Record<PlaceSort, (a: PlaceListItem, b: PlaceListItem) => number> = {
    recent: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    name: (a, b) => a.name.localeCompare(b.name, "id"),
    distance: byNumber((p) => p.nearest?.meters ?? null, 1),
    score: byNumber((p) => p.avgScore, -1),
    cost: byNumber((p) => p.avgCostAmount ?? p.estimatedCost ?? p.priceMin, 1),
  };
  return items.sort(sorters[filters.sort ?? "recent"]);
}

/** Distinct categories in use, for the filter. */
export async function listPlaceCategories(db: Db): Promise<string[]> {
  const rows = await db.selectDistinct({ category: place.category }).from(place).where(isNull(place.deletedAt)).orderBy(asc(place.category));
  return rows.map((r) => r.category);
}

/** Distinct tags in use, most used first, for suggestions. */
export async function listPlaceTags(db: Db): Promise<string[]> {
  const rows = await db
    .select({ tag: placeTag.tag, n: count() })
    .from(placeTag)
    .innerJoin(place, and(eq(place.id, placeTag.placeId), isNull(place.deletedAt)))
    .groupBy(placeTag.tag)
    .orderBy(desc(count()), asc(placeTag.tag));
  return rows.map((r) => r.tag);
}

export type PlaceDetail = Omit<PlaceListItem, "nearest" | "visitCount" | "avgScore" | "avgCostAmount" | "createdAt"> & {
  mapsUrl: string | null;
  openingHours: string | null;
  reason: string | null;
  sourceRecommendation: string | null;
  plannedDate: string | null;
};

export async function getPlace(db: Db, id: string): Promise<PlaceDetail | null> {
  const [row] = await db
    .select({
      id: place.id,
      name: place.name,
      category: place.category,
      status: place.status,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      mapsUrl: place.mapsUrl,
      openingHours: place.openingHours,
      priceMin: place.priceMin,
      priceMax: place.priceMax,
      reason: place.reason,
      sourceRecommendation: place.sourceRecommendation,
      priority: wishlistPlan.priority,
      estimatedCost: wishlistPlan.estimatedCost,
      plannedDate: wishlistPlan.plannedDate,
    })
    .from(place)
    .leftJoin(wishlistPlan, eq(wishlistPlan.placeId, place.id))
    .where(and(eq(place.id, id), isNull(place.deletedAt)));
  if (!row) return null;
  const [tags, origins] = await Promise.all([
    db.select({ tag: placeTag.tag }).from(placeTag).where(eq(placeTag.placeId, id)).orderBy(asc(placeTag.tag)),
    listOrigins(db),
  ]);
  const point = row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null;
  return { ...row, status: row.status as PlaceDetail["status"], tags: tags.map((t) => t.tag), distances: distancesFrom(point, origins) };
}
