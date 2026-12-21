// Plain constants, safe to import from client components (no database imports here).

/** Account types a user can create. `asset` and `debt` arrive in month 2, `external` is a system account. */
export const USER_ACCOUNT_TYPES = ["cash", "bank", "ewallet", "credit"] as const;

/** Parties that can own an account from the UI. Dana Bersama (pool) is seeded. */
export const OWNER_CODES = ["abid", "x"] as const;

/** Institution kinds that fit an account type. Cash has no institution. A credit card is issued by a bank or a paylater. */
export function institutionKindsFor(type: string): readonly string[] {
  switch (type) {
    case "bank":
      return ["bank_konvensional", "bank_syariah", "bank_daerah", "bank_digital"];
    case "ewallet":
      return ["dompet_digital"];
    case "credit":
      return ["bank_konvensional", "bank_syariah", "bank_daerah", "bank_digital", "paylater"];
    default:
      return [];
  }
}

/** Same rule the database uses for `institution.category`. */
export function institutionCategoryOf(kind: string): "bank" | "pembayaran_digital" {
  return kind === "dompet_digital" || kind === "paylater" ? "pembayaran_digital" : "bank";
}
