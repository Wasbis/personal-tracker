# 06 OCR Spec

Status: Draft. Rujukan: [02-DATA-MODEL.md](02-DATA-MODEL.md), [03-ARCHITECTURE.md](03-ARCHITECTURE.md), [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md).

Alur: upload gambar, OCR/VLM membaca, validasi deterministik, layar konfirmasi, simpan. Model hanya membaca. Semua keputusan lain (validasi, duplikat, default) adalah kode biasa.

## 1. Skema JSON output (ketat)

Service OCR mengembalikan JSON yang divalidasi Pydantic. Setiap field berbentuk objek `{value, confidence, evidence}`. `confidence` float 0 sampai 1. `evidence` adalah potongan teks sumber dari gambar (string, boleh null). Field yang tidak ditemukan: `value = null`, `confidence = 0`.

```json
{
  "schema_version": "1.0",
  "doc_type": "ewallet_payment",
  "currency": "IDR",
  "merchant_name":   {"value": "KOPI TUJUH", "confidence": 0.93, "evidence": "KOPI TUJUH - Sudirman"},
  "occurred_at":     {"value": "2026-11-10T14:32:00+07:00", "confidence": 0.88, "evidence": "10 Nov 2026 14:32"},
  "total_amount":    {"value": 87500, "confidence": 0.97, "evidence": "Rp87.500"},
  "subtotal_amount": {"value": null, "confidence": 0, "evidence": null},
  "tax_amount":      {"value": null, "confidence": 0, "evidence": null},
  "service_amount":  {"value": null, "confidence": 0, "evidence": null},
  "discount_amount": {"value": null, "confidence": 0, "evidence": null},
  "payment_method":  {"value": "GoPay", "confidence": 0.9, "evidence": "Dibayar dengan GoPay"},
  "reference_no":    {"value": "A1B2C3D4E5", "confidence": 0.8, "evidence": "No. Referensi A1B2C3D4E5"},
  "counterparty_name": {"value": null, "confidence": 0, "evidence": null},
  "direction":       {"value": "out", "confidence": 0.9, "evidence": null},
  "items": [
    {
      "name":       {"value": "Es kopi susu", "confidence": 0.9, "evidence": "Es kopi susu"},
      "quantity":   {"value": 2, "confidence": 0.9, "evidence": "2x"},
      "unit_price": {"value": 35000, "confidence": 0.85, "evidence": "35.000"},
      "line_amount":{"value": 70000, "confidence": 0.85, "evidence": "70.000"}
    }
  ],
  "warnings": []
}
```

| Field | Tipe | Nullable | Catatan |
|---|---|---|---|
| schema_version | string | tidak | "1.0" |
| doc_type | enum | tidak | `ewallet_payment`, `ewallet_topup`, `bank_transfer`, `receipt`, `other` |
| currency | string | tidak | Selalu "IDR" di MVP |
| merchant_name | string | ya | Untuk transfer, boleh null |
| occurred_at | string ISO 8601 dengan offset | ya | Zona default +07:00 bila tidak tertera |
| total_amount | integer (Rupiah) | ya | Bukan float, bukan string |
| subtotal_amount, tax_amount, service_amount, discount_amount | integer | ya | discount positif |
| payment_method | string | ya | Teks bebas, dipetakan ke akun oleh kode |
| reference_no | string | ya | Nomor referensi/ID transaksi |
| counterparty_name | string | ya | Untuk transfer (penerima/pengirim) |
| direction | enum | ya | `out`, `in` |
| items | array | tidak (boleh kosong) | Tiap field item sama bentuknya |
| warnings | array string | tidak | Peringatan dari model/parser |

Service menolak (HTTP 422 internal, `scan_job.status = failed`) bila output bukan JSON valid setelah 1 kali retry dengan prompt perbaikan.

## 2. Aturan validasi deterministik

Dijalankan di Next.js (modul `lib/scan/validate`) setelah service OCR. Hasil: daftar `issue` dengan severity `error` atau `warn`, dan field yang ditandai untuk highlight.

