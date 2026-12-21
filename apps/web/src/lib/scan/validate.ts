// Deterministic checks on a scan result (docs/06 section 2, rules V1 to V8). Pure: no database, no clock except `now`.
// The model only reads. These rules decide what the user must look at before anything is saved.
import type { ScanResult } from "./schema";

export type Severity = "error" | "warn" | "info";
export type Issue = {
  code: "V1" | "V2" | "V3" | "V4" | "V6" | "V7";
  severity: Severity;
  /** Field names to highlight, for example "total_amount" or "items.0.line_amount". */
  fields: string[];
  message: string;
};
export type FieldFlag = "check" | "required";

export type Validation = {
  issues: Issue[];
  /** V7: "check" is highlighted, "required" must be confirmed by the user. */
  flags: Record<string, FieldFlag>;
  /** Errors block saving until the user fixes the value, or (for V2) chooses to drop the items. */
  canSave: boolean;
  /** V2 failed: offer "Abaikan item, simpan total saja". */
  offerIgnoreItems: boolean;
  /** V8: always true. Nothing is saved without the user seeing and pressing save. */
  requiresConfirmation: true;
};

export const LIMITS = {
  maxTotal: 100_000_000, // V1, a sane ceiling that can be changed
  roundingTolerance: 100, // V2, printed receipts round to the nearest Rp 100
  itemTolerance: 1, // V3
  maxFutureDays: 1, // V4
  maxPastYears: 2, // V4
  lowConfidence: 0.75, // V7
  requiredConfidence: 0.5, // V7
} as const;

const DAY = 24 * 60 * 60 * 1000;
const rupiah = (n: number) => `Rp ${String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

const REQUIRED = ["merchant_name", "occurred_at", "total_amount"] as const;
const FLAGGED = [
  "merchant_name", "occurred_at", "total_amount", "subtotal_amount", "tax_amount", "service_amount", "discount_amount",
  "payment_method", "reference_no", "counterparty_name", "direction",
] as const;

export function validateScan(result: ScanResult, now: Date = new Date()): Validation {
  const issues: Issue[] = [];
  const flags: Record<string, FieldFlag> = {};
  let offerIgnoreItems = false;

  // V1: total is a whole number of Rupiah, more than zero, within the ceiling.
  const total = result.total_amount.value;
  if (total === null) {
    issues.push({ code: "V1", severity: "error", fields: ["total_amount"], message: "Total belum terbaca. Isi nominalnya." });
  } else if (total <= 0) {
    issues.push({ code: "V1", severity: "error", fields: ["total_amount"], message: "Total harus lebih dari Rp 0." });
  } else if (total > LIMITS.maxTotal) {
    issues.push({
      code: "V1",
      severity: "error",
      fields: ["total_amount"],
      message: `Total ${rupiah(total)} melebihi batas wajar ${rupiah(LIMITS.maxTotal)}. Periksa kembali.`,
    });
  }

  // V2: items, tax and service minus discount must add up to the total.
  const items = result.items;
  if (items.length > 0 && total !== null) {
    const sum =
      items.reduce((s, i) => s + (i.line_amount.value ?? 0), 0) +
      (result.tax_amount.value ?? 0) +
      (result.service_amount.value ?? 0) -
      (result.discount_amount.value ?? 0);
    const diff = total - sum;
    if (diff !== 0) {
      const small = Math.abs(diff) <= LIMITS.roundingTolerance;
      issues.push({
        code: "V2",
        severity: small ? "warn" : "error",
        fields: ["total_amount", "items"],
        message: small
          ? `Jumlah item berbeda ${rupiah(diff)} dari total. Kemungkinan pembulatan struk.`
          : `Jumlah item (termasuk pajak, service, diskon) ${rupiah(sum)} tidak sama dengan total ${rupiah(total)}.`,
      });
      if (!small) offerIgnoreItems = true;
    }
  }

  // V3: quantity times unit price equals the line amount.
  items.forEach((item, i) => {
    const { quantity, unit_price: unit, line_amount: line } = item;
    if (quantity.value !== null && unit.value !== null && line.value !== null) {
      if (Math.abs(quantity.value * unit.value - line.value) > LIMITS.itemTolerance) {
        issues.push({
          code: "V3",
          severity: "warn",
          fields: [`items.${i}.quantity`, `items.${i}.unit_price`, `items.${i}.line_amount`],
          message: `Item ${i + 1}: ${quantity.value} x ${rupiah(unit.value)} tidak sama dengan ${rupiah(line.value)}.`,
        });
      }
    }
  });

  // V4: the date is real, not in the future, and not older than two years.
  const at = result.occurred_at.value;
  if (at !== null) {
    const when = new Date(at);
    if (Number.isNaN(when.getTime())) {
      issues.push({ code: "V4", severity: "warn", fields: ["occurred_at"], message: "Tanggal tidak terbaca dengan benar. Periksa." });
    } else if (when.getTime() > now.getTime() + LIMITS.maxFutureDays * DAY) {
      issues.push({ code: "V4", severity: "warn", fields: ["occurred_at"], message: "Tanggal ada di masa depan. Periksa." });
    } else {
      const limit = new Date(now);
      limit.setUTCFullYear(limit.getUTCFullYear() - LIMITS.maxPastYears);
      if (when.getTime() < limit.getTime()) {
        issues.push({ code: "V4", severity: "warn", fields: ["occurred_at"], message: "Tanggal lebih dari 2 tahun lalu. Periksa." });
      }
    }
  }

  // V6: a transfer needs to say to or from whom, or carry a reference number.
  if (result.doc_type === "bank_transfer" && !result.counterparty_name.value && !result.reference_no.value) {
    issues.push({
      code: "V6",
      severity: "warn",
      fields: ["counterparty_name", "reference_no"],
      message: "Transfer tanpa nama penerima atau nomor referensi. Isi salah satunya agar mudah dilacak.",
    });
  }

  // V7: highlight what the reader was unsure about. The three required fields must be checked at lower confidence.
  for (const name of FLAGGED) {
    const field = result[name];
    const required = (REQUIRED as readonly string[]).includes(name);
    if (required && (field.value === null || field.confidence < LIMITS.requiredConfidence)) flags[name] = "required";
    else if (field.value !== null && field.confidence < LIMITS.lowConfidence) flags[name] = "check";
  }
  items.forEach((item, i) => {
    for (const key of ["name", "quantity", "unit_price", "line_amount"] as const) {
      const field = item[key];
      if (field.value !== null && field.confidence < LIMITS.lowConfidence) flags[`items.${i}.${key}`] = "check";
    }
  });
  const required = Object.entries(flags).filter(([, f]) => f === "required").map(([k]) => k);
  if (required.length > 0) {
    issues.push({ code: "V7", severity: "info", fields: required, message: "Ada isian penting yang kurang yakin terbaca. Wajib dicek sebelum simpan." });
  }

  const blocking = issues.some((i) => i.severity === "error");
  return { issues, flags, canSave: !blocking, offerIgnoreItems, requiresConfirmation: true };
}

/** "Abaikan item, simpan total saja": keep the total, drop items and the tax, service and discount that went with them. */
export function withoutItems(result: ScanResult): ScanResult {
  const none = { value: null, confidence: 0, evidence: null };
  return { ...result, items: [], subtotal_amount: none, tax_amount: none, service_amount: none, discount_amount: none };
}
