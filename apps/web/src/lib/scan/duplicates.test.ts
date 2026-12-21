import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount } from "@/lib/ledger/accounts";
import { createTransaction, deleteTransaction } from "@/lib/ledger/transactions";
import { blocksSaving, findDuplicates, hammingHex, isDateOnlyTime, type DuplicateCandidate } from "./duplicates";
import { normalizeMerchant, sameMerchant, sequenceRatio, tokenSetRatio } from "./merchant";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
let wallet: string;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  wallet = (await createAccount(db, { name: "GoPay", type: "ewallet", ownerPartyCode: "abid", openingBalance: 5_000_000 })).id;
}, 60_000);

describe("merchant matching (values checked against Python difflib)", () => {
  it("normalizes like docs/06 section 3", () => {
    expect(normalizeMerchant("QRIS KOPI TUJUH - Sudirman")).toBe("kopi tujuh");
    expect(normalizeMerchant("PT Maju Jaya Tbk")).toBe("maju jaya tbk");
    expect(normalizeMerchant("Bayar ke  Warung  Bu Ani")).toBe("warung bu ani");
  });
  it.each([
    ["kopi tujuh", "tujuh kopi", 0.5],
    ["kopi tujuh", "kopi tuju", 0.947368],
    ["kopi tujuh", "warung makan sederhana", 0.1875],
    ["abc", "xyz", 0],
  ])("sequenceRatio(%s, %s)", (a, b, expected) => expect(sequenceRatio(a, b)).toBeCloseTo(expected, 5));
  it.each([
    ["kopi tujuh", "tujuh kopi", 1],
    ["warung kopi senja", "warung kopi", 1],
    ["rumah makan bu endang", "rm bu endang", 0.857143],
    ["kopi tujuh", "warung makan sederhana", 0.1875],
  ])("tokenSetRatio(%s, %s)", (a, b, expected) => expect(tokenSetRatio(a, b)).toBeCloseTo(expected, 5));
  it("sameMerchant needs both names and tolerates branch and word order", () => {
    expect(sameMerchant("KOPI TUJUH - Sudirman", "Kopi Tujuh")).toBe(true);
    expect(sameMerchant("Kopi Tujuh", "Warung Makan Sederhana")).toBe(false);
    expect(sameMerchant("Kopi Tujuh", null)).toBe(false);
    expect(sameMerchant("", "")).toBe(false);
  });
});

describe("hammingHex and date-only times", () => {
  it("counts differing bits", () => {
    expect(hammingHex("0000000000000000", "0000000000000000")).toBe(0);
    expect(hammingHex("0000000000000000", "ffffffffffffffff")).toBe(64);
    expect(hammingHex("00000000000000ff", "0000000000000000")).toBe(8);
    expect(hammingHex("xyz", "0000000000000000")).toBeNull();
  });
  it("treats 12:00 Jakarta as a date-only time", () => {
    expect(isDateOnlyTime(new Date("2026-12-10T05:00:00Z"))).toBe(true);
    expect(isDateOnlyTime(new Date("2026-12-10T05:01:00Z"))).toBe(false);
  });
});

const at = (iso: string) => new Date(iso);
let counter = 0;

/** Saves an expense and, when `scan` is given, links it to a saved scan job like the confirmation screen will. */
async function save(opts: {
  total: number; when: string; merchant?: string; type?: "expense"; scan?: { sha: string; phash?: string; reference?: string; status?: string };
}) {
  const id = crypto.randomUUID();
  await createTransaction(db, {
    id, type: "expense", occurredAt: at(opts.when), totalAmount: opts.total, paidFromAccountId: wallet, fundedBy: "abid",
    borneBy: "personal_abid", merchantName: opts.merchant, source: "manual" as const,
  });
  if (opts.scan) {
    const [job] = await pg
      .insert(schema.scanJob)
      .values({
        status: opts.scan.status ?? "saved",
        imageSha256: opts.scan.sha,
        imagePhash: opts.scan.phash ?? null,
        rawOutput: opts.scan.reference ? { reference_no: { value: opts.scan.reference, confidence: 0.9, evidence: null } } : {},
      })
      .returning();
    await pg.update(schema.transaction).set({ scanJobId: job.id }).where(eq(schema.transaction.id, id));
    return { id, jobId: job.id };
  }
  return { id, jobId: null };
}

const cand = (over: Partial<DuplicateCandidate>): DuplicateCandidate => ({
  totalAmount: 87_500, occurredAt: at("2026-11-10T07:32:00Z"), occurredAtHasTime: true, merchantName: "KOPI TUJUH", ...over,
});

