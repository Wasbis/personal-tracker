// Pure reimbursement math (docs/02 R4). No database, no I/O.
// Funder F paid, bearers B bear the cost. Every bearer other than F owes F their share.
import type { PARTY_CODES } from "@/lib/db/schema";
import { allocate } from "@/lib/money";
import { LedgerError } from "./errors";

export type PartyCode = (typeof PARTY_CODES)[number];
export type ItemBorneBy = "shared" | "personal_abid" | "personal_x";
export type BorneBy = ItemBorneBy | "split";

export type CostLine = { lineAmount: number; borneBy: ItemBorneBy };
/** Tax, service charge (positive) or discount (negative). Spread over bearers in proportion to their items (R4). */
export type Adjustment = { amount: number };

export type ReimbursementDraft = { creditor: PartyCode; debtor: PartyCode; amount: number };

const BEARER_PARTY: Record<ItemBorneBy, PartyCode> = { shared: "pool", personal_abid: "abid", personal_x: "x" };
const PARTY_ORDER: PartyCode[] = ["abid", "x", "pool"];

/** Cost each party bears, summing exactly to totalAmount. */
export function allocateCosts(input: {
  totalAmount: number;
  borneBy: BorneBy;
  items?: CostLine[];
  adjustments?: Adjustment[];
}): Partial<Record<PartyCode, number>> {
  const { totalAmount, borneBy } = input;
  if (borneBy !== "split") return { [BEARER_PARTY[borneBy]]: totalAmount };

  const items = input.items ?? [];
  if (items.length === 0) throw new LedgerError("SPLIT_NEEDS_ITEMS");
  const adjustmentTotal = (input.adjustments ?? []).reduce((sum, a) => sum + a.amount, 0);
  if (items.reduce((sum, i) => sum + i.lineAmount, 0) + adjustmentTotal !== totalAmount) {
    throw new LedgerError("ITEMS_MISMATCH");
  }

  const subtotal: Partial<Record<PartyCode, number>> = {};
  for (const item of items) {
    const party = BEARER_PARTY[item.borneBy];
    subtotal[party] = (subtotal[party] ?? 0) + item.lineAmount;
  }
  const parties = PARTY_ORDER.filter((p) => subtotal[p] !== undefined);
  if (parties.some((p) => (subtotal[p] as number) < 0) || parties.every((p) => subtotal[p] === 0)) {
    throw new LedgerError("ITEMS_MISMATCH");
  }

  const extra = adjustmentTotal === 0 ? parties.map(() => 0) : allocate(adjustmentTotal, parties.map((p) => subtotal[p] as number));
  const shares: Partial<Record<PartyCode, number>> = {};
  parties.forEach((p, i) => {
    shares[p] = (subtotal[p] as number) + extra[i];
  });
  return shares;
}

/** One draft per bearer other than the funder, in a fixed party order (R4). */
export function calculateReimbursements(input: {
  totalAmount: number;
  fundedBy: PartyCode;
  borneBy: BorneBy;
  items?: CostLine[];
  adjustments?: Adjustment[];
}): ReimbursementDraft[] {
  const shares = allocateCosts(input);
  return PARTY_ORDER.filter((p) => p !== input.fundedBy && (shares[p] ?? 0) > 0).map((debtor) => ({
    creditor: input.fundedBy,
    debtor,
    amount: shares[debtor] as number,
  }));
}
