// User-facing messages for ledger and account rules (Indonesian). Services throw LedgerError, UI shows .message.

export const ERROR_MESSAGES = {
  INVALID_INPUT: "Data tidak valid. Periksa isian kamu.",
  INVALID_AMOUNT: "Nominal harus berupa angka lebih dari Rp 0.",
  INVALID_AMOUNT_FORMAT: "Nominal tidak terbaca. Contoh: 87500, 87.500, atau 87rb.",
  INVALID_DATE: "Tanggal tidak valid atau di masa depan.",
  ACCOUNT_NOT_FOUND: "Akun tidak ditemukan.",
  ACCOUNT_ARCHIVED: "Akun sudah diarsipkan. Aktifkan lagi sebelum dipakai.",
  ACCOUNT_PROTECTED: "Akun ini tidak bisa diarsipkan.",
  SAME_ACCOUNT: "Akun asal dan tujuan harus berbeda.",
  DUPLICATE_NAME: "Pemilik ini sudah punya akun dengan nama yang sama.",
  BALANCE_NOT_ZERO: "Saldo harus Rp 0 sebelum diarsipkan. Pindahkan dulu lewat transfer.",
} as const;

export type LedgerErrorCode = keyof typeof ERROR_MESSAGES;

export class LedgerError extends Error {
  constructor(readonly code: LedgerErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = "LedgerError";
  }
}
