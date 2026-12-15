// Display labels for the finance screens (Indonesian). Centralized per AGENTS.md.
import type { ACCOUNT_TYPES, PARTY_CODES } from "@/lib/db/schema";

export const ACCOUNT_TYPE_LABELS: Record<(typeof ACCOUNT_TYPES)[number], string> = {
  cash: "Tunai",
  bank: "Bank",
  ewallet: "E-wallet",
  credit: "Kartu kredit",
  asset: "Aset",
  debt: "Utang",
  external: "Eksternal",
};

export const PARTY_LABELS: Record<(typeof PARTY_CODES)[number], string> = {
  abid: "Abid",
  x: "X",
  pool: "Dana Bersama",
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
  settlement: "Pelunasan",
  opening: "Saldo awal",
  adjustment: "Penyesuaian",
};