describe("definite: same image", () => {
  it("matches an image already saved", async () => {
    const sha = `sha-${++counter}`;
    const t = await save({ total: 10_000, when: "2026-10-01T03:00:00Z", scan: { sha } });
    const found = await findDuplicates(db, { imageSha256: sha, totalAmount: null, occurredAt: null, occurredAtHasTime: false });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ level: "definite", reason: "same_image", transaction: { id: t.id } });
  });
  it("ignores scans that were not saved, deleted transactions, and the scan itself", async () => {
    const draft = `sha-${++counter}`;
    await save({ total: 11_000, when: "2026-10-02T03:00:00Z", scan: { sha: draft, status: "review" } });
    const removed = `sha-${++counter}`;
    const gone = await save({ total: 12_000, when: "2026-10-03T03:00:00Z", scan: { sha: removed } });
    await deleteTransaction(db, gone.id);
    const own = `sha-${++counter}`;
    const mine = await save({ total: 13_000, when: "2026-10-04T03:00:00Z", scan: { sha: own } });
    const none = { totalAmount: null, occurredAt: null, occurredAtHasTime: false };
    expect(await findDuplicates(db, { imageSha256: draft, ...none })).toEqual([]);
    expect(await findDuplicates(db, { imageSha256: removed, ...none })).toEqual([]);
    expect(await findDuplicates(db, { imageSha256: own, scanJobId: mine.jobId!, ...none })).toEqual([]);
  });
});

describe("definite: same reference and total", () => {
  it("matches the same reference with the same total, ignoring case", async () => {
    const t = await save({ total: 1_500_000, when: "2026-11-01T03:00:00Z", scan: { sha: `sha-${++counter}`, reference: "BIF20261101ABC" } });
    const found = await findDuplicates(db, { referenceNo: "bif20261101abc", totalAmount: 1_500_000, occurredAt: null, occurredAtHasTime: false });
    expect(found[0]).toMatchObject({ level: "definite", reason: "same_reference", transaction: { id: t.id } });
  });
  it("needs the same total and a reference of at least 6 characters", async () => {
    await save({ total: 2_000_000, when: "2026-11-02T03:00:00Z", scan: { sha: `sha-${++counter}`, reference: "SHORT1" } });
    await save({ total: 2_100_000, when: "2026-11-02T04:00:00Z", scan: { sha: `sha-${++counter}`, reference: "LONGREF123" } });
    const base = { occurredAt: null, occurredAtHasTime: false };
    expect(await findDuplicates(db, { referenceNo: "LONGREF123", totalAmount: 2_200_000, ...base })).toEqual([]);
    expect(await findDuplicates(db, { referenceNo: "ABC12", totalAmount: 2_000_000, ...base })).toEqual([]);
  });
});

