// User-facing messages for place, visit, and review rules (Indonesian). Services throw PlaceError, UI shows .message.

export const PLACE_ERROR_MESSAGES = {
  INVALID_INPUT: "Data tidak valid. Periksa isian kamu.",
  INVALID_COORDINATES: "Koordinat tidak valid. Isi lintang dan bujur sekaligus, atau kosongkan keduanya.",
  INVALID_DATE: "Tanggal atau jam kunjungan tidak valid, atau di masa depan.",
  PLACE_NOT_FOUND: "Tempat tidak ditemukan.",
  VISIT_NOT_FOUND: "Kunjungan tidak ditemukan.",
  TRANSACTION_ALREADY_LINKED: "Transaksi ini sudah tertaut ke kunjungan lain.",
  ORIGIN_NOT_FOUND: "Titik asal tidak ditemukan.",
  ORIGIN_LIMIT: "Titik asal sudah penuh (maksimal 10). Hapus satu dulu.",
  PARAMETER_NOT_FOUND: "Parameter review tidak ditemukan.",
  PARAMETER_DUPLICATE: "Sudah ada parameter dengan nama itu.",
  INVALID_SCORE: "Skor harus bilangan bulat 1 sampai 5.",
  INVALID_IMAGE: "Foto harus berformat JPEG, PNG, atau WebP.",
  IMAGE_TOO_LARGE: "Foto terlalu besar (maksimal 10 MB).",
  TOO_MANY_IMAGES: "Maksimal 6 foto per kunjungan.",
} as const;

export type PlaceErrorCode = keyof typeof PLACE_ERROR_MESSAGES;

export class PlaceError extends Error {
  constructor(readonly code: PlaceErrorCode) {
    super(PLACE_ERROR_MESSAGES[code]);
    this.name = "PlaceError";
  }
}
