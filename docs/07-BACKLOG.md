# 07 Backlog

Status: Draft. Setiap task dirancang sebagai satu prompt ke AI coding tool. Rujukan umum: [AGENTS.md](../AGENTS.md), [01-PRD.md](01-PRD.md), [02-DATA-MODEL.md](02-DATA-MODEL.md), [08-API-SPEC.md](08-API-SPEC.md).

Total estimasi: minggu 1 = 13 jam, minggu 2 = 11 jam, minggu 3 = 14 jam, minggu 4 = 14 jam. Kapasitas 10 sampai 12 jam per minggu, jadi minggu 1, 3, 4 melebihi kapasitas (Q-010). Urutan pemotongan bila mepet: PIN, dashboard dasar, recap, lalu catatan "pakai nyata" diperpendek. Jangan memotong scan dan visit log.

Format: **ID**, judul, modul, estimasi, dependensi, deskripsi, acceptance criteria (AC), rujukan.

## Minggu 1 (9 sampai 15 Nov): Fondasi

### W1-01 Stack, repo, environment, deployment awal
- Modul: SYS. Estimasi: 2 jam. Dependensi: tidak ada.
- Deskripsi: Konfirmasi stack (Q-004). Inisialisasi repo sesuai struktur di docs/03, compose untuk Postgres dan app, skrip dev, lint/format/test dasar, isi bagian perintah di AGENTS.md. Akses dari HP via Cloudflare Tunnel.
- AC: `docker compose up` menjalankan app dan DB; halaman placeholder terbuka dari HP lewat HTTPS; perintah lint dan test berjalan; AGENTS.md TODO perintah terisi.
- Rujukan: docs/03, docs/09.

### W1-02 Skema database dan migrasi (SELESAI, lihat D-021)
- Modul: SYS/ACC/TRX. Estimasi: 4 jam. Dependensi: W1-01.
- Deskripsi: Implementasikan seluruh tabel MVP dari docs/02 (termasuk kolom biaya bersama, ledger_entry, reimbursement, merchant_rule, scan_job, place, visit, review). Seed party (abid, x, pool), akun sistem `external`, akun virtual Dana Bersama, kategori awal, parameter review awal. Constraint CHECK enum, trigger atau validasi invarian ledger (R1).
- AC: migrasi naik dan turun bersih; seed idempotent; percobaan insert ledger tidak seimbang ditolak; indeks di docs/02 bagian 10 ada.
- Rujukan: docs/02.

### W1-03 Auth dasar dan layout PWA (SELESAI, lihat D-022)
- Modul: SYS. Estimasi: 2 jam. Dependensi: W1-01, W1-02.
- Deskripsi: Login single-user (argon2id, cookie sesi, rate limit), skrip pembuatan user, layout dengan BottomNav 5 tab, token design dari docs/04, manifest PWA, ikon, service worker dasar. Verifikasi kontras token.
- AC: tanpa login semua route ter-redirect; app bisa diinstal di Android; tema terang dan gelap bekerja; BottomNav memakai token.
- Rujukan: docs/03 bagian 6, docs/04.

### W1-04 CRUD akun dan saldo, transfer
- Modul: ACC. Estimasi: 2 jam. Dependensi: W1-02, W1-03.
- Deskripsi: Daftar akun dengan saldo (dihitung dari ledger), buat/arsipkan akun, transfer antar akun (double-entry), ringkasan net worth.
- AC: transfer tidak mengubah total saldo dan tidak muncul di pengeluaran; saldo = opening + SUM(ledger); unit test untuk perhitungan saldo.
- Rujukan: docs/02 bagian 5 dan R1, R2; docs/08 Parties/akun.

