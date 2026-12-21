import { describe, expect, it } from "vitest";
import { coerceAmount, scanResultSchema, type ScanResult } from "./schema";
import fixtures from "./fixtures/parser-output.json";
import { validateScan, withoutItems } from "./validate";

const NOW = new Date("2026-12-21T10:00:00+07:00");
const none = { value: null, confidence: 0, evidence: null };
const f = <T>(value: T, confidence = 0.95) => ({ value, confidence, evidence: null });

function scan(over: Partial<ScanResult> = {}): ScanResult {
  return {
    schema_version: "1.0",
    doc_type: "ewallet_payment",
    currency: "IDR",
    merchant_name: f("KOPI TUJUH"),
    occurred_at: f("2026-12-20T14:32:00+07:00"),
    total_amount: f(87500),
    subtotal_amount: none,
    tax_amount: none,
    service_amount: none,
    discount_amount: none,
    payment_method: f("GoPay"),
    reference_no: f("A1B2C3D4E5"),
    counterparty_name: none,
    direction: f("out" as const),
    items: [],
    warnings: [],
    ...over,
  } as ScanResult;
}

const item = (name: string, qty: number, unit: number, line = qty * unit, conf = 0.9) => ({
  name: f(name, conf),
  quantity: f(qty, conf),
  unit_price: f(unit, conf),
  line_amount: f(line, conf),
});
const codes = (r: ScanResult) => validateScan(r, NOW).issues.map((i) => i.code);

describe("V1 total", () => {
  it("accepts a normal total", () => {
    const v = validateScan(scan(), NOW);
    expect(v.issues).toEqual([]);
    expect(v.canSave).toBe(true);
  });
  it.each([
    [null, "belum terbaca"],
    [0, "lebih dari Rp 0"],
    [100_000_001, "melebihi batas"],
  ])("blocks total %j", (value, text) => {
    const v = validateScan(scan({ total_amount: f(value) }), NOW);
    expect(v.canSave).toBe(false);
    expect(v.issues.find((i) => i.code === "V1")?.message).toContain(text);
  });
  it("allows exactly the ceiling", () => expect(validateScan(scan({ total_amount: f(100_000_000) }), NOW).canSave).toBe(true));
});

describe("V2 items add up", () => {
  const base = { doc_type: "receipt" as const };
  it("is silent when items + tax + service - discount equal the total", () => {
    const r = scan({
      ...base,
      items: [item("Kopi", 2, 35000), item("Roti", 1, 25000)],
      tax_amount: f(9500),
      discount_amount: f(5000),
      total_amount: f(70000 + 25000 + 9500 - 5000),
    });
    expect(codes(r)).not.toContain("V2");
  });
  it("warns for a rounding difference up to Rp 100", () => {
    const v = validateScan(scan({ ...base, items: [item("Kopi", 1, 35000)], total_amount: f(35100) }), NOW);
    expect(v.issues.find((i) => i.code === "V2")).toMatchObject({ severity: "warn" });
    expect(v.canSave).toBe(true);
    expect(v.offerIgnoreItems).toBe(false);
  });
  it("is an error above Rp 100 and offers to drop the items", () => {
    const v = validateScan(scan({ ...base, items: [item("Kopi", 1, 35000)], total_amount: f(36000) }), NOW);
    expect(v.issues.find((i) => i.code === "V2")).toMatchObject({ severity: "error" });
    expect(v.canSave).toBe(false);
    expect(v.offerIgnoreItems).toBe(true);
  });
  it("dropping the items clears the error and keeps the total", () => {
    const bad = scan({ ...base, items: [item("Kopi", 1, 35000)], tax_amount: f(500), total_amount: f(36000) });
    const kept = withoutItems(bad);
    expect(kept.total_amount.value).toBe(36000);
    expect(kept.items).toEqual([]);
    const v = validateScan(kept, NOW);
    expect(v.canSave).toBe(true);
    expect(v.issues.map((i) => i.code)).not.toContain("V2");
  });
  it("does not run without items or without a total", () => {
    expect(codes(scan({ ...base, total_amount: f(5000) }))).not.toContain("V2");
    expect(codes(scan({ ...base, items: [item("Kopi", 1, 35000)], total_amount: f(null) }))).not.toContain("V2");
  });
});

describe("V3 item arithmetic", () => {
  it("warns when quantity x price differs from the line amount by more than Rp 1", () => {
    const r = scan({ doc_type: "receipt", items: [item("Teh", 2, 5000, 9000)], total_amount: f(9000) });
    const issue = validateScan(r, NOW).issues.find((i) => i.code === "V3");
    expect(issue).toMatchObject({ severity: "warn", fields: ["items.0.quantity", "items.0.unit_price", "items.0.line_amount"] });
  });
  it("tolerates Rp 1 and ignores items with missing numbers", () => {
    expect(codes(scan({ doc_type: "receipt", items: [item("Teh", 3, 3333, 9998)], total_amount: f(9998) }))).not.toContain("V3");
    const partial = { ...item("Teh", 2, 5000, 9000), unit_price: none };
    expect(codes(scan({ doc_type: "receipt", items: [partial], total_amount: f(9000) }))).not.toContain("V3");
  });
});

describe("V4 date", () => {
  it.each([
    ["2026-12-22T09:00:00+07:00", false],
    ["2026-12-23T11:00:00+07:00", true], // more than one day ahead
    ["2024-12-22T10:00:00+07:00", false],
    ["2024-12-20T10:00:00+07:00", true], // more than two years back
    ["bukan tanggal", true],
  ])("date %s warns: %s", (at, warns) => {
    expect(codes(scan({ occurred_at: f(at) })).includes("V4")).toBe(warns);
  });
  it("does not warn when the date is missing (V7 handles it)", () => expect(codes(scan({ occurred_at: none }))).not.toContain("V4"));
});

