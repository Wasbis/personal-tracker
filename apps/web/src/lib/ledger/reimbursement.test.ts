import { describe, expect, it } from "vitest";
import { LedgerError } from "./errors";
import { allocateCosts, calculateReimbursements } from "./reimbursement";

describe("calculateReimbursements: five reference scenarios (docs/02 section 7)", () => {
  it("S1: Abid pays a shared expense, pool owes Abid", () => {
    expect(calculateReimbursements({ totalAmount: 200_000, fundedBy: "abid", borneBy: "shared" })).toEqual([
      { creditor: "abid", debtor: "pool", amount: 200_000 },
    ]);
  });

  it("S2: X pays a shared expense, pool owes X", () => {
    expect(calculateReimbursements({ totalAmount: 150_000, fundedBy: "x", borneBy: "shared" })).toEqual([
      { creditor: "x", debtor: "pool", amount: 150_000 },
    ]);
  });

  it("S3: pool pays a shared expense, nobody owes anything", () => {
    expect(calculateReimbursements({ totalAmount: 300_000, fundedBy: "pool", borneBy: "shared" })).toEqual([]);
  });

  it("S4: pool pays Abid's personal expense, Abid owes pool", () => {
    expect(calculateReimbursements({ totalAmount: 250_000, fundedBy: "pool", borneBy: "personal_abid" })).toEqual([
      { creditor: "pool", debtor: "abid", amount: 250_000 },
    ]);
  });

  it("S5: mixed receipt with 10 percent tax", () => {
    const input = {
      totalAmount: 330_000,
      fundedBy: "abid" as const,
      borneBy: "split" as const,
      items: [
        { lineAmount: 45_000, borneBy: "personal_abid" as const },
        { lineAmount: 15_000, borneBy: "personal_abid" as const },
        { lineAmount: 90_000, borneBy: "shared" as const },
        { lineAmount: 30_000, borneBy: "personal_x" as const },
        { lineAmount: 120_000, borneBy: "shared" as const },
      ],
      adjustments: [{ amount: 30_000 }],
    };
    expect(allocateCosts(input)).toEqual({ abid: 66_000, pool: 231_000, x: 33_000 });
    expect(calculateReimbursements(input)).toEqual([
      { creditor: "abid", debtor: "x", amount: 33_000 },
      { creditor: "abid", debtor: "pool", amount: 231_000 },
    ]);
  });
});

describe("allocation", () => {
  it("puts the rounding remainder on the largest share so shares sum to the total", () => {
    const shares = allocateCosts({
      totalAmount: 100_001,
      borneBy: "split",
      items: [
        { lineAmount: 33_333, borneBy: "personal_abid" },
        { lineAmount: 33_333, borneBy: "personal_x" },
        { lineAmount: 33_333, borneBy: "shared" },
      ],
      adjustments: [{ amount: 2 }],
    });
    expect(Object.values(shares).reduce((a, b) => a + (b ?? 0), 0)).toBe(100_001);
  });

  it("spreads a discount in proportion to items", () => {
    expect(
      allocateCosts({
        totalAmount: 90_000,
        borneBy: "split",
        items: [
          { lineAmount: 60_000, borneBy: "personal_abid" },
          { lineAmount: 40_000, borneBy: "shared" },
        ],
        adjustments: [{ amount: -10_000 }],
      }),
    ).toEqual({ abid: 54_000, pool: 36_000 });
  });

  it("a split with only the funder's own items creates no reimbursement", () => {
    expect(
      calculateReimbursements({
        totalAmount: 50_000,
        fundedBy: "abid",
        borneBy: "split",
        items: [{ lineAmount: 50_000, borneBy: "personal_abid" }],
      }),
    ).toEqual([]);
  });

  it("rejects items that do not add up to the total", () => {
    expect(() =>
      allocateCosts({ totalAmount: 100_000, borneBy: "split", items: [{ lineAmount: 90_000, borneBy: "shared" }] }),
    ).toThrow(LedgerError);
  });

  it("rejects a split without items", () => {
    expect(() => allocateCosts({ totalAmount: 100_000, borneBy: "split" })).toThrow(LedgerError);
  });
});
