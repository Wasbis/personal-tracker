# Sampel OCR

Dataset untuk menguji model scan (W3-01 dan W3-02). Spesifikasi ada di [docs/06-OCR-SPEC.md](../../docs/06-OCR-SPEC.md) bagian 7 dan 8.

## Isi folder

| Path | Isi | Masuk git? |
|---|---|---|
| `raw-private/` | Gambar asli, belum disamarkan | Tidak, tidak pernah (gitignore) |
| `anon/` | Gambar yang sudah disamarkan, nama file `<id>.jpg` atau `.png` | Tidak, hanya `.gitkeep` (lihat catatan di bawah) |
| `<id>.json` | Ground truth: jawaban benar, ditulis manual | Ya |
| `_template.json` | Salinan awal untuk ground truth baru | Ya |
| `CHECKLIST.md` | Daftar centang anonimisasi, wajib lolos per sampel | Ya |
| `MANIFEST.md` | Tabel progres 50 sampel | Ya |

Catatan: gambar di `anon/` sengaja tidak ikut git, walau sudah disamarkan, karena repo ada di GitHub dan sisa data pribadi gampang terlewat. Untuk uji di server, salin lewat `scp`. Kalau kamu mau gambar anon ikut git, ubah `.gitignore` dan catat di docs/09.

## Penamaan id

| Awalan | Kelompok | Target |
|---|---|---|
| `ew-01` sampai `ew-20` | Screenshot e-wallet (GoPay, Dana, OVO, ShopeePay) | 20 |
| `tf-01` sampai `tf-10` | Bukti transfer m-banking, termasuk penggantian Abid dan X | 10 |
| `sk-01` sampai `sk-15` | Struk fisik cafe atau resto | 15 |
| `hd-01` sampai `hd-05` | Kasus sulit: blur, miring, struk panjang, diskon, pajak, service | 5 |

Target akhir minggu 1 (W1-06): minimal 20 sampel anonim.

## Alur per sampel

1. Simpan gambar asli di `raw-private/<id>.jpg`.
2. Tutup bagian sensitif dengan blok hitam solid (bukan blur), ekspor ulang tanpa metadata EXIF, simpan ke `anon/<id>.jpg`.
3. Salin `_template.json` menjadi `<id>.json`, isi dari gambar yang **sudah disamarkan**.
4. Lewati [CHECKLIST.md](CHECKLIST.md) dua kali (pemeriksaan kedua beberapa jam kemudian).
5. Perbarui baris sampel di [MANIFEST.md](MANIFEST.md).

## Aturan ground truth

- Hanya field `value` (tanpa `confidence` dan `evidence`), mengikuti skema docs/06 bagian 1.
- Uang berupa integer Rupiah, bukan teks. `Rp87.500` ditulis `87500`.
- Tanggal ISO 8601 dengan offset, contoh `2026-11-10T14:32:00+07:00`. Bila jam tidak tertera, isi `T00:00:00+07:00` dan tulis `"jam tidak tertera"` di `warnings`.
- Field yang memang tidak ada di gambar diisi `null`. Jangan menebak.
- `discount_amount` positif.
- Nomor referensi yang sudah diganti nilai palsu ditulis sesuai gambar anon.
