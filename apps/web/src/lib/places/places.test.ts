import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount } from "@/lib/ledger/accounts";
import { listCategories } from "@/lib/ledger/transactions";
import { PlaceError } from "./errors";
import {
  createOrigin,
  createPlace,
  deleteOrigin,
  deletePlace,
  getPlace,
  listOrigins,
  listPlaceCategories,
  listPlaceTags,
  listPlaces,
  updateOrigin,
  updatePlace,
} from "./places";
import { createVisit, deleteVisit, listVisitsForPlace, summarizeVisits, visitedAtFromInput } from "./visits";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
const NOW = new Date("2026-12-21T05:00:00Z");

let accountId: string;
let nongkrongId: string;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  accountId = (await createAccount(db, { name: "GoPay", type: "ewallet", ownerPartyCode: "abid", openingBalance: 1_000_000 })).id;
  nongkrongId = (await listCategories(db, "expense")).find((c) => c.name === "Nongkrong")!.id;
}, 60_000);

const code = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (e) {
    return e instanceof PlaceError ? e.code : e;
  }
  return null;
};

describe("places", () => {
  it("creates a place with tags and a wishlist plan, and reads it back", async () => {
    const { id } = await createPlace(db, {
      name: "Kopi Tujuh",
      category: "cafe",
      tags: ["Outdoor", "ada colokan", "outdoor"],
      lat: -6.2146,
      lng: 106.8451,
      priceMin: 25_000,
      priceMax: 60_000,
      priority: 4,
      estimatedCost: 90_000,
    });
    const p = await getPlace(db, id);
    expect(p).toMatchObject({ name: "Kopi Tujuh", status: "wishlist", priority: 4, estimatedCost: 90_000 });
    expect(p?.tags).toEqual(["ada colokan", "outdoor"]);
  });

  it("is idempotent for a client id", async () => {
    const input = { id: "0192a0aa-0000-7000-8000-000000000001", name: "Warung A", category: "makan" };
    expect((await createPlace(db, input)).created).toBe(true);
    expect((await createPlace(db, input)).created).toBe(false);
    expect((await listPlaces(db, { q: "warung a" })).length).toBe(1);
  });

  it("rejects an unknown status, a price range upside down, and half a coordinate", async () => {
    expect(await code(() => createPlace(db, { name: "X", category: "c", status: "maybe" as never }))).toBe("INVALID_INPUT");
    expect(await code(() => createPlace(db, { name: "X", category: "c", priceMin: 50, priceMax: 10 }))).toBe("INVALID_INPUT");
    expect(await code(() => createPlace(db, { name: "X", category: "c", lat: -6.2 }))).toBe("INVALID_COORDINATES");
    expect(await code(() => createPlace(db, { name: "X", category: "c", lat: 120, lng: 1 }))).toBe("INVALID_INPUT");
  });

  it("takes coordinates from a Google Maps link", async () => {
    const { id } = await createPlace(db, {
      name: "Dari tautan",
      category: "cafe",
      mapsUrl: "https://www.google.com/maps/place/X/@-6.25,106.85,17z",
    });
    expect(await getPlace(db, id)).toMatchObject({ lat: -6.25, lng: 106.85 });
  });

  it("updates fields, replaces tags, and drops the plan for a blacklisted place", async () => {
    const { id } = await createPlace(db, { name: "Ubah", category: "cafe", tags: ["a"], priority: 5 });
    await updatePlace(db, id, { name: "Ubah 2", category: "cafe", tags: ["b", "c"], status: "blacklist", priority: 5 });
    const p = await getPlace(db, id);
    expect(p).toMatchObject({ name: "Ubah 2", status: "blacklist", priority: null });
    expect(p?.tags).toEqual(["b", "c"]);
    expect(await code(() => updatePlace(db, "0192a0aa-0000-7000-8000-00000000ffff", { name: "N", category: "c" }))).toBe("PLACE_NOT_FOUND");
  });

  it("soft deletes", async () => {
    const { id } = await createPlace(db, { name: "Hapus", category: "cafe" });
    await deletePlace(db, id);
    expect(await getPlace(db, id)).toBeNull();
    expect((await listPlaces(db, { q: "hapus" })).length).toBe(0);
    expect(await code(() => deletePlace(db, id))).toBe("PLACE_NOT_FOUND");
  });
});

