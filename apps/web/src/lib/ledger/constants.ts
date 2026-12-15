// Plain constants, safe to import from client components (no database imports here).

/** Account types a user can create. `asset` and `debt` arrive in month 2, `external` is a system account. */
export const USER_ACCOUNT_TYPES = ["cash", "bank", "ewallet", "credit"] as const;

/** Parties that can own an account from the UI. Dana Bersama (pool) is seeded. */
export const OWNER_CODES = ["abid", "x"] as const;
