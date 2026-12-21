import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { PlaceError } from "./errors";
import { createPlace } from "./places";
import {
  createParameter,
  getReviewsForVisit,
  listParameters,
  placeScoreSummary,
  recalculateReviews,
  saveReview,
  updateParameter,
  weightedScore,
} from "./reviews";
import { createVisit } from "./visits";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;

let placeId: string;
let visitId: string;
let kopi: string;
let wifi: string;
let harga: string;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  placeId = (await createPlace(db, { name: "Kopi Tujuh", category: "cafe" })).id;
  visitId = (await createVisit(db, { placeId, visitedAt: new Date("2026-12-10T05:00:00Z") })).id;
  const params = await listParameters(db);
  const idOf = (name: string) => params.find((p) => p.name === name)!.id;
  kopi = idOf("Kopi"); // weight 1
  wifi = idOf("Wifi"); // weight 0.5
  harga = idOf("Harga vs value"); // weight 1.5
}, 60_000);

const code = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (e) {
    return e instanceof PlaceError ? e.code : e;
  }
  return null;
};

describe("weightedScore (R12)", () => {
  it("is SUM(score x weight) / SUM(weight) with two decimals", () => {
    // (5x1 + 3x0.5 + 4x1.5) / 3 = 12.5 / 3 = 4.1666...
    expect(weightedScore([{ score: 5, weight: 1 }, { score: 3, weight: 0.5 }, { score: 4, weight: 1.5 }])).toBe(4.17);
  });

  it("equals the score when all scores are equal, whatever the weights", () => {
    expect(weightedScore([{ score: 4, weight: 0.3 }, { score: 4, weight: 2.7 }])).toBe(4);
  });

  it("is null with nothing rated", () => {
    expect(weightedScore([])).toBeNull();
  });

  it("rounds half up on exact ties", () => {
    // (5 + 4) / 2 = 4.5 exactly; (1x1 + 2x2) / 3 = 1.666... -> 1.67
    expect(weightedScore([{ score: 5, weight: 1 }, { score: 4, weight: 1 }])).toBe(4.5);
    expect(weightedScore([{ score: 1, weight: 1 }, { score: 2, weight: 2 }])).toBe(1.67);
  });
});

describe("saveReview", () => {
  it("stores the score, the weight snapshot, and the pros and cons", async () => {
    const r = await saveReview(db, {
      visitId,
      reviewer: "abid",
      scores: { [kopi]: 5, [wifi]: 3, [harga]: 4 },
      pros: "Kopi enak",
      cons: "Ramai",
      suitableFor: ["kerja", "date"],
    });
    expect(r.weightedScore).toBe(4.17);
    const [saved] = await getReviewsForVisit(db, visitId);
    expect(saved).toMatchObject({ reviewer: "abid", weightedScore: 4.17, pros: "Kopi enak", suitableFor: ["kerja", "date"] });
    expect(saved.scores.map((s) => [s.name, s.score, s.weightSnapshot]).sort()).toEqual([
      ["Harga vs value", 4, 1.5],
      ["Kopi", 5, 1],
      ["Wifi", 3, 0.5],
    ]);
  });

  it("replaces the earlier review of the same visit and reviewer", async () => {
    await saveReview(db, { visitId, reviewer: "abid", scores: { [kopi]: 2 } });
    const reviews = await getReviewsForVisit(db, visitId);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ weightedScore: 2, pros: null, scores: [expect.objectContaining({ name: "Kopi" })] });
  });

  it("rejects scores outside 1 to 5, unknown parameters, and unknown visits", async () => {
    expect(await code(() => saveReview(db, { visitId, reviewer: "abid", scores: { [kopi]: 6 } }))).toBe("INVALID_SCORE");
    expect(await code(() => saveReview(db, { visitId, reviewer: "abid", scores: { [kopi]: 0 } }))).toBe("INVALID_SCORE");
    expect(await code(() => saveReview(db, { visitId, reviewer: "abid", scores: { [kopi]: 3.5 } }))).toBe("INVALID_SCORE");
    expect(await code(() => saveReview(db, { visitId, reviewer: "abid", scores: { "0192a0aa-0000-7000-8000-00000000ffff": 3 } }))).toBe("PARAMETER_NOT_FOUND");
    expect(await code(() => saveReview(db, { visitId: "0192a0aa-0000-7000-8000-00000000ffff", reviewer: "abid", scores: {} }))).toBe("VISIT_NOT_FOUND");
    expect(await code(() => saveReview(db, { visitId, reviewer: "budi" as never, scores: {} }))).toBe("INVALID_INPUT");
  });

  it("keeps a review with only text and no score", async () => {
    const { id } = await createVisit(db, { placeId, visitedAt: new Date("2026-12-11T05:00:00Z") });
    const r = await saveReview(db, { visitId: id, reviewer: "x", scores: {}, pros: "Nyaman" });
    expect(r.weightedScore).toBeNull();
  });
});

