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

export const BORNE_BY_LABELS: Record<string, string> = {
  shared: "Bersama",
  personal_abid: "Abid",
  personal_x: "X",
  split: "Per item",
};

/** Reimbursement status. "none" has no label so lists stay quiet for transactions without a receivable. */
export const REIMBURSEMENT_LABELS: Record<string, string> = {
  pending: "Belum diganti",
  partial: "Diganti sebagian",
  settled: "Sudah diganti",
  void: "Dibatalkan",
};

export const INSTITUTION_KIND_LABELS: Record<string, string> = {
  bank_konvensional: "Bank konvensional",
  bank_syariah: "Bank syariah",
  bank_daerah: "Bank daerah",
  bank_digital: "Bank digital",
  dompet_digital: "Dompet digital",
  paylater: "Paylater",
};

export const INSTITUTION_CATEGORY_LABELS: Record<string, string> = {
  bank: "Bank",
  pembayaran_digital: "Pembayaran digital",
};
