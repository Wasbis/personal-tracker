// Wire format of the OCR service (apps/ocr/app/schema.py, docs/06 section 1), validated again on arrival.
// The service is internal but its output still crosses a boundary, so it is parsed, not trusted.
import { z } from "zod";
import { parseRupiah } from "@/lib/money";

export const DOC_TYPES = ["ewallet_payment", "ewallet_topup", "bank_transfer", "receipt", "other"] as const;
export type DocType = (typeof DOC_TYPES)[number];

const confidence = z.number().min(0).max(1);
const evidence = z.string().nullable().default(null);

/** Rule V5: money may arrive as an integer or as printed text ("Rp 87.500", "87,500", "87rb"). Text is parsed, a stray decimal is dropped. */
export function coerceAmount(raw: unknown): number | null | typeof INVALID {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return INVALID;
    return Number.isInteger(raw) ? raw : Math.round(raw);
  }
  if (typeof raw === "string") return parseRupiah(raw) ?? INVALID;
  return INVALID;
}
const INVALID = Symbol("invalid amount");

const amountValue = z.unknown().transform((raw, ctx) => {
  const v = coerceAmount(raw);
  if (v === INVALID) {
    ctx.addIssue({ code: "custom", message: "Nominal tidak terbaca" });
    return z.NEVER;
  }
  return v;
});

const textField = z.object({ value: z.string().nullable(), confidence, evidence });
const amountField = z.object({ value: amountValue, confidence, evidence });
const quantityField = z.object({ value: z.number().positive().nullable(), confidence, evidence });
const dateField = z.object({ value: z.string().nullable(), confidence, evidence });
const directionField = z.object({ value: z.enum(["out", "in"]).nullable(), confidence, evidence });

export const scanItemSchema = z.object({
  name: textField,
  quantity: quantityField,
  unit_price: amountField,
  line_amount: amountField,
});

export const scanResultSchema = z.object({
  schema_version: z.literal("1.0"),
  doc_type: z.enum(DOC_TYPES),
  currency: z.literal("IDR"),
  merchant_name: textField,
  occurred_at: dateField,
  total_amount: amountField,
  subtotal_amount: amountField,
  tax_amount: amountField,
  service_amount: amountField,
  discount_amount: amountField,
  payment_method: textField,
  reference_no: textField,
  counterparty_name: textField,
  direction: directionField,
  items: z.array(scanItemSchema).max(200),
  warnings: z.array(z.string()),
});

export type ScanResult = z.infer<typeof scanResultSchema>;
export type ScanItem = z.infer<typeof scanItemSchema>;