describe("changing a weight (R12)", () => {
  it("does not change old reviews, and recalculation does", async () => {
    await saveReview(db, { visitId, reviewer: "abid", scores: { [kopi]: 5, [wifi]: 1 } }); // (5x1 + 1x0.5)/1.5 = 3.67
    expect((await getReviewsForVisit(db, visitId))[0].weightedScore).toBe(3.67);

    await updateParameter(db, wifi, { name: "Wifi", weight: 3 });
    expect((await getReviewsForVisit(db, visitId))[0].weightedScore).toBe(3.67);
    expect((await getReviewsForVisit(db, visitId))[0].scores.find((s) => s.name === "Wifi")?.weightSnapshot).toBe(0.5);

    // A new review uses the new weight: (5x1 + 1x3)/4 = 2.
    const other = (await createVisit(db, { placeId, visitedAt: new Date("2026-12-12T05:00:00Z") })).id;
    expect((await saveReview(db, { visitId: other, reviewer: "abid", scores: { [kopi]: 5, [wifi]: 1 } })).weightedScore).toBe(2);

    expect(await recalculateReviews(db)).toBeGreaterThanOrEqual(2);
    expect((await getReviewsForVisit(db, visitId))[0].weightedScore).toBe(2);
    expect((await getReviewsForVisit(db, visitId))[0].scores.find((s) => s.name === "Wifi")?.weightSnapshot).toBe(3);
  });
});

describe("parameters", () => {
  it("creates, renames, deactivates, and refuses duplicates", async () => {
    await createParameter(db, { name: "Pelayanan", weight: 1.25 });
    const created = (await listParameters(db)).find((p) => p.name === "Pelayanan")!;
    expect(created.weight).toBe(1.25);
    expect(await code(() => createParameter(db, { name: "Pelayanan", weight: 1 }))).toBe("PARAMETER_DUPLICATE");
    expect(await code(() => updateParameter(db, created.id, { name: "Kopi", weight: 1 }))).toBe("PARAMETER_DUPLICATE");
    expect(await code(() => createParameter(db, { name: "Nol", weight: 0 }))).toBe("INVALID_INPUT");
    await updateParameter(db, created.id, { name: "Pelayanan", weight: 1, active: false });
    expect((await listParameters(db)).some((p) => p.name === "Pelayanan")).toBe(false);
    expect((await listParameters(db, { includeInactive: true })).some((p) => p.name === "Pelayanan")).toBe(true);
  });
});

describe("placeScoreSummary", () => {
  it("compares Abid and X and averages overall", async () => {
    const { id: p } = await createPlace(db, { name: "Banding", category: "cafe" });
    const v1 = (await createVisit(db, { placeId: p, visitedAt: new Date("2026-12-01T05:00:00Z") })).id;
    const v2 = (await createVisit(db, { placeId: p, visitedAt: new Date("2026-12-02T05:00:00Z") })).id;
    await saveReview(db, { visitId: v1, reviewer: "abid", scores: { [kopi]: 5 } });
    await saveReview(db, { visitId: v2, reviewer: "abid", scores: { [kopi]: 4 } });
    await saveReview(db, { visitId: v1, reviewer: "x", scores: { [kopi]: 3 } });
    expect(await placeScoreSummary(db, p)).toEqual({ reviewCount: 3, overall: 4, abid: 4.5, x: 3, abidCount: 2, xCount: 1 });
  });

  it("ignores reviews of deleted visits", async () => {
    const { id: p } = await createPlace(db, { name: "Banding Hapus", category: "cafe" });
    const v = (await createVisit(db, { placeId: p, visitedAt: new Date("2026-12-01T05:00:00Z") })).id;
    await saveReview(db, { visitId: v, reviewer: "abid", scores: { [kopi]: 5 } });
    await db.update(schema.visit).set({ deletedAt: new Date() }).where(eq(schema.visit.id, v));
    expect((await placeScoreSummary(db, p)).reviewCount).toBe(0);
  });
});