describe("likely: same total, close in time, similar merchant", () => {
  it("flags a manual entry for the same purchase", async () => {
    const t = await save({ total: 87_500, when: "2026-11-10T08:10:00Z", merchant: "Kopi Tujuh" }); // 38 minutes later
    const found = await findDuplicates(db, cand({}));
    expect(found.find((m) => m.transaction.id === t.id)).toMatchObject({ level: "likely", reason: "same_amount_time_merchant" });
  });
  it("does not flag another merchant, another total, or a different day", async () => {
    await save({ total: 91_000, when: "2026-11-20T08:00:00Z", merchant: "Kopi Tujuh" });
    await save({ total: 91_000, when: "2026-11-20T09:00:00Z", merchant: "Warung Makan Sederhana" });
    const same = { totalAmount: 91_000, occurredAt: at("2026-11-20T08:30:00Z"), occurredAtHasTime: true };
    const found = await findDuplicates(db, { ...same, merchantName: "Kopi Tujuh" });
    expect(found).toHaveLength(1);
    expect(found[0].transaction.merchantName).toBe("Kopi Tujuh");
    expect(await findDuplicates(db, { ...same, totalAmount: 91_001, merchantName: "Kopi Tujuh" })).toEqual([]);
    expect(await findDuplicates(db, { ...same, occurredAt: at("2026-11-22T08:30:00Z"), merchantName: "Kopi Tujuh" })).toEqual([]);
  });
  it("keeps a 24 hour window with times, and widens to 3 days when a date has no time", async () => {
    await save({ total: 45_000, when: "2026-12-01T03:00:00Z", merchant: "Bakso Pak Slamet" });
    const c = { totalAmount: 45_000, merchantName: "Bakso Pak Slamet" };
    const day2 = at("2026-12-02T09:00:00Z"); // 30 hours later
    expect(await findDuplicates(db, { ...c, occurredAt: day2, occurredAtHasTime: true })).toEqual([]);
    expect(await findDuplicates(db, { ...c, occurredAt: day2, occurredAtHasTime: false })).toHaveLength(1);
    expect(await findDuplicates(db, { ...c, occurredAt: at("2026-12-05T09:00:00Z"), occurredAtHasTime: false })).toEqual([]); // 4 days
  });
  it("treats a stored 12:00 Jakarta entry as date only", async () => {
    await save({ total: 52_000, when: "2026-12-08T05:00:00Z", merchant: "Toko Roti" }); // 12:00 Jakarta
    const found = await findDuplicates(db, { totalAmount: 52_000, merchantName: "Toko Roti", occurredAt: at("2026-12-10T05:00:00Z"), occurredAtHasTime: true });
    expect(found).toHaveLength(1); // 48 hours apart, allowed because the stored time is date only
  });
  it("does not flag a repeated reimbursement transfer of the same amount on another day", async () => {
    await save({ total: 500_000, when: "2026-11-05T03:00:00Z", merchant: "Transfer ke Gita" });
    expect(await findDuplicates(db, { totalAmount: 500_000, merchantName: "Transfer ke Gita", occurredAt: at("2026-11-19T03:00:00Z"), occurredAtHasTime: true })).toEqual([]);
  });
  it("needs a merchant on the scan, so merchant-less transfers rely on reference or image", async () => {
    await save({ total: 777_000, when: "2026-11-06T03:00:00Z", merchant: "Seseorang" });
    expect(await findDuplicates(db, { totalAmount: 777_000, merchantName: null, occurredAt: at("2026-11-06T03:30:00Z"), occurredAtHasTime: true })).toEqual([]);
  });
  it("ignores deleted transactions", async () => {
    const t = await save({ total: 63_000, when: "2026-12-03T03:00:00Z", merchant: "Es Teler 77" });
    await deleteTransaction(db, t.id);
    expect(await findDuplicates(db, { totalAmount: 63_000, merchantName: "Es Teler 77", occurredAt: at("2026-12-03T03:10:00Z"), occurredAtHasTime: true })).toEqual([]);
  });
});

describe("possible: similar image", () => {
  it("matches within 6 differing bits and not at 7", async () => {
    const t = await save({ total: 33_000, when: "2026-12-04T03:00:00Z", scan: { sha: `sha-${++counter}`, phash: "ffff000000000000" } });
    const none = { totalAmount: null, occurredAt: null, occurredAtHasTime: false };
    const near = await findDuplicates(db, { imagePhash: "ffff00000000003f", ...none }); // 6 bits
    expect(near[0]).toMatchObject({ level: "possible", reason: "similar_image", transaction: { id: t.id } });
    expect(await findDuplicates(db, { imagePhash: "ffff00000000007f", ...none })).toEqual([]); // 7 bits
  });
});

describe("combining and blocking", () => {
  it("returns one entry per transaction with the strongest level, strongest first", async () => {
    const sha = `sha-${++counter}`;
    const t = await save({ total: 87_500, when: "2026-11-10T07:40:00Z", merchant: "Kopi Tujuh", scan: { sha, phash: "00ff00ff00ff00ff" } });
    const found = await findDuplicates(db, cand({ imageSha256: sha, imagePhash: "00ff00ff00ff00ff" }));
    const mine = found.filter((m) => m.transaction.id === t.id);
    expect(mine).toHaveLength(1);
    expect(mine[0].level).toBe("definite");
    expect(found[0].level).toBe("definite");
  });
  it("only a definite match blocks saving, and force save overrides it", () => {
    const tx = { id: "x", type: "expense", occurredAt: new Date(), totalAmount: 1, merchantName: null, source: "manual" };
    const definite = [{ level: "definite" as const, reason: "same_image" as const, transaction: tx }];
    const likely = [{ level: "likely" as const, reason: "same_amount_time_merchant" as const, transaction: tx }];
    expect(blocksSaving(definite, false)).toBe(true);
    expect(blocksSaving(definite, true)).toBe(false);
    expect(blocksSaving(likely, false)).toBe(false);
    expect(blocksSaving([], false)).toBe(false);
  });
});