| Kode | Aturan | Severity |
|---|---|---|
| V1 | `total_amount` integer > 0 dan <= 100.000.000 (batas wajar, bisa diubah) | error |
| V2 | Bila ada item: SUM(line_amount) + tax + service - discount sama dengan total, toleransi Rp 0 (pembulatan struk: toleransi sampai Rp 100 dengan warn) | warn atau error |
| V3 | Tiap item: quantity x unit_price sama dengan line_amount (toleransi Rp 1) | warn |
| V4 | Tanggal valid, tidak lebih dari 1 hari di masa depan, tidak lebih dari 2 tahun ke belakang | warn |
| V5 | Format Rupiah: parse "Rp 87.500", "87,500", "87.500,00" dan "87rb" ke integer; titik sebagai pemisah ribuan (konvensi Indonesia). Angka dengan dua digit desimal setelah koma dibuang | koreksi otomatis |
| V6 | `doc_type = bank_transfer` memerlukan counterparty atau reference_no | warn |
| V7 | Field dengan confidence < 0,75 ditandai highlight di UI. Field wajib (merchant, tanggal, total) dengan confidence < 0,5 ditandai wajib dicek | info |
| V8 | Konfirmasi wajib: user harus melihat dan menyimpan, tidak ada auto-save | aturan |

Bila V2 gagal dan item tidak masuk akal, UI menawarkan "Abaikan item, simpan total saja".

## 3. Normalisasi merchant

Fungsi `normalizeMerchant(raw)`:
1. Unicode NFKC, lowercase, trim.
2. Buang prefiks pembayaran: `qris`, `payment to`, `pembayaran ke`, `bayar ke`, `merchant`.
3. Buang bentuk badan usaha: `pt`, `cv`, `tbk`, `ud`, `resto`, `restoran` hanya di awal bila diikuti nama lain.
4. Buang tanda baca, ganti spasi ganda dengan satu.
5. Buang akhiran cabang setelah pemisah (` - `, `@`, `cabang`, `branch`, nama jalan umum): simpan sebagai `branch_hint` terpisah.
6. Hasil disimpan di `merchant.normalized_name`. Pencarian merchant: exact match normalized_name, lalu fuzzy (token set ratio >= 0,88) dengan konfirmasi user bila ragu.
Contoh: "QRIS KOPI TUJUH - Sudirman" menjadi `kopi tujuh` dengan branch_hint "sudirman".

## 4. Deteksi duplikat

Dijalankan sebelum layar konfirmasi dan diulang saat simpan.

Level `definite` (blokir kecuali "tetap simpan"), salah satu:
- `image_sha256` sama dengan scan_job lain yang berstatus saved.
- `reference_no` sama (tidak null, panjang >= 6) dan total sama.

Level `likely` (peringatan), semua terpenuhi:
- `total_amount` sama persis.
- Selisih waktu: `occurred_at` dalam rentang 1 hari (24 jam) dari transaksi yang ada (rentang 3 hari bila salah satu hanya punya tanggal tanpa jam).
- Kemiripan merchant: token set ratio >= 0,80 pada nama ter-normalisasi (atau merchant_id sama).

Level `possible` (info kecil): `image_phash` Hamming distance <= 6 dengan scan lain.

Pengecualian: transfer penggantian berulang dengan nominal sama pada hari berbeda bukan duplikat (rentang waktu menyaring). UI menampilkan transaksi yang dicurigai berdampingan dengan tombol "Ini duplikat, buang" dan "Bukan, tetap simpan".

## 5. Pembelajaran aturan dari koreksi

Tabel `merchant_rule` (merchant_id unik): `category_id`, `default_funded_by_party_id`, `default_borne_by`, `confirm_count`, `override_count`, `last_used_at`.

- Saat konfirmasi scan, kode membandingkan nilai akhir user dengan default yang disarankan.
- Bila tidak ada aturan: buat aturan dari nilai akhir (`confirm_count = 1`).
- Bila sama dengan saran: `confirm_count += 1`.
- Bila berbeda: perbarui aturan ke nilai baru, `override_count += 1`, `confirm_count = 1` (koreksi terakhir menang; satu koreksi cukup, sesuai prinsip satu tap).
- Mode `split` tidak dipelajari sebagai default kecuali dipakai 2 kali berturut-turut untuk merchant yang sama.
- Generalisasi opsional (setelah MVP): bila merchant baru tanpa aturan, cari merchant paling mirip (trigram similarity >= 0,6) dan sarankan kategorinya dengan label "mirip dengan X".
- Tidak ada fine-tuning model.