### W1-05 CRUD transaksi, kategori, kalkulasi piutang
- Modul: TRX/RMB. Estimasi: 3 jam. Dependensi: W1-04.
- Deskripsi: Form transaksi (nominal, akun, kategori, tanggal, dana siapa, buat siapa, item opsional), daftar dan detail, kategori dua level. Fungsi murni `calculateReimbursements` (R4) dengan unit test untuk lima skenario di docs/02 bagian 7.
- AC: kelima skenario menghasilkan angka persis seperti dokumen; SUM(item) harus sama total; pembulatan pajak tepat; transaksi tersimpan membuat ledger dan reimbursement dalam satu DB transaction.
- Rujukan: docs/02 R3 sampai R6, bagian 7; docs/08 Transaksi.

### W1-06 Mulai kumpulkan sampel OCR (berjalan sepanjang minggu)
- Modul: SCN. Estimasi: tidak dihitung dalam jam di atas (sekitar 10 menit per hari). Dependensi: tidak ada.
- Deskripsi: Kumpulkan screenshot/struk ke folder privat, anonimkan sesuai prosedur, targetkan 20 sampel di akhir minggu 1.
- AC: minimal 20 sampel anonim di `data/ocr-samples/anon/`, folder raw masuk gitignore, tidak ada data sensitif (daftar centang).
- Rujukan: docs/06 bagian 7 dan 8.

Target minggu 1: bisa buat akun, catat transaksi manual, saldo dan transfer benar.

## Minggu 2 (16 sampai 22 Nov): Tempat dan budget

### W2-01 CRUD tempat
- Modul: PLC. Estimasi: 2 jam. Dependensi: W1-03.
- Deskripsi: Form dan daftar tempat (kategori, tag, alamat, koordinat, maps_url, jam buka, range harga, status, alasan, sumber), filter dan sort dasar, wishlist (prioritas, estimasi biaya).
- AC: status hanya empat nilai; tag tersimpan; filter status dan kategori berjalan.
- Rujukan: docs/02 place, place_tag, wishlist_plan; docs/08 Tempat.

### W2-02 Visit log
- Modul: PLC/BRG. Estimasi: 3 jam. Dependensi: W2-01, W1-05.
- Deskripsi: Form visit sesuai wireframe docs/05 (tanggal, jam, tujuan, teman, multi foto, menu, catatan), unggah lampiran, opsi buat transaksi (sheet) yang menautkan `visit.transaction_id`.
- AC: satu tempat banyak visit; foto tersimpan dan tampil; membuat transaksi dari visit menautkan keduanya; status tempat otomatis menjadi visited.
- Rujukan: docs/05 wireframe visit log; docs/02 R11.

### W2-03 Review berparameter dan skor berbobot
- Modul: PLC. Estimasi: 2 jam. Dependensi: W2-02.
- Deskripsi: Pengaturan parameter dan bobot, form review (skor 1 sampai 5), weighted_score (R12) dengan weight_snapshot, pro dan kontra, "cocok buat", skor X terpisah dan tampilan perbandingan.
- AC: skor total sesuai rumus; ubah bobot tidak mengubah review lama; perbandingan Abid vs X tampil di detail tempat.
- Rujukan: docs/02 R12.

### W2-04 Titik asal dan hitung jarak
- Modul: PLC. Estimasi: 2 jam. Dependensi: W2-01.
- Deskripsi: CRUD origin_point, Haversine dan estimasi waktu (Q-012), jarak dari tiap titik di daftar dan detail, filter dan sort terdekat, tampilan peta Leaflet dengan pin per status.
- AC: jarak teruji dengan dua koordinat yang diketahui (toleransi 1 persen); filter terdekat benar; pin berwarna sesuai token status.
- Rujukan: docs/03 bagian 11.

### W2-05 Budget bulanan dan progres
- Modul: BUD. Estimasi: 2 jam. Dependensi: W1-05.
- Deskripsi: Budget per kategori dan total per bulan, progres, sisa, sisa per hari, perhitungan porsi Abid (R13) dengan pengaturan persentase bersama.
- AC: pengeluaran bersama dihitung sesuai pengaturan; transfer tidak masuk; sisa per hari = sisa / hari tersisa (min 1).
- Rujukan: docs/02 R13.

