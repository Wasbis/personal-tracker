// User-facing messages for ledger and account rules (Indonesian). Services throw LedgerError, UI shows .message.

export const ERROR_MESSAGES = {
  INVALID_INPUT: "Data tidak valid. Periksa isian kamu.",
  INVALID_AMOUNT: "Nominal harus lebih dari Rp 0 dan paling besar Rp 1.000.000.000.000.",
  INVALID_AMOUNT_FORMAT: "Nominal tidak terbaca. Contoh: 87500, 87.500, atau 87rb.",
  INVALID_DATE: "Tanggal tidak valid atau di masa depan.",
  ACCOUNT_NOT_FOUND: "Akun tidak ditemukan.",
  ACCOUNT_ARCHIVED: "Akun sudah diarsipkan. Aktifkan lagi sebelum dipakai.",
  ACCOUNT_PROTECTED: "Akun ini tidak bisa diarsipkan.",
  SAME_ACCOUNT: "Akun asal dan tujuan harus berbeda.",
  DUPLICATE_NAME: "Pemilik ini sudah punya akun dengan nama yang sama.",
  ITEMS_MISMATCH: "Jumlah item (termasuk pajak dan diskon) harus sama dengan total.",
  SPLIT_NEEDS_ITEMS: "Pembagian per item butuh minimal satu item.",
  CATEGORY_NOT_FOUND: "Kategori tidak ditemukan atau tidak cocok dengan jenis transaksi.",
  TRANSACTION_NOT_FOUND: "Transaksi tidak ditemukan.",
  NOT_SUPPORTED: "Jenis transaksi ini tidak bisa diubah di sini.",
  SETTLEMENT_LOCKED: "Transaksi ini sudah punya pelunasan. Batalkan pelunasannya dulu.",
  RESERVED_ITEM_NAME: "Nama item \"Pajak dan service\" dan \"Diskon\" dipakai sistem. Isi lewat kolom pajak atau diskon.",
  INSTITUTION_NOT_FOUND: "Bank atau dompet digital tidak ditemukan.",
  INSTITUTION_MISMATCH: "Bank atau dompet itu tidak cocok dengan jenis akun yang dipilih.",
  REQUEST_NOT_FOUND: "Permintaan tidak ditemukan atau sudah diproses.",
  REQUEST_DUPLICATE: "Nama itu sudah ada di daftar. Cari dengan kolom pencarian.",
  NOT_ALLOWED: "Hanya pemilik aplikasi yang bisa melakukan ini.",
  TEMPLATE_LIMIT: "Template sudah penuh (maksimal 12). Hapus satu dulu.",
  TEMPLATE_NOT_FOUND: "Template tidak ditemukan.",
  INVALID_MONTH: "Bulan tidak valid. Gunakan format 2026-12.",
  INVALID_PERCENT: "Persentase harus bilangan bulat 0 sampai 100.",
  BUDGET_NOT_FOUND: "Budget tidak ditemukan.",
  BALANCE_NOT_ZERO: "Saldo harus Rp 0 sebelum diarsipkan. Pindahkan dulu lewat transfer.",
} as const;

export type LedgerErrorCode = keyof typeof ERROR_MESSAGES;

export class LedgerError extends Error {
  constructor(readonly code: LedgerErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = "LedgerError";
  }
}
