import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount } from "@/lib/ledger/accounts";
import { createTransaction } from "@/lib/ledger/transactions";
import { buildDraft, splitOccurredAt, suggestAccount } from "./draft";
import { createScanJob, discardScan, duplicatesAtSave, getScanView, markScanSaved, type Reader } from "./jobs";
import { runOcr } from "./ocr-client";
import { scanResultSchema } from "./schema";
import fixtures from "./fixtures/parser-output.json";

const gopay = scanResultSchema.parse(fixtures.gopay);
const receipt = scanResultSchema.parse(fixtures.receipt);
const transfer = scanResultSchema.parse(fixtures.transfer);

describe("runOcr", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    (async () => new Response(JSON.stringify(body), { status, headers })) as unknown as typeof fetch;

  it("returns the validated result and the phash header", async () => {
    const out = await runOcr(png, "image/png", { fetchImpl: reply(200, fixtures.gopay, { "X-Image-Phash": "ABCDEF0123456789" }) });
    expect(out).toMatchObject({ ok: true, phash: "abcdef0123456789" });
  });
  it("ignores a malformed phash header", async () => {
    const out = await runOcr(png, "image/png", { fetchImpl: reply(200, fixtures.gopay, { "X-Image-Phash": "xyz" }) });
    expect(out).toMatchObject({ ok: true, phash: null });
  });
  it("sends the internal token", async () => {
    let seen: string | null = null;
    const spy = (async (_u: unknown, init: RequestInit) => {
      seen = (init.headers as Record<string, string>)["X-Internal-Token"];
      return new Response(JSON.stringify(fixtures.gopay), { status: 200 });
    }) as unknown as typeof fetch;
    await runOcr(png, "image/png", { fetchImpl: spy, token: "secret" });
    expect(seen).toBe("secret");
  });
  it("maps failures to reasons instead of throwing", async () => {
    expect(await runOcr(png, "image/png", { fetchImpl: reply(422, {}) })).toMatchObject({ ok: false, reason: "unreadable_image" });
    expect(await runOcr(png, "image/png", { fetchImpl: reply(504, {}) })).toMatchObject({ ok: false, reason: "timeout" });
    expect(await runOcr(png, "image/png", { fetchImpl: reply(503, {}) })).toMatchObject({ ok: false, reason: "unavailable" });
    expect(await runOcr(png, "image/png", { fetchImpl: reply(200, { nonsense: true }) })).toMatchObject({ ok: false, reason: "bad_output" });
    const down = (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
    expect(await runOcr(png, "image/png", { fetchImpl: down })).toMatchObject({ ok: false, reason: "unavailable" });
  });
});

describe("draft", () => {
  it("fills an e-wallet payment", () => {
    expect(buildDraft(gopay)).toMatchObject({ type: "expense", amount: "87.500", merchantName: "KOPI TUJUH - Sudirman", date: "2026-11-10", hasTime: true, paymentMethod: "GoPay", lines: [] });
  });
  it("carries items, tax and discount of a receipt", () => {
    const d = buildDraft(receipt);
    expect(d.lines).toHaveLength(3);
    expect(d.tax).toBe("12.500");
    expect(d.discount).toBe("5.000");
  });
  it("treats an outgoing transfer as an expense and an incoming one as income", () => {
    expect(buildDraft(transfer).type).toBe("expense");
    expect(buildDraft({ ...transfer, direction: { ...transfer.direction, value: "in" } }).type).toBe("income");
  });
  it("reads the printed wall clock and knows when there is no time", () => {
    expect(splitOccurredAt("2026-11-10T23:30:00+07:00")).toEqual({ date: "2026-11-10", hasTime: true });
    expect(splitOccurredAt("2026-11-10T00:00:00+07:00")).toEqual({ date: "2026-11-10", hasTime: false });
    expect(splitOccurredAt(null)).toEqual({ date: "", hasTime: false });
  });
  it("suggests an account only when exactly one matches", () => {
    const accounts = [{ id: "1", label: "GoPay" }, { id: "2", label: "BCA" }];
    expect(suggestAccount("Dibayar dengan GoPay", accounts)?.id).toBe("1");
    expect(suggestAccount("Tunai", accounts)).toBeNull();
    expect(suggestAccount("", accounts)).toBeNull();
    expect(suggestAccount("GoPay", [...accounts, { id: "3", label: "GoPay X" }])).toBeNull();
  });
});

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
let wallet: string;
let counter = 0;
const image = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ++counter, 9, 9, 9]);
const readOk = (r: unknown, phash: string | null = "0123456789abcdef"): Reader => async () => ({ ok: true, result: scanResultSchema.parse(r), phash, elapsedMs: 5 });
const readFail: Reader = async () => ({ ok: false, reason: "unavailable", elapsedMs: 3 });

beforeAll(async () => {
  process.env.UPLOADS_DIR = mkdtempSync(path.join(tmpdir(), "jejak-scan-"));
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  wallet = (await createAccount(db, { name: "GoPay", type: "ewallet", ownerPartyCode: "abid", openingBalance: 5_000_000 })).id;
}, 60_000);