describe("listPlaces filters, tags, and sort", () => {
  beforeAll(async () => {
    await createPlace(db, { name: "Filter Alpha", category: "resto", status: "visited", tags: ["keluarga"] });
    await createPlace(db, { name: "Filter Beta", category: "resto", status: "wishlist", tags: ["keluarga", "murah"], priceMin: 10_000 });
    await createPlace(db, { name: "Filter Gamma", category: "bar", status: "revisit", priceMin: 5_000 });
  });

  it("filters by status, category, tag, and search text", async () => {
    const names = async (f: Parameters<typeof listPlaces>[1]) => (await listPlaces(db, { ...f, q: f?.q ?? "filter" })).map((p) => p.name).sort();
    expect(await names({ status: "visited" })).toEqual(["Filter Alpha"]);
    expect(await names({ category: "resto" })).toEqual(["Filter Alpha", "Filter Beta"]);
    expect(await names({ tag: "murah" })).toEqual(["Filter Beta"]);
    expect(await names({ q: "GAMMA" })).toEqual(["Filter Gamma"]);
  });

  it("treats % and _ in the search text literally", async () => {
    expect((await listPlaces(db, { q: "%" })).length).toBe(0);
  });

  it("sorts by name and by cost with missing values last", async () => {
    const byName = (await listPlaces(db, { q: "filter", sort: "name" })).map((p) => p.name);
    expect(byName).toEqual(["Filter Alpha", "Filter Beta", "Filter Gamma"]);
    const byCost = (await listPlaces(db, { q: "filter", sort: "cost" })).map((p) => p.name);
    expect(byCost).toEqual(["Filter Gamma", "Filter Beta", "Filter Alpha"]);
  });

  it("lists categories and tags in use", async () => {
    expect(await listPlaceCategories(db)).toEqual(expect.arrayContaining(["resto", "bar", "cafe"]));
    expect((await listPlaceTags(db))[0]).toBe("keluarga");
  });
});

describe("origin points and distance", () => {
  // Three places on a north-south line from the equator: 1, 2, and 5 degrees of latitude away.
  it("computes distances, filters by nearest, and sorts by distance", async () => {
    await createOrigin(db, { name: "Rumah", lat: 0, lng: 0 });
    for (const [name, lat] of [["Dekat", 1], ["Sedang", 2], ["Jauh", 5]] as const) {
      await createPlace(db, { name: `Jarak ${name}`, category: "cafe", lat, lng: 0 });
    }
    await createPlace(db, { name: "Jarak Tanpa Koordinat", category: "cafe" });

    const all = await listPlaces(db, { q: "jarak", sort: "distance" });
    expect(all.map((p) => p.name)).toEqual(["Jarak Dekat", "Jarak Sedang", "Jarak Jauh", "Jarak Tanpa Koordinat"]);
    expect(Math.abs(all[0].nearest!.meters - 111_195)).toBeLessThan(1_200); // within 1 percent
    expect(all[0].distances[0]).toMatchObject({ originName: "Rumah" });
    expect(all[0].nearest!.minutes).toBeGreaterThan(0);

    const near = await listPlaces(db, { q: "jarak", maxDistanceMeters: 250_000 });
    expect(near.map((p) => p.name).sort()).toEqual(["Jarak Dekat", "Jarak Sedang"]);
  });

  it("measures from the chosen origin only", async () => {
    await createOrigin(db, { name: "Kantor", lat: 5, lng: 0 });
    const [rumah, kantor] = await listOrigins(db);
    const fromKantor = await listPlaces(db, { q: "jarak", sort: "distance", originId: kantor.id });
    expect(fromKantor[0].name).toBe("Jarak Jauh");
    const fromRumah = await listPlaces(db, { q: "jarak", sort: "distance", originId: rumah.id });
    expect(fromRumah[0].name).toBe("Jarak Dekat");
    // With no origin chosen the nearest of all origins counts.
    expect((await listPlaces(db, { q: "jarak sedang" }))[0].distances).toHaveLength(2);
  });

  it("updates, deletes, validates, and caps origins", async () => {
    const [first] = await listOrigins(db);
    await updateOrigin(db, first.id, { name: "Rumah baru", lat: 1, lng: 1 });
    expect((await listOrigins(db))[0]).toMatchObject({ name: "Rumah baru", lat: 1, lng: 1 });
    expect(await code(() => createOrigin(db, { name: "Salah", lat: 100, lng: 0 }))).toBe("INVALID_COORDINATES");
    for (let i = 0; i < 8; i++) await createOrigin(db, { name: `T${i}`, lat: i, lng: i });
    expect(await code(() => createOrigin(db, { name: "Satu lagi", lat: 0, lng: 0 }))).toBe("ORIGIN_LIMIT");
    await deleteOrigin(db, first.id);
    expect(await code(() => deleteOrigin(db, first.id))).toBe("ORIGIN_NOT_FOUND");
  });
});