Target minggu 2: satu kunjungan lengkap dengan review, jarak dari tiap titik, sisa budget terlihat.

## Minggu 3 (23 sampai 29 Nov): Scan dengan AI lokal

### W3-01 Finalisasi dataset dan ground truth
- Modul: SCN. Estimasi: 2 jam. Dependensi: W1-06.
- Deskripsi: Lengkapi 50 sampel sesuai komposisi, tulis ground truth JSON, periksa dua kali.
- AC: 50 sampel anonim, ground truth sesuai skema, daftar centang anonimisasi lolos.
- Rujukan: docs/06 bagian 7, 8.

### W3-02 Uji 2 sampai 3 model dan keputusan
- Modul: SCN. Estimasi: 3 jam. Dependensi: W3-01.
- Deskripsi: Skrip evaluasi di `apps/ocr/eval`, jalankan kandidat, isi tabel hasil, putuskan model dan lokasi inferensi (Q-005, Q-007). Catat di docs/09.
- AC: tabel hasil di docs/06 terisi; keputusan tercatat dengan angka; bila semua < 80 persen, rencana fallback dicatat.
- Rujukan: docs/06 bagian 7 dan 9.

### W3-03 Service OCR dan skema JSON
- Modul: SCN. Estimasi: 2 jam. Dependensi: W3-02.
- Deskripsi: FastAPI `/extract`, `/health`, Pydantic sesuai skema, retry sekali bila JSON invalid, timeout, integrasi dari Next.js (`POST /scans`, `GET /scans/:id`), compose.
- AC: gambar uji menghasilkan JSON valid; kegagalan menghasilkan status failed; token internal diperiksa.
- Rujukan: docs/06 bagian 1, docs/08 Scan, docs/03 bagian 4.

### W3-04 Validasi deterministik dan normalisasi merchant
- Modul: SCN. Estimasi: 2 jam. Dependensi: W3-03.
- Deskripsi: Modul V1 sampai V8, parser Rupiah, normalizeMerchant, unit test.
- AC: tabel kasus uji parser Rupiah lolos ("Rp 87.500", "87,500", "87rb"); contoh "QRIS KOPI TUJUH - Sudirman" menjadi `kopi tujuh`; error dan warn sesuai tabel.
- Rujukan: docs/06 bagian 2, 3.

### W3-05 Layar konfirmasi dengan dua pertanyaan dan split item
- Modul: SCN/RMB. Estimasi: 4 jam. Dependensi: W3-04, W1-05.
- Deskripsi: Layar sesuai wireframe docs/05 dan pola docs/04: QuickPick dana siapa dan buat siapa, highlight confidence rendah, split item, ringkasan piutang, koreksi, simpan lewat `POST /scans/:id/confirm`, mode gagal scan menuju form manual.
- AC: upload, koreksi, simpan menghasilkan transaksi benar; skenario S5 lewat scan menghasilkan piutang sama dengan docs/02; field confidence < 0,75 ter-highlight; tidak ada simpan otomatis.
- Rujukan: docs/04 pola konfirmasi, docs/05, docs/02 R4.

### W3-06 Deteksi duplikat
- Modul: SCN. Estimasi: 1 jam. Dependensi: W3-04.
- Deskripsi: sha256 dan phash saat upload, kriteria definite/likely/possible, banner di konfirmasi.
- AC: unggah gambar yang sama dua kali menghasilkan definite; nominal sama + merchant mirip + selisih < 1 hari menghasilkan likely; transfer penggantian beda hari tidak ditandai.
- Rujukan: docs/06 bagian 4.

Target minggu 3: upload, konfirmasi, koreksi, simpan tanpa duplikat. Model final diputuskan.

## Minggu 4 (30 Nov sampai 6 Des): Integrasi dan rilis pribadi