## 6. Prompt template awal untuk VLM

Catatan yang berlaku (D-019): bagian ini hanya dipakai bila VLM dipakai kelak. MVP memakai PP-OCR + parser aturan, lihat bagian 10.

Dikirim sebagai pesan sistem dan pengguna ke VLM (bahasa Inggris agar model stabil). Dievaluasi dan disetel di minggu 3.

```
SYSTEM:
You extract structured data from Indonesian payment screenshots and receipts.
Return ONLY a single JSON object that matches the schema. No prose, no markdown.
Rules:
- Amounts are integers in Indonesian Rupiah. "Rp 87.500" means 87500. A dot is a thousands separator.
- Dates: output ISO 8601 with +07:00 offset unless another offset is shown.
- If a field is not visible, set value to null and confidence to 0. Never guess.
- confidence is a number from 0 to 1 for how sure you are the value is read correctly.
- evidence is the exact text you read for that value.
- Keep merchant_name as printed, do not translate.
- doc_type is one of: ewallet_payment, ewallet_topup, bank_transfer, receipt, other.
- Do not read or output account numbers, card numbers, phone numbers, or balances.

USER:
Extract the data from this image using this JSON schema:
<schema_json>
```

Catatan: instruksi untuk tidak membaca nomor rekening, kartu, telepon, dan saldo mengurangi data sensitif di raw_output. Untuk model OCR dokumen khusus (bukan VLM chat), prompt diganti perintah bawaan model dan parsing ke skema dilakukan kode.

## 7. Rencana uji model

**Kandidat** (daftar di bawah adalah rencana awal. Daftar yang berlaku untuk MVP ada di bagian 10, D-019):
1. Model OCR dokumen sekitar 1B: PaddleOCR-VL, GLM-OCR, MinerU2.5.
2. VLM umum 7B: Qwen2.5-VL 7B atau MiniCPM-V (4-bit, muat di GPU 12 GB).
3. OCR teks saja: PP-OCR (tiny, small, medium) ditambah parser aturan (regex Indonesia) untuk merchant/total/tanggal.
Pilih 2 sampai 3 untuk diuji penuh; kandidat awal usulan: PaddleOCR-VL, Qwen2.5-VL 7B, PP-OCR + parser.

**Dataset (sekitar 50 sampel, dikumpulkan sejak minggu 1):**

| Kelompok | Jumlah | Isi |
|---|---|---|
| Screenshot e-wallet | 20 | GoPay, Dana, OVO, ShopeePay; pembayaran merchant, transfer, top up |
| Bukti transfer m-banking | 10 | Termasuk transfer penggantian antara Abid dan X |
| Struk fisik | 15 | Cafe atau resto |
| Kasus sulit | 5 | Blur, miring, struk panjang, diskon/pajak/service charge |

Ground truth: file `data/ocr-samples/<id>.json` mengikuti skema bagian 1 (hanya `value`), dibuat manual dan diperiksa dua kali.

**Metrik:**
- Akurasi per field: merchant (match setelah normalisasi, atau similarity >= 0,9), tanggal (exact sampai menit; atau sampai hari bila jam tidak tertera), total (exact integer), item (F1 pada pasangan nama dan line_amount, nama dengan similarity >= 0,85).
- Waktu inferensi (median dan p95) pada CPU dan GPU. Pengukuran wajib di server produksi (i5-7500), bukan di PC pengembangan (D-024).
- Memori (VRAM/RAM puncak).
- Tingkat output JSON invalid.
- Kalibrasi confidence: apakah confidence < 0,75 menangkap sebagian besar kesalahan.

**Ambang keputusan:**
- Model lolos bila akurasi total >= 90 persen, merchant dan tanggal >= 80 persen, item >= 70 persen, JSON invalid < 5 persen.
- Bila **semua** model di bawah sekitar 80 persen per field: perbanyak koreksi manual (UI koreksi cepat jadi prioritas) dan sediakan fallback cloud opsional (default mati, per scan harus disetujui user, dan gambar harus lolos pengecekan masking di bagian 8).
- Pilih model dengan akurasi total tertinggi; tie-break pada waktu inferensi dan memori.

