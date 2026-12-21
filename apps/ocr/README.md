# apps/ocr

Layanan baca gambar untuk scan struk dan screenshot (docs/06). Hanya membaca: menerima gambar, mengembalikan JSON sesuai skema. Validasi, deteksi duplikat, dan keputusan lain ada di aplikasi web. Tanpa database, tanpa menyimpan gambar, tanpa mencatat isi gambar atau teks ke log.

Status: kerangka, parser aturan, dan dua engine (W3-02 sampai W3-04, D-038). Engine terpilih ditentukan setelah uji pada sampel asli:
- `rapidocr` (utama) dan `tesseract` (pembanding) sudah berfungsi. `paddle` hanya cangkang, dicadangkan.
- `app/parser.py` (dengan `rupiah.py` dan `dates.py`) sudah mengisi merchant, tanggal, total, pajak, service, diskon, subtotal, metode bayar, referensi, pihak lawan, arah, dan item struk sederhana. Ditulis berdasarkan format umum dan diuji dengan teks contoh buatan, **belum diukur pada sampel asli**.

## Engine

| Engine | Pasang | Perkiraan beban (sampel buatan, 2 inti laptop i7) |
|---|---|---|
| `rapidocr` | `pip install -e ".[rapidocr]"` | median 1,6 detik, memori puncak sekitar 530 MB |
| `tesseract` | `pip install -e ".[tesseract]"` dan program `tesseract` dengan data bahasa `ind` (Fedora: `dnf install tesseract tesseract-langpack-ind`) | median 0,2 detik, memori puncak sekitar 105 MB |

Angka di atas dari data buatan yang bersih dan di mesin yang jauh lebih cepat dari server. Waktu di i5-7500 dan akurasi pada struk asli harus diukur ulang.

Data buatan untuk menguji alur utuh tanpa sampel asli: `python -m eval.synthetic /tmp/sintetis` lalu `python -m eval.run_eval run --engine rapidocr --samples /tmp/sintetis`. Jangan taruh hasilnya di `data/ocr-samples`. Meniru server: awali dengan `taskset -c 0,1`.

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
| POST | `/scan` | multipart `image` (JPEG, PNG, WebP, maks 10 MB). Balasan: `ScanResult`. Header `X-Elapsed-Ms` dan `X-Image-Phash` (dHash 64 bit, 16 digit hex, untuk deteksi gambar serupa di web) |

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