### W4-01 Aturan merchant ke kategori (belajar dari koreksi)
- Modul: SCN. Estimasi: 2 jam. Dependensi: W3-05.
- Deskripsi: Upsert merchant_rule saat konfirmasi, default kategori/funded_by/borne_by di scan berikutnya, halaman Pengaturan > Aturan merchant (lihat, edit, hapus).
- AC: koreksi sekali mengubah default scan berikutnya untuk merchant yang sama; aturan dapat diedit di Pengaturan.
- Rujukan: docs/06 bagian 5.

### W4-02 Tautan kunjungan dengan transaksi dan biaya per kunjungan
- Modul: BRG. Estimasi: 3 jam. Dependensi: W2-02, W3-05.
- Deskripsi: Tautkan hasil scan ke tempat/kunjungan, statistik per tempat (rata-rata biaya, paling boros, paling worth it = skor dibanding harga), budget nongkrong vs wishlist (sederhana).
- AC: detail tempat menampilkan biaya per kunjungan dan rata-rata; daftar "paling boros" dan "paling worth it" benar pada data uji.
- Rujukan: docs/02 R11, docs/05 detail tempat.

### W4-03 Layar Perlu diganti dan pelunasan
- Modul: RMB. Estimasi: 3 jam. Dependensi: W1-05, W1-04.
- Deskripsi: Daftar piutang per pihak, net, pelunasan satuan dan massal (R7 sampai R9) membuat transaksi transfer, pencocokan bukti transfer (subset sum atas piutang pending) memakai service OCR.
- AC: contoh pelunasan massal di docs/02 menghasilkan satu transfer Rp 50.000 dan dua piutang settled; partial bekerja; undo mengembalikan status; bukti transfer menyarankan kombinasi benar pada dua sampel uji.
- Rujukan: docs/02 R7 sampai R9, docs/05 flow.

### W4-04 Dashboard dasar dan recap bulanan
- Modul: SYS/BRG. Estimasi: 2 jam. Dependensi: W2-05, W4-02.
- Deskripsi: Dashboard sesuai wireframe, recap bulanan (jumlah tempat, total, favorit, termahal). Kandidat pertama dipotong.
- AC: angka sama dengan hitungan manual pada data uji.
- Rujukan: docs/05 dashboard, docs/08 reports.

### W4-05 Backup, export, PIN
- Modul: SYS. Estimasi: 2 jam. Dependensi: W1-02.
- Deskripsi: Skrip backup harian dan restore, export JSON/CSV dari app, PIN client-side (dipotong bila perlu).
- AC: restore ke DB kosong menghasilkan saldo yang sama; export JSON memuat seluruh tabel MVP; PIN mengunci setelah app ditutup.
- Rujukan: docs/10.

### W4-06 Bug fixing, uji di HP, deploy final
- Modul: SYS. Estimasi: 2 jam. Dependensi: semua.
- Deskripsi: Uji alur kunci di HP, perbaiki bug kritis, deploy, jalankan uji restore.
- AC: alur scan, kunjungan, perlu diganti berjalan di HP; tidak ada selisih saldo pada pemeriksaan ledger.

### W4-07 Pakai nyata 3 sampai 4 hari
- Modul: SYS. Estimasi: pemakaian harian, bukan jam pengembangan. Dependensi: W4-06.
- Deskripsi: Pakai app untuk kehidupan nyata, catat temuan di backlog bulan 2, hitung metrik PRD (persentase transaksi lewat scan/input cepat).
- AC: minimal 4 hari berturut-turut tercatat; temuan masuk daftar di bawah.

## Backlog bulan 2 (diurutkan prioritas)