**Tabel hasil (diisi di minggu 3):**

| Model | Merchant | Tanggal | Total | Item (F1) | JSON invalid | Median s (CPU) | Median s (GPU) | VRAM/RAM | Catatan |
|---|---|---|---|---|---|---|---|---|---|
| PaddleOCR-VL | | | | | | | | | |
| Qwen2.5-VL 7B (4-bit) | | | | | | | | | |
| PP-OCR + parser | | | | | | | | | |
| (kandidat tambahan) | | | | | | | | | |

Keputusan: `___` (tanggal `___`). Dicatat di [09-DECISIONS.md](09-DECISIONS.md) (Q-007).

## 8. Prosedur anonimisasi sampel

Wajib disamarkan sebelum sampel masuk ke folder dataset atau dibagikan ke mana pun:
nomor rekening (diganti nomor dummy berjumlah digit sama), saldo, nomor telepon. Nomor kartu dan nama lengkap tidak wajib (keputusan Abid, 21 Des 2026). Juga: alamat email, QR code pembayaran, dan nomor referensi yang dapat ditelusuri (nomor referensi diganti nilai palsu berformat sama bila dipakai untuk uji duplikat).

Prosedur:
1. Simpan gambar asli hanya di perangkat pribadi, di folder terenkripsi, di luar repo.
2. Salin ke `data/ocr-samples/raw-private/` (gitignore, tidak pernah di-commit atau diunggah).
3. Samarkan dengan blok solid (bukan blur, karena blur bisa dipulihkan) memakai editor gambar; ekspor ulang tanpa metadata EXIF (hapus GPS).
4. Ground truth ditulis berdasarkan gambar yang sudah disamarkan, sehingga uji tidak membutuhkan data asli.
5. Periksa ulang dengan daftar centang: rekening dummy, saldo, telepon, QR, EXIF.
6. Hanya versi anonim di `data/ocr-samples/anon/` yang boleh dipakai untuk uji model, termasuk uji cloud fallback. Gambar asli tidak pernah dikirim ke layanan cloud.

Kebijakan lebih luas di [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md).

## 9. Kriteria keputusan lokasi inferensi

Sudah diputuskan untuk MVP: server Fedora CPU-only (D-019, D-020). Tabel berikut dipertahankan sebagai rujukan bila VLM atau GPU dipakai kelak. Kriteria awal:

| Kriteria | Ambang |
|---|---|
| Waktu per scan yang bisa diterima | Median <= 15 detik, p95 <= 40 detik |
| Model terpilih berukuran 1B atau OCR teks | CPU cukup, boleh di home server atau PC tanpa GPU |
| Model terpilih 7B | Wajib GPU 12 GB, berarti PC Fedora (atau mesin GPU lain) |
| Ketersediaan | Bila PC sering mati, pisahkan: app + DB di mesin 24 jam, OCR di PC GPU, scan antre sampai PC hidup |
| Privasi | Inferensi tidak boleh di VPS pihak ketiga kecuali VPS milik sendiri dengan disk terenkripsi |

Keputusan default bila data tidak menentukan: jalankan semuanya di PC Fedora (Q-005).

## 10. Pembaruan: mode CPU saja (D-019)

Server tidak punya GPU, jadi kandidat uji minggu 3 menjadi: (1) **PaddleOCR PP-OCR + parser aturan** (utama), (2) **Tesseract + parser aturan** (pembanding). VLM 7B dan PaddleOCR-VL tidak diuji di MVP. OCR hanya menghasilkan teks dan posisi; parser aturan (bahasa Indonesia) mengisi merchant, tanggal, total, referensi, dan item. Item struk fisik adalah field tersulit, jadi layar konfirmasi dan opsi "simpan total saja" wajib. Ambang waktu di bagian 9 dipakai apa adanya (median 15 detik, p95 40 detik di CPU). Skema JSON dan validasi tidak berubah. Bagian prompt VLM (bagian 6) hanya berlaku bila VLM dipakai kelak. Estimasi implementasi parser direvisi di D-024: W3-04 menjadi 6 jam, dengan urutan e-wallet dan m-banking lebih dulu, struk fisik cukup total dan tanggal bila mepet.