describe("visitedAtFromInput", () => {
  it("builds a Jakarta instant and rejects bad or future input", () => {
    expect(visitedAtFromInput("2026-12-20", "14:32", NOW)?.toISOString()).toBe("2026-12-20T07:32:00.000Z");
    expect(visitedAtFromInput("2026-12-22", "10:00", NOW)).toBeNull();
    expect(visitedAtFromInput("2026-13-01", "10:00", NOW)).toBeNull();
    expect(visitedAtFromInput("2026-12-20", "25:00", NOW)).toBeNull();
    expect(visitedAtFromInput("20-12-2026", "10:00", NOW)).toBeNull();
  });
});

describe("visits", () => {
  const past = new Date("2026-12-10T07:32:00Z");

  it("allows many visits per place and flips a wishlist place to visited", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Satu", category: "cafe" });
    await createVisit(db, { placeId, visitedAt: past, purpose: "work", companions: [{ partyCode: "x" }, { name: "Budi" }], menuOrdered: "Es kopi" });
    await createVisit(db, { placeId, visitedAt: new Date("2026-12-12T07:00:00Z"), purpose: "date" });
    const visits = await listVisitsForPlace(db, placeId);
    expect(visits).toHaveLength(2);
    expect(visits[0].purpose).toBe("date"); // newest first
    expect(visits[1].companions).toEqual(["X", "Budi"]);
    expect((await getPlace(db, placeId))?.status).toBe("visited");
  });

  it("keeps revisit and blacklist as they are", async () => {
    const { id: revisit } = await createPlace(db, { name: "Visit Revisit", category: "cafe", status: "revisit" });
    const { id: black } = await createPlace(db, { name: "Visit Black", category: "cafe", status: "blacklist" });
    await createVisit(db, { placeId: revisit, visitedAt: past });
    await createVisit(db, { placeId: black, visitedAt: past });
    expect((await getPlace(db, revisit))?.status).toBe("revisit");
    expect((await getPlace(db, black))?.status).toBe("blacklist");
  });

  it("creates the transaction with the visit and links both (R11)", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Biaya", category: "cafe" });
    const result = await createVisit(db, {
      placeId,
      visitedAt: past,
      createTransaction: { totalAmount: 87_500, paidFromAccountId: accountId, fundedBy: "abid", borneBy: "personal_abid", categoryId: nongkrongId },
    });
    expect(result.transactionId).toBeTruthy();
    const [tx] = await db.select().from(schema.transaction).where(eq(schema.transaction.id, result.transactionId!));
    expect(tx).toMatchObject({ type: "expense", totalAmount: 87_500, occurredAt: past });
    const [merchant] = await db.select().from(schema.merchant).where(eq(schema.merchant.id, tx.merchantId!));
    expect(merchant.displayName).toBe("Visit Biaya");
    const visits = await listVisitsForPlace(db, placeId);
    expect(visits[0]).toMatchObject({ costAmount: 87_500, transactionId: result.transactionId });
    expect(summarizeVisits(visits)).toEqual({ visitCount: 1, costedCount: 1, totalAmount: 87_500, avgAmount: 87_500 });
  });

  it("rolls back the transaction when the visit cannot be saved", async () => {
    const before = (await db.select().from(schema.transaction)).length;
    const err = await code(() =>
      createVisit(db, {
        placeId: "0192a0aa-0000-7000-8000-00000000ffff",
        visitedAt: past,
        createTransaction: { totalAmount: 10_000, paidFromAccountId: accountId, fundedBy: "abid", borneBy: "personal_abid" },
      }),
    );
    expect(err).toBe("PLACE_NOT_FOUND");
    expect((await db.select().from(schema.transaction)).length).toBe(before);
  });

  it("links an existing transaction once only", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Tautan", category: "cafe" });
    const first = await createVisit(db, {
      placeId,
      visitedAt: past,
      createTransaction: { totalAmount: 20_000, paidFromAccountId: accountId, fundedBy: "abid", borneBy: "personal_abid" },
    });
    const second = await code(() => createVisit(db, { placeId, visitedAt: past, transactionId: first.transactionId! }));
    expect(second).toBe("TRANSACTION_ALREADY_LINKED");
  });

  it("is idempotent for a client id and rejects a future time", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Idem", category: "cafe" });
    const input = { id: "0192a0aa-0000-7000-8000-000000000002", placeId, visitedAt: past };
    expect((await createVisit(db, input)).created).toBe(true);
    expect((await createVisit(db, input)).created).toBe(false);
    expect(await listVisitsForPlace(db, placeId)).toHaveLength(1);
    expect(await code(() => createVisit(db, { placeId, visitedAt: new Date(Date.now() + 86_400_000) }))).toBe("INVALID_DATE");
  });

  it("claims uploaded photos once", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Foto", category: "cafe" });
    const [att] = await db.insert(schema.attachment).values({ storagePath: "ab/x.jpg", mime: "image/jpeg", sha256: "ab", sizeBytes: 10 }).returning({ id: schema.attachment.id });
    const v = await createVisit(db, { placeId, visitedAt: past, attachmentIds: [att.id] });
    expect((await listVisitsForPlace(db, placeId))[0].photoIds).toEqual([att.id]);
    expect(await code(() => createVisit(db, { placeId, visitedAt: past, attachmentIds: [att.id] }))).toBe("INVALID_INPUT");
    expect(v.created).toBe(true);
  });

  it("soft deletes a visit and drops it from the place", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Hapus", category: "cafe" });
    const { id } = await createVisit(db, { placeId, visitedAt: past });
    await deleteVisit(db, id);
    expect(await listVisitsForPlace(db, placeId)).toHaveLength(0);
    expect(await code(() => deleteVisit(db, id))).toBe("VISIT_NOT_FOUND");
  });

  it("shows visit count and average cost in the place list", async () => {
    const { id: placeId } = await createPlace(db, { name: "Visit Rata", category: "cafe" });
    for (const total of [80_000, 100_000]) {
      await createVisit(db, {
        placeId,
        visitedAt: past,
        createTransaction: { totalAmount: total, paidFromAccountId: accountId, fundedBy: "abid", borneBy: "personal_abid" },
      });
    }
    const [row] = await listPlaces(db, { q: "visit rata" });
    expect(row).toMatchObject({ visitCount: 2, avgCostAmount: 90_000 });
  });
});
