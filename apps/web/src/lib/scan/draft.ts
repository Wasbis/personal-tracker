// Turns a scan result into the starting values of the confirmation form. Pure. Nothing here saves anything (V8).
import { formatMoneyInput } from "@/lib/money";
import type { ScanResult } from "./schema";

export type DraftLine = { name: string; amount: string; borneBy: string };
export type ScanDraft = {
  type: "expense" | "income";
  amount: string;
  merchantName: string;
  /** "YYYY-MM-DD" in Asia/Jakarta, or "" when the scan had no usable date. */
  date: string;
  /** False when only a date was printed, which widens the duplicate window. */
  hasTime: boolean;
  lines: DraftLine[];
  tax: string;
  discount: string;
  /** Printed payment method, used only to suggest an account. */
  paymentMethod: string;
  note: string;
};

const num = (n: number | null) => (n === null ? "" : formatMoneyInput(String(n)));

/** The scan carries the offset it was printed with (+07:00 by default), so read the wall clock straight from the text. */
export function splitOccurredAt(value: string | null): { date: string; hasTime: boolean } {
  const m = value?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!m) return { date: "", hasTime: false };
  return { date: m[1], hasTime: !(m[2] === "00" && m[3] === "00") };
}

export function buildDraft(r: ScanResult): ScanDraft {
  const { date, hasTime } = splitOccurredAt(r.occurred_at.value);
  // Money in (top up, incoming transfer) is income. Everything else is an expense, which is what most scans are.
  const income = r.doc_type === "ewallet_topup" ? false : r.direction.value === "in" && r.doc_type === "bank_transfer";
  const merchant = r.merchant_name.value ?? r.counterparty_name.value ?? "";

  const lines: DraftLine[] = r.items
    .filter((i) => i.name.value && i.line_amount.value !== null)
    .map((i) => ({ name: (i.name.value as string).slice(0, 80), amount: num(i.line_amount.value), borneBy: "shared" }));

  const tax = (r.tax_amount.value ?? 0) + (r.service_amount.value ?? 0);
  return {
    type: income ? "income" : "expense",
    amount: num(r.total_amount.value),
    merchantName: merchant.slice(0, 80),
    date,
    hasTime,
    lines,
    tax: tax > 0 ? num(tax) : "",
    discount: r.discount_amount.value ? num(r.discount_amount.value) : "",
    paymentMethod: r.payment_method.value ?? "",
    note: r.doc_type === "ewallet_topup" ? "Top up" : "",
  };
}

/** Picks the account whose name appears in the printed payment method ("Dibayar dengan GoPay" -> GoPay). Null when unsure. */
export function suggestAccount<T extends { id: string; label: string }>(paymentMethod: string, accounts: T[]): T | null {
  const printed = paymentMethod.toLowerCase().trim();
  if (!printed) return null;
  const hits = accounts.filter((a) => {
    const name = a.label.toLowerCase();
    return printed.includes(name) || name.includes(printed);
  });
  return hits.length === 1 ? hits[0] : null;
}