| Prioritas | Item | Alasan |
|---|---|---|
| 1 | Temuan dari pemakaian nyata minggu 4 | Paling tahu apa yang menyakitkan |
| 2 | Import file mutasi (CSV/PDF) | Jalur input tanpa auto-sync, menutup lubang transaksi |
| 3 | Utang/piutang umum, tagihan, kalender, langganan | Kebutuhan harian |
| 4 | Transaksi berulang dan template lanjutan | Mengurangi input |
| 5 | Parse notifikasi Android (native, setelah app Android ada) dan email | Menambah jalur otomatis |
| 6 | Mode berdua dengan login X, berbagi wishlist/review/goal | Q-006 |
| 7 | Goals tabungan dan alokasi otomatis | |
| 8 | Akun aset (emas, reksa dana, saham), net worth dari waktu ke waktu | Modul aset harus dibangun sendiri |
| 9 | Push notification dan alert budget 50/80/100 persen, reminder harian | Perlu native/Web Push |
| 10 | Laporan dan dashboard lanjutan, saving rate, laporan per pihak | |
| 11 | Notifikasi "dekat sini ada wishlist", routing nyata (OSRM) | Perlu geolokasi dan routing |
| 12 | Local-first penuh, PIN/biometrik (bila belum), app native Android | Q-013 |
| 13 | Mode amplop, rollover budget | |
| 14 | Throwback, rekomendasi acak lengkap, insight tempat | |

## Modul Kesehatan (pasca MVP, tahap 1)

Dikerjakan setelah rilis pribadi (W4-06 dan W4-07 selesai). Spesifikasi: [12-HEALTH-MODULE.md](12-HEALTH-MODULE.md). Total estimasi sekitar 23 jam (kurang lebih dua minggu pada kapasitas 10 sampai 12 jam). Semua migrasi baru butuh persetujuan pemilik sebelum diterapkan.

| ID | Judul | Estimasi | Dependensi | AC singkat |
|---|---|---|---|---|
| H-01 | Skema kesehatan dan migrasi, health_goal, seed preset | 3 jam | W4-06 | migrasi naik dan turun bersih; tabel mengikuti konvensi docs/02; Q-018 diputuskan |
| H-02 | Library gerakan dan template gym | 3 jam | H-01 | titik awal template bisa dipilih dan diedit; sesi bebas tanpa template |
| H-03 | Log sesi gym, set, rest timer, prefill, PR | 4 jam | H-02 | satu set kurang dari 3 tap; prefill dari sesi terakhir; unit test PR dan 1RM |
| H-04 | Quick log aktivitas non-gym | 1,5 jam | H-01 | selesai kurang dari 10 detik; dihitung hari aktif (H3) |
| H-05 | Log makan bebas, tag, perasaan | 3 jam | H-01 | teks bebas, tag dengan saran, perasaan opsional, tanpa kalori |
| H-06 | Log tidur manual | 1,5 jam | H-01 | jam tidur dan bangun, kualitas opsional, wake_at boleh kosong |
| H-07 | Log kopi dan tautan ke kunjungan | 2 jam | H-01, W2-02 | preset satu tap; tautan ke visit dan transaksi nullable |
| H-08 | Berat badan, tujuan, tren | 2,5 jam | H-01 | tren 7 hari benar pada data uji; rekomendasi tujuan tampil dan bisa diubah |
| H-09 | Timeline harian, view data harian, slot Hari ini, ringkasan mingguan | 3 jam | H-03 sampai H-08, W4-04 | angka sama dengan hitungan manual; keputusan navigasi dicatat |

Tahap 2 (belum dijadwalkan, menunggu data): analisis pola, tombol Tidur dan Bangun dengan pengingat, target kalori dan protein, progressive overload otomatis. Tahap 3: foto progress privat, makro lengkap, database makanan dari pemakaian, weekly review.

## Catatan pembaruan (D-019, OCR CPU)

Minggu 3: W3-02 menguji PP-OCR + parser dan Tesseract + parser (bukan VLM). W3-03 memakai PaddleOCR di service FastAPI. W3-04 diperluas menjadi pekerjaan utama: parser aturan untuk merchant, tanggal, total, referensi, dan item pada format GoPay, Dana, OVO, ShopeePay, m-banking, dan struk fisik. Estimasi W3-03 dan W3-04 naik sekitar 1 sampai 2 jam total (diterima, Q-010). Tambahan backlog bulan 2: decode QRIS dan share-target PWA.