describe("V6 transfer identity", () => {
  const transfer = { doc_type: "bank_transfer" as const, merchant_name: none };
  it("warns without counterparty and reference", () => {
    expect(codes(scan({ ...transfer, reference_no: none }))).toContain("V6");
  });
  it.each([
    ["counterparty", { counterparty_name: f("GITA"), reference_no: none }],
    ["reference", { reference_no: f("20261212BIF0001234") }],
  ])("is fine with a %s", (_n, over) => expect(codes(scan({ ...transfer, ...over }))).not.toContain("V6"));
  it("does not apply to other document types", () => expect(codes(scan({ reference_no: none }))).not.toContain("V6"));
});

describe("V7 confidence flags", () => {
  it("highlights low confidence fields", () => {
    const v = validateScan(scan({ payment_method: f("GoPay", 0.6), total_amount: f(87500, 0.6) }), NOW);
    expect(v.flags).toMatchObject({ payment_method: "check", total_amount: "check" });
  });
  it("marks the three required fields as required below 0.5 or when missing", () => {
    const v = validateScan(scan({ merchant_name: f("X", 0.4), occurred_at: none, total_amount: f(87500, 0.3) }), NOW);
    expect(v.flags).toMatchObject({ merchant_name: "required", occurred_at: "required", total_amount: "required" });
    expect(v.issues.find((i) => i.code === "V7")?.fields.sort()).toEqual(["merchant_name", "occurred_at", "total_amount"]);
    expect(v.canSave).toBe(true); // V7 asks for a check, it does not block
  });
  it("leaves confident and empty optional fields alone", () => {
    expect(validateScan(scan(), NOW).flags).toEqual({});
  });
  it("flags weak item fields with their position", () => {
    const r = scan({ doc_type: "receipt", items: [item("Kopi", 1, 35000, 35000, 0.5)], total_amount: f(35000) });
    expect(validateScan(r, NOW).flags["items.0.name"]).toBe("check");
  });
});

describe("V8 confirmation", () => {
  it("always requires the user to confirm", () => {
    expect(validateScan(scan(), NOW).requiresConfirmation).toBe(true);
    expect(validateScan(scan({ total_amount: f(null) }), NOW).requiresConfirmation).toBe(true);
  });
});

describe("V5 amounts arriving as text", () => {
  it.each([
    ["Rp 87.500", 87500], ["87,500", 87500], ["87.500,00", 87500], ["87rb", 87000], [87500, 87500], [87500.4, 87500], [null, null],
  ])("coerces %j to %j", (raw, expected) => expect(coerceAmount(raw)).toBe(expected));
  it("rejects what cannot be read", () => {
    expect(typeof coerceAmount("abc")).toBe("symbol");
    expect(typeof coerceAmount(Number.NaN)).toBe("symbol");
    expect(typeof coerceAmount({})).toBe("symbol");
  });
});

describe("wire schema", () => {
  const wire = {
    schema_version: "1.0", doc_type: "ewallet_payment", currency: "IDR",
    merchant_name: { value: "KOPI TUJUH", confidence: 0.93, evidence: "KOPI TUJUH - Sudirman" },
    occurred_at: { value: "2026-11-10T14:32:00+07:00", confidence: 0.88, evidence: null },
    total_amount: { value: "Rp 87.500", confidence: 0.97, evidence: "Rp87.500" },
    subtotal_amount: { value: null, confidence: 0, evidence: null },
    tax_amount: { value: null, confidence: 0, evidence: null },
    service_amount: { value: null, confidence: 0, evidence: null },
    discount_amount: { value: null, confidence: 0, evidence: null },
    payment_method: { value: "GoPay", confidence: 0.9, evidence: null },
    reference_no: { value: "A1B2C3D4E5", confidence: 0.8, evidence: null },
    counterparty_name: { value: null, confidence: 0, evidence: null },
    direction: { value: "out", confidence: 0.9, evidence: null },
    items: [], warnings: [],
  };
  it("parses the service output and corrects text amounts (V5)", () => {
    expect(scanResultSchema.parse(wire).total_amount.value).toBe(87500);
  });
  it.each([
    ["wrong version", { schema_version: "2.0" }],
    ["unknown doc type", { doc_type: "invoice" }],
    ["bad confidence", { merchant_name: { value: "x", confidence: 1.5, evidence: null } }],
    ["unreadable amount", { total_amount: { value: "abc", confidence: 1, evidence: null } }],
    ["bad direction", { direction: { value: "keluar", confidence: 1, evidence: null } }],
  ])("rejects %s", (_n, over) => expect(scanResultSchema.safeParse({ ...wire, ...over }).success).toBe(false));
});

// Contract check: real output of apps/ocr/app/parser.py (generated from its own test texts) must parse here and validate cleanly.
// If the Python schema changes, regenerate this file from the parser and fix both sides together.
describe("contract with the Python service", () => {
  it.each(Object.keys(fixtures))("parses the %s output", (name) => {
    const parsed = scanResultSchema.parse((fixtures as Record<string, unknown>)[name]);
    expect(parsed.schema_version).toBe("1.0");
  });

  it("a clean receipt from the parser passes the checks that depend on its own arithmetic", () => {
    const receipt = scanResultSchema.parse(fixtures.receipt);
    const v = validateScan(receipt, new Date("2026-11-11T00:00:00+07:00"));
    expect(v.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(v.canSave).toBe(true);
  });
});
