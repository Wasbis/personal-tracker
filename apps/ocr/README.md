# apps/ocr

Layanan baca gambar untuk scan struk dan screenshot (docs/06). Hanya membaca: menerima gambar, mengembalikan JSON sesuai skema. Validasi, deteksi duplikat, dan keputusan lain ada di aplikasi web. Tanpa database, tanpa menyimpan gambar, tanpa mencatat isi gambar atau teks ke log.

Status: kerangka dan parser aturan (W3-03 awal, W3-04). Engine OCR belum diisi:
- `app/engines/paddle.py` dan `tesseract.py` dilengkapi di W3-02 setelah model dipilih.
- `app/parser.py` (dengan `rupiah.py` dan `dates.py`) sudah mengisi merchant, tanggal, total, pajak, service, diskon, subtotal, metode bayar, referensi, pihak lawan, arah, dan item struk sederhana. Ditulis berdasarkan format umum dan diuji dengan teks contoh buatan, **belum diukur pada sampel asli**.

## Menjalankan

```bash
cd apps/ocr
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/python -m pytest            # tes
OCR_ENGINE=paddle .venv/bin/uvicorn app.main:app --port 8001   # setelah engine terpasang
```

## Evaluasi model (W3-02)

Skrip di `eval/` menilai engine terhadap ground truth di `data/ocr-samples/` memakai metrik dan ambang docs/06 bagian 7: akurasi merchant, tanggal, total, F1 item, tingkat JSON invalid, waktu (median dan p95), memori puncak, kalibrasi confidence, dan rincian per kelompok sampel.

```bash
.venv/bin/python -m eval.run_eval oracle --samples ../../data/ocr-samples    # uji diri, harus 100 persen
.venv/bin/python -m eval.run_eval run --engine paddle --samples ../../data/ocr-samples --out results/paddle.json
.venv/bin/python -m eval.run_eval score --predictions results/preds --samples ../../data/ocr-samples
```

- Jalankan di server produksi (i5-7500), bukan di PC pengembangan, dan satu engine per proses supaya angka memori milik engine itu saja.
- Hanya sampel yang punya `<id>.json` dan gambar di `anon/` yang dinilai. Yang belum lengkap dilewati dengan pesan.
- Ground truth memakai nilai datar (lihat `_template.json`). Tulis `"jam tidak tertera"` di `warnings` bila gambar tanpa jam, supaya tanggal dinilai sampai hari.
- Folder `results/` tidak masuk git.

## Endpoint

| Method | Path | Isi |
|---|---|---|
| GET | `/health` | `{"status":"ok","engine_ready":bool}` |
| POST | `/scan` | multipart `image` (JPEG, PNG, WebP, maks 10 MB). Balasan: `ScanResult`. Header `X-Elapsed-Ms` |

Kode galat: 401 token salah, 413 terlalu besar, 415 tipe tidak didukung, 422 gambar tidak terbaca, 503 engine belum diatur, 504 lewat 60 detik.

## Konfigurasi (environment)

| Variabel | Fungsi |
|---|---|
| `OCR_ENGINE` | `paddle` atau `tesseract`. Kosong berarti `/scan` membalas 503 |
| `OCR_INTERNAL_TOKEN` | Bila diisi, `/scan` wajib header `X-Internal-Token` yang sama. Wajib diisi di server |

## Keamanan dan privasi

- Port 8001 hanya untuk jaringan internal compose. Jangan dipublikasikan ke host atau tunnel.
- Gambar diproses di memori, dirotasi sesuai EXIF, lalu metadata (GPS, perangkat) dibuang dan sisi terpanjang diperkecil ke 1600 px.
- Satu gambar pada satu waktu (batas memori), batas waktu 60 detik.
- Dokumentasi otomatis (`/docs`, `/openapi.json`) dimatikan.