describe("scan job lifecycle", () => {
  it("stores the image and a reviewable job", async () => {
    const { jobId, ok } = await createScanJob(db, image(), "image/png", readOk(gopay));
    expect(ok).toBe(true);
    const view = await getScanView(db, jobId, new Date("2026-11-11T10:00:00+07:00"));
    expect(view).toMatchObject({ status: "review", failureMessage: null, transactionId: null });
    expect(view?.imageAttachmentId).toBeTruthy();
    expect(view?.draft?.amount).toBe("87.500");
    expect(view?.validation?.requiresConfirmation).toBe(true);
    const [row] = await pg.select().from(schema.scanJob).where(eq(schema.scanJob.id, jobId));
    expect(row.imagePhash).toBe("0123456789abcdef");
    expect(row.imageSha256).toHaveLength(64);
  });

  it("keeps a failed read as a job with the image, so the form can be filled by hand", async () => {
    const { jobId, ok } = await createScanJob(db, image(), "image/png", readFail);
    expect(ok).toBe(false);
    const view = await getScanView(db, jobId);
    expect(view).toMatchObject({ status: "failed", result: null, draft: null });
    expect(view?.failureMessage).toMatch(/Isi manual/);
    expect(view?.imageAttachmentId).toBeTruthy();
  });

  it("rejects a file that is not an image before anything is stored", async () => {
    await expect(createScanJob(db, new Uint8Array([1, 2, 3, 4]), "image/png", readOk(gopay))).rejects.toThrow();
  });

  it("returns null for an unknown job", async () => {
    expect(await getScanView(db, crypto.randomUUID())).toBeNull();
  });

  it("links the transaction on confirm, once, and then flags the same image as a definite duplicate", async () => {
    const bytes = image();
    const first = await createScanJob(db, bytes, "image/png", readOk(gopay));
    const txId = crypto.randomUUID();
    await createTransaction(db, { id: txId, type: "expense", occurredAt: new Date("2026-11-10T07:32:00Z"), totalAmount: 87_500, paidFromAccountId: wallet, fundedBy: "abid", borneBy: "personal_abid", merchantName: "Kopi Tujuh", source: "scan" });
    expect(await markScanSaved(db, first.jobId, txId)).toBe(true);
    expect(await markScanSaved(db, first.jobId, txId)).toBe(true); // double tap
    expect(await markScanSaved(db, first.jobId, crypto.randomUUID())).toBe(false);

    const saved = await getScanView(db, first.jobId);
    expect(saved).toMatchObject({ status: "saved", transactionId: txId, duplicates: [] });
    const [att] = await pg.select().from(schema.attachment).where(eq(schema.attachment.id, saved!.imageAttachmentId!));
    expect(att).toMatchObject({ ownerType: "transaction", ownerId: txId });

    const again = await createScanJob(db, bytes, "image/png", readOk(gopay));
    const view = await getScanView(db, again.jobId);
    expect(view?.duplicates[0]).toMatchObject({ level: "definite", reason: "same_image" });
  });

  it("checks duplicates again with the corrected values at save time", async () => {
    const { jobId } = await createScanJob(db, image(), "image/png", readOk(receipt, null));
    const txId = crypto.randomUUID();
    await createTransaction(db, { id: txId, type: "expense", occurredAt: new Date("2026-11-10T12:50:00Z"), totalAmount: 132_500, paidFromAccountId: wallet, fundedBy: "abid", borneBy: "personal_abid", merchantName: "Warung Contoh Rasa", source: "manual" });
    const hits = await duplicatesAtSave(db, jobId, { totalAmount: 132_500, occurredAt: new Date("2026-11-10T12:45:00Z"), hasTime: true, merchantName: "Warung Contoh Rasa" });
    expect(hits.some((m) => m.level === "likely" && m.transaction.id === txId)).toBe(true);
    expect(await duplicatesAtSave(db, jobId, { totalAmount: 132_501, occurredAt: new Date("2026-11-10T12:45:00Z"), hasTime: true, merchantName: "Warung Contoh Rasa" })).toEqual([]);
  });

  it("discards a job that is still open and leaves a saved one alone", async () => {
    const open = await createScanJob(db, image(), "image/png", readOk(gopay));
    await discardScan(db, open.jobId);
    expect((await getScanView(db, open.jobId))?.status).toBe("discarded");

    const done = await createScanJob(db, image(), "image/png", readOk(gopay));
    const txId = crypto.randomUUID();
    await createTransaction(db, { id: txId, type: "expense", occurredAt: new Date(), totalAmount: 5_000, paidFromAccountId: wallet, fundedBy: "abid", borneBy: "personal_abid", source: "scan" });
    await markScanSaved(db, done.jobId, txId);
    await discardScan(db, done.jobId);
    expect((await getScanView(db, done.jobId))?.status).toBe("saved");
    expect(await markScanSaved(db, open.jobId, txId)).toBe(false); // a discarded job cannot be saved later
  });
});
