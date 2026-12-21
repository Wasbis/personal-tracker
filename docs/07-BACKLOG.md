# 07 Backlog

Status: Draft. Setiap task dirancang sebagai satu prompt ke AI coding tool. Rujukan umum: [AGENTS.md](../AGENTS.md), [01-PRD.md](01-PRD.md), [02-DATA-MODEL.md](02-DATA-MODEL.md), [08-API-SPEC.md](08-API-SPEC.md).

Total estimasi awal: minggu 1 = 13 jam, minggu 2 = 11 jam, minggu 3 = 14 jam, minggu 4 = 14 jam (jadwal dan estimasi yang berlaku sekarang ada di bagian "Milestone dan jadwal revisi", D-024). Kapasitas 10 sampai 12 jam per minggu, jadi minggu 1, 3, 4 melebihi kapasitas (Q-010). Urutan pemotongan bila mepet: PIN, dashboard dasar, recap, lalu catatan "pakai nyata" diperpendek. Jangan memotong scan dan visit log.

Format: **ID**, judul, modul, estimasi, dependensi, deskripsi, acceptance criteria (AC), rujukan.

## Jadwal ulang per 15 Des 2026 (D-030)

Target D-024 terlewat (hanya W1-04 selesai pada 15 Des). Rilis dipecah: **rilis v0 tanpa scan** setelah M0 dan M1 (sekitar 4 Jan 2027), lalu M2 dan M3. W4-03 (pelunasan piutang) dan W4-05 (backup dan export) dipindah ke v0 karena tidak bergantung pada scan. Pemakaian nyata (M4) mulai dari v0. Perkiraan dengan kapasitas 11 jam per minggu: M0 sekitar 22 Des, M1 sekitar 4 Jan, M2 sekitar 18 Jan, M3 sekitar 22 sampai 25 Jan. Bila kapasitas nyata lebih rendah, semua tanggal ikut mundur.

## Milestone dan jadwal revisi (D-024)

Status per 20 Nov 2026. Tanggal minggu di bagian bawah (9 sampai 15 Nov dan seterusnya) adalah rencana awal. Yang berlaku adalah milestone berikut. Asumsi: kapasitas 11 jam per minggu dan sekitar 4 jam sampai 22 Nov. Estimasi sisa MVP naik dari sekitar 46 jam menjadi sekitar 53 jam karena task baru dan revisi estimasi OCR.

| # | Milestone | Isi | Jam | Kumulatif | Target |
|---|---|---|---|---|---|
| M0 | Fondasi jalan | W1-04, W1-05, W1-07, W1-08, W1-09 | 9 | 9 | sekitar 26 Nov |
| M1 | Tempat dan budget | W2-01 sampai W2-05 | 11 | 20 | sekitar 2 Des |
| M2 | Scan AI lokal | W3-01 sampai W3-06 | 19 | 39 | sekitar 14 Des |
| M3 | Integrasi dan rilis pribadi | W4-01 sampai W4-06 | 14 | 53 | sekitar 24 Des (sekitar 21 Des bila item "Boleh ditunda" dipotong, hemat sekitar 4,5 jam) |
| M4 | Pakai nyata | W4-07, minimal 4 hari berturut-turut | harian | | sekitar 25 sampai 28 Des |
| M5 | Login Google | G-01 | 2 sampai 3 | | setelah M4 |
| M6 | Kesehatan tahap 1 | H-01 sampai H-09 (docs/12) | 23 | | setelah M4 |
| M7 | Backlog bulan 2 | Temuan pemakaian nyata, W4-03b, W4-08, import mutasi, utang dan tagihan | menyesuaikan | | |
| M8 | Kesehatan tahap 2 | Analisis pola, tombol Tidur dan Bangun | menyesuaikan | | setelah data cukup |
| M9 | Keuangan lanjutan | F-01 sampai F-13 (bagian "Keuangan lanjutan", D-028), tiga sub-fase M9a, M9b, M9c | sekitar 47 | | mulai setelah M4, boleh berjalan sebelum atau bergantian dengan M6 |

Catatan jadwal: W1-06 (kumpulkan sampel OCR) berjalan paralel mulai sekarang. M2 butuh 50 sampel anonim, dan belum ada sampel sama sekali pada 20 Nov.

### Prioritas per task

| Prioritas | Task |
|---|---|
| Wajib | W1-04, W1-05, W1-06, W1-07, W1-08, W1-09, W2-01, W2-02, W2-03, W2-05, W3-01 sampai W3-06, W4-01, W4-03, W4-05 (backup dan export), W4-06, W4-07 |
| Sebaiknya | W2-04 (jarak dan daftar terdekat), W4-02 (biaya per kunjungan), W4-04 (dashboard dan recap) |
| Boleh ditunda | Peta Leaflet di W2-04 (hemat sekitar 1 jam), statistik "paling worth it" di W4-02 (sekitar 0,5 jam), PIN di W4-05 (sekitar 1 jam), W4-03b, W4-08 |

Urutan pemotongan bila mepet: semua item "Boleh ditunda", lalu W4-04, lalu catatan "pakai nyata" diperpendek. Jangan memotong scan, visit log, dan backup.

## Minggu 1 (9 sampai 15 Nov): Fondasi

### W1-01 Stack, repo, environment (SEBAGIAN: stack, repo, compose DB sudah jalan; sisanya dipindah ke W1-07)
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

### W1-04 CRUD akun dan saldo, transfer (SELESAI, lihat D-027)
- Modul: ACC. Estimasi: 2 jam. Dependensi: W1-02, W1-03.
- Deskripsi: Daftar akun dengan saldo (dihitung dari ledger), buat/arsipkan akun, transfer antar akun (double-entry), ringkasan net worth.
- AC: transfer tidak mengubah total saldo dan tidak muncul di pengeluaran; saldo = opening + SUM(ledger); unit test untuk perhitungan saldo.
- Rujukan: docs/02 bagian 5 dan R1, R2; docs/08 Parties/akun.

### W1-05 CRUD transaksi, kategori, kalkulasi piutang (SELESAI: buat, daftar, detail, ubah (R6, D-032), hapus)
- Modul: TRX/RMB. Estimasi: 3 jam. Dependensi: W1-04.
- Deskripsi: Form transaksi (nominal, akun, kategori, tanggal, dana siapa, buat siapa, item opsional), daftar dan detail, kategori dua level. Fungsi murni `calculateReimbursements` (R4) dengan unit test untuk lima skenario di docs/02 bagian 7.
- AC: kelima skenario menghasilkan angka persis seperti dokumen; SUM(item) harus sama total; pembulatan pajak tepat; transaksi tersimpan membuat ledger dan reimbursement dalam satu DB transaction.
- Rujukan: docs/02 R3 sampai R6, bagian 7; docs/08 Transaksi.

### W1-06 Mulai kumpulkan sampel OCR (berjalan sepanjang minggu)
- Modul: SCN. Estimasi: tidak dihitung dalam jam di atas (sekitar 10 menit per hari). Dependensi: tidak ada.
- Deskripsi: Kumpulkan screenshot/struk ke folder privat, anonimkan sesuai prosedur, targetkan 20 sampel di akhir minggu 1.
- AC: minimal 20 sampel anonim di `data/ocr-samples/anon/`, folder raw masuk gitignore, tidak ada data sensitif (daftar centang).
- Rujukan: docs/06 bagian 7 dan 8.

### W1-07 Deploy awal ke server, tunnel, PWA di HP (baru, D-024; dijalankan paling akhir sebelum rilis v0, D-033)
- Modul: SYS. Estimasi: 2 jam. Dependensi: W1-03.
- Deskripsi: Jalankan `docker compose` di server Fedora (i5-7500), pasang Cloudflare Tunnel (Q-008), buat user produksi, pasang PWA di HP, dan verifikasi build container web (menutup sisa W1-01). Pisahkan database pengembangan (PC Windows) dari database produksi (server): data nyata hanya dimasukkan ke produksi.
- AC: halaman login terbuka dari HP lewat HTTPS; app terpasang di Android; `docker compose up` di server menjalankan app dan DB; `GET /api/health` hijau; pemakaian memori sesuai batas di docs/03 bagian 13.
- Rujukan: docs/03 bagian 7 dan 13, D-020.

### W1-08 Quick add transaksi (SELESAI, lihat D-031; belum dicoba di HP)
- Modul: TRX. Estimasi: 1,5 jam. Dependensi: W1-05.
- Deskripsi: Jalur input cepat sesuai prinsip satu tap: keypad nominal (parser Rupiah "87rb"), akun terakhir dipakai, kategori satu tap dari merchant atau kategori yang sering dipakai, dan template (US-TRX-3) untuk transaksi rutin yang menyiapkan form terisi. Jalur ini juga menjadi layar manual saat scan gagal.
- AC: transaksi umum tersimpan dalam maksimal 3 tap setelah nominal; template menyiapkan form terisi dan tersimpan dengan satu tap; memakai fungsi yang sama dengan W1-05 sehingga ledger dan piutang tetap benar.
- Rujukan: docs/01 US-TRX-3 dan prinsip 1, docs/05.

### W1-09 Backup dini (baru, D-024; dijalankan paling akhir bersama W1-07, D-033)
- Modul: SYS. Estimasi: 0,5 jam. Dependensi: W1-07.
- Deskripsi: `pg_dump` harian lewat cron atau systemd timer ke disk kedua di server, retensi 7 hari. Enkripsi, rsync `uploads/`, dan uji restore penuh tetap di W4-05.
- AC: file dump harian muncul dan berhasil di-restore ke database kosong secara manual satu kali.
- Rujukan: docs/10 bagian 3.

Target minggu 1: bisa login, buat akun, catat transaksi manual dan cepat, saldo dan transfer benar, aplikasi terdeploy dan terpasang di HP.

## Minggu 2 (16 sampai 22 Nov): Tempat dan budget

### W2-01 CRUD tempat (SELESAI, lihat D-034)
- Modul: PLC. Estimasi: 2 jam. Dependensi: W1-03.
- Deskripsi: Form dan daftar tempat (kategori, tag, alamat, koordinat, maps_url, jam buka, range harga, status, alasan, sumber), filter dan sort dasar, wishlist (prioritas, estimasi biaya).
- AC: status hanya empat nilai; tag tersimpan; filter status dan kategori berjalan.
- Rujukan: docs/02 place, place_tag, wishlist_plan; docs/08 Tempat.

### W2-02 Visit log (SELESAI, lihat D-034; belum dicoba di HP)
- Modul: PLC/BRG. Estimasi: 3 jam. Dependensi: W2-01, W1-05.
- Deskripsi: Form visit sesuai wireframe docs/05 (tanggal, jam, tujuan, teman, multi foto, menu, catatan), unggah lampiran, opsi buat transaksi (sheet) yang menautkan `visit.transaction_id`.
- AC: satu tempat banyak visit; foto tersimpan dan tampil; membuat transaksi dari visit menautkan keduanya; status tempat otomatis menjadi visited.
- Rujukan: docs/05 wireframe visit log; docs/02 R11.

### W2-03 Review berparameter dan skor berbobot (SELESAI, lihat D-034)
- Modul: PLC. Estimasi: 2 jam. Dependensi: W2-02.
- Deskripsi: Pengaturan parameter dan bobot, form review (skor 1 sampai 5), weighted_score (R12) dengan weight_snapshot, pro dan kontra, "cocok buat", skor X terpisah dan tampilan perbandingan.
- AC: skor total sesuai rumus; ubah bobot tidak mengubah review lama; perbandingan Abid vs X tampil di detail tempat.
- Rujukan: docs/02 R12.

### W2-04 Titik asal dan hitung jarak (SEBAGIAN: jarak, filter, dan urutan selesai; peta Leaflet ditunda, lihat D-034)
- Modul: PLC. Estimasi: 2 jam. Dependensi: W2-01.
- Deskripsi: CRUD origin_point, Haversine dan estimasi waktu (Q-012), jarak dari tiap titik di daftar dan detail, filter dan sort terdekat, tampilan peta Leaflet dengan pin per status.
- AC: jarak teruji dengan dua koordinat yang diketahui (toleransi 1 persen); filter terdekat benar; pin berwarna sesuai token status.
- Rujukan: docs/03 bagian 11.

### W2-05 Budget bulanan dan progres (SELESAI, lihat D-034)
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
- Deskripsi: Skrip evaluasi di `apps/ocr/eval`, jalankan kandidat **di server produksi (i5-7500), bukan di PC pengembangan**, karena ambang waktu bergantung pada CPU server. Isi tabel hasil, putuskan model dan lokasi inferensi (Q-005, Q-007). Catat di docs/09.
- AC: tabel hasil di docs/06 terisi; keputusan tercatat dengan angka; bila semua < 80 persen, rencana fallback dicatat.
- Rujukan: docs/06 bagian 7 dan 9.

### W3-03 Service OCR dan skema JSON
- Modul: SCN. Estimasi: 3 jam (revisi D-024, awalnya 2 jam). Dependensi: W3-02.
- Deskripsi: FastAPI `/extract`, `/health`, Pydantic sesuai skema, retry sekali bila JSON invalid, timeout, integrasi dari Next.js (`POST /scans`, `GET /scans/:id`), compose.
- AC: gambar uji menghasilkan JSON valid; kegagalan menghasilkan status failed; token internal diperiksa.
- Rujukan: docs/06 bagian 1, docs/08 Scan, docs/03 bagian 4.

### W3-04 Validasi deterministik, normalisasi merchant, dan parser aturan
- Modul: SCN. Estimasi: 6 jam (revisi D-024, awalnya 2 jam, lalu 3 sampai 4 jam di D-019). Parser aturan untuk format GoPay, Dana, OVO, ShopeePay, m-banking, dan struk fisik adalah pekerjaan terbesar di M2. Bila mepet, kerjakan e-wallet dan m-banking lebih dulu, struk fisik cukup total dan tanggal. Dependensi: W3-03.
- Deskripsi: Modul V1 sampai V8, parser Rupiah, normalizeMerchant, unit test.
- AC: tabel kasus uji parser Rupiah lolos ("Rp 87.500", "87,500", "87rb"); contoh "QRIS KOPI TUJUH - Sudirman" menjadi `kopi tujuh`; error dan warn sesuai tabel.
- Rujukan: docs/06 bagian 2, 3.

### W3-05 Layar konfirmasi dengan dua pertanyaan dan split item (SELESAI di sisi web dengan kode dan test; belum dicoba di browser, di HP, dan dengan sampel asli)
- Modul: SCN/RMB. Estimasi: 4 jam. Dependensi: W3-04, W1-05.
- Deskripsi: Layar sesuai wireframe docs/05 dan pola docs/04: QuickPick dana siapa dan buat siapa, highlight confidence rendah, split item, ringkasan piutang, koreksi, simpan lewat `POST /scans/:id/confirm`, mode gagal scan menuju form manual.
- AC: upload, koreksi, simpan menghasilkan transaksi benar; skenario S5 lewat scan menghasilkan piutang sama dengan docs/02; field confidence < 0,75 ter-highlight; tidak ada simpan otomatis.
- Rujukan: docs/04 pola konfirmasi, docs/05, docs/02 R4.

### W3-06 Deteksi duplikat (SELESAI: sha256, referensi, waktu dan merchant, phash)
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
- Deskripsi: Daftar piutang per pihak, net, pelunasan satuan dan massal (R7 sampai R9) membuat transaksi transfer, dan undo. Pencocokan bukti transfer dipisah ke W4-03b.
- AC: contoh pelunasan massal di docs/02 menghasilkan satu transfer Rp 50.000 dan dua piutang settled; partial bekerja; undo mengembalikan status.
- Rujukan: docs/02 R7 sampai R9, docs/05 flow.

### W4-03b Pencocokan bukti transfer (BOLEH DITUNDA, baru, D-024)
- Modul: RMB. Estimasi: 2 jam. Dependensi: W4-03, W3-03.
- Deskripsi: US-RMB-4. Ekstrak nominal dari bukti transfer lewat service OCR dan sarankan kombinasi piutang pending (subset sum). Dipisah dari W4-03 agar pelunasan inti tidak tertunda. Bila tidak sempat, masuk bulan 2.
- AC: bukti transfer menyarankan kombinasi benar pada dua sampel uji; pengguna menyetujui sebelum status berubah.
- Rujukan: docs/02 R8, docs/06, docs/08.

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

### W4-08 Share-target PWA (BOLEH DITUNDA, baru, D-024)
- Modul: SCN. Estimasi: 1,5 jam. Dependensi: W3-05.
- Deskripsi: Manifest `share_target` supaya screenshot dari galeri Android bisa dibagikan langsung ke layar Scan. Ini yang membuat scan benar-benar satu tap. Kandidat pertama di bulan 2 bila tidak sempat di M3. Perlu diuji di Android dengan PWA terpasang.
- AC: membagikan gambar dari galeri membuka Scan dengan gambar terisi; fallback tombol unggah tetap ada.
- Rujukan: docs/01 prinsip 1, docs/06.

## Login Google (pasca MVP, M5)

### G-01 Login Google dengan allowlist email (baru, D-026)
- Modul: SYS. Estimasi: 2 sampai 3 jam. Dependensi: M4.
- Deskripsi: OAuth Google dengan library kecil (misalnya Arctic), tanpa Auth.js karena bentrok dengan sistem sesi yang ada. Hanya email dalam allowlist (email pemilik) yang boleh masuk, email lain ditolak tanpa membuat user. Password tetap menjadi cadangan. Migrasi membuat `user.password_hash` opsional bila belum dan menyimpan tautan akun Google; butuh persetujuan pemilik. Setup OAuth client di Google Cloud dilakukan pemilik. Catat dependency di docs/09. Tidak ada halaman registrasi publik.
- AC: hanya email di allowlist yang bisa masuk; login password tetap bekerja; sesi memakai tabel `session` yang ada; redirect URI memakai domain tunnel HTTPS.
- Rujukan: docs/03 bagian 6, D-022, D-026.

## Fase teman dan rekening bersama (pasca v0, D-035)

Hanya rencana. Belum ada kode. Urutan kerja: tulis PRD dan keputusan terperinci, minta persetujuan Abid, baru pecah menjadi task bernomor. Menjabarkan butir 6 backlog bulan 2 (Q-006).

Cakupan menurut Abid:
- **Pertemanan**: tambah teman lewat scan QR, ID pengguna, nomor telepon, atau email. Rekening bersama hanya bisa diajukan ke teman yang sudah menerima pertemanan.
- **Rekening bersama**: Abid mengundang teman (misal Gita), teman menerima, lalu rekening muncul di kedua pihak dan tercatat real-time.
- **Bukti wajib**: setiap transaksi masuk atau keluar di rekening bersama harus melampirkan bukti. Sistem membaca bukti (jalur scan M2 dan M3) untuk catatan riwayat.
- **Kompres gambar**: setelah dibaca, gambar dikonversi ke WebP (atau format lain yang lebih kecil dan tetap terbaca). Perlu uji ukuran dan keterbacaan sebelum memilih format dan kualitas.
- **Kontribusi contoh bukti**: pengguna dapat mengirim contoh struk atau screenshot per jenis akun (bank konvensional, bank digital, dompet digital) untuk memperkaya uji scan, sudah dianonimkan sendiri dan melewati tinjauan pemilik.
- **Login Google (G-01)** masuk fase ini karena baru berguna saat ada banyak pengguna.

Pertanyaan terbuka yang harus dijawab sebelum desain:
1. Bagaimana rekening bersama dibukukan: satu akun dengan dua pemilik, atau dua akun yang saling tercermin? Bagaimana hubungannya dengan Dana Bersama dan `party` yang ada?
2. Siapa boleh melihat apa: apakah teman melihat semua transaksi rekening bersama saja, atau juga bukti dan catatan pribadi?
3. Bila dua orang mengedit bersamaan, atau salah satu menolak sebuah transaksi, siapa yang menang? Perlu alur persetujuan?
4. Real-time lewat apa (polling, Server-Sent Events, WebSocket)? Server rumah dengan Cloudflare Tunnel punya batas.
5. Keamanan dan hukum: data keuangan beberapa orang di server rumah. Enkripsi, backup, hak hapus data, dan persetujuan eksplisit dari pengguna lain.
6. Pencocokan teman lewat nomor telepon atau email membuka risiko menemukan orang yang tidak ingin ditemukan. Perlu pengaturan siapa boleh menambah.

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
| 15 | Pencocokan bukti transfer (W4-03b) dan share-target PWA (W4-08), bila belum selesai di M3 | Menutup jalur input cepat |
| 16 | Login Google dengan allowlist (G-01) | Kenyamanan login di HP |
| 17 | Modul Kesehatan (docs/12), tahap 1 lalu tahap 2 | D-023 |
| 18 | Keuangan lanjutan (F-01 sampai F-13, M9) | D-028. Menjabarkan butir 2, 3, 4, 8, 10, dan 13 di atas menjadi task bernomor |

## Keuangan lanjutan (pasca MVP, M9, D-028)

Dikerjakan setelah rilis pribadi (W4-06 dan W4-07 selesai), dan idealnya setelah temuan pemakaian nyata masuk backlog supaya urutan bisa disesuaikan. Total estimasi sekitar 47 jam, kurang lebih empat minggu pada kapasitas 11 jam per minggu. Semua migrasi baru butuh persetujuan pemilik sebelum diterapkan. Semua fitur mengikuti prinsip yang sama dengan MVP: uang integer, double-entry (R1), tidak ada data ke pihak ketiga, dan hasil otomatis selalu lewat konfirmasi.

Task di bagian ini menggantikan butir backlog bulan 2 nomor 2, 3, 4, 8, 10, dan 13 (lihat catatan di tabel backlog bulan 2).

### M9a: Input dan kewajiban (sekitar 21,5 jam)

| ID | Judul | Estimasi | Dependensi | AC singkat |
|---|---|---|---|---|
| F-01 | Import mutasi bank (CSV, lalu PDF) dengan pratinjau | 5 jam | W3-06 | pemetaan kolom per bank tersimpan; baris yang sudah ada ditandai duplikat memakai logika docs/06 bagian 4; tidak ada simpan tanpa konfirmasi; impor ulang file yang sama tidak menggandakan data |
| F-02 | Rekonsiliasi akun | 3 jam | W1-04 | pengguna memasukkan saldo bank asli, selisih terhitung, dan app menawarkan penyesuaian sebagai transaksi bertanda `adjustment` yang tidak masuk laporan pengeluaran; riwayat rekonsiliasi tersimpan |
| F-03 | Tagihan, langganan, cicilan, dan kalender jatuh tempo | 5 jam | W1-05 | jadwal dengan tanggal jatuh tempo dan status (belum, lunas, lewat); membayar tagihan membuat transaksi tertaut; tampil di kalender dan di dashboard; cicilan melacak sisa tenor |
| F-04 | Kartu kredit: tanggal cetak, jatuh tempo, pembayaran minimal | 3 jam | F-03 | tagihan kartu terhitung dari transaksi periode cetak; pembayaran kartu adalah transfer (bukan pengeluaran); pengingat jatuh tempo tampil |
| F-05 | Pinjaman dan utang umum dengan jadwal | 3 jam | F-03 | pokok dan bunga dicatat terpisah; angsuran membuat transfer dan beban bunga; sisa pokok benar pada data uji |
| F-06 | Transaksi berulang dan template lanjutan | 2,5 jam | W1-08 | aturan berulang (harian, mingguan, bulanan) menyiapkan draft yang harus dikonfirmasi, bukan simpan otomatis; lewatkan atau tunda satu kemunculan tanpa mengubah aturan |

### M9b: Perencanaan dan aset (sekitar 12 jam)

| ID | Judul | Estimasi | Dependensi | AC singkat |
|---|---|---|---|---|
| F-07 | Goals tabungan dan dana darurat | 3 jam | W1-04 | target nominal dan tanggal; progres dari akun atau alokasi; dana darurat menampilkan cukup untuk berapa bulan pengeluaran rata-rata; alokasi manual dulu, otomatis menyusul |
| F-08 | Akun aset (emas, reksa dana, saham) dan net worth dari waktu ke waktu | 6 jam | W1-04 | nilai aset diisi manual atau dari harga yang dimasukkan pengguna, tanpa layanan pihak ketiga; snapshot net worth bulanan; grafik tren; akun aset tidak mencampuri pengeluaran |
| F-09 | Forecast arus kas | 3 jam | F-03, F-06 | proyeksi saldo 30 dan 90 hari dari tagihan, transaksi berulang, dan rata-rata historis; asumsi ditampilkan; hanya perkiraan dan diberi label demikian |

### M9c: Analisis dan pelengkap (sekitar 13,5 jam)

| ID | Judul | Estimasi | Dependensi | AC singkat |
|---|---|---|---|---|
| F-10 | Laporan lanjutan, tren, dan deteksi anomali | 4 jam | W4-04 | saving rate, laporan per pihak, per kategori, dan per tempat; kategori yang melonjak dibanding rata-rata tiga bulan ditandai dengan jumlah sampel; bahasa netral |
| F-11 | Pencarian, filter, dan tag transaksi | 2,5 jam | W1-05 | cari menurut teks, rentang tanggal, nominal, akun, kategori, tag, dan pihak; hasil bisa diekspor CSV |
| F-12 | Multi-currency (BOLEH DITUNDA) | 4 jam | W1-05 | mata uang per akun dan transaksi, kurs yang disimpan per transaksi, laporan dalam Rupiah; menutup Q-011 dan butuh persetujuan migrasi karena mengubah konvensi uang |
| F-13 | Split lebih dari dua pihak (BOLEH DITUNDA) | 3 jam | W1-05, W4-03 | beberapa penanggung per item; piutang antar banyak pihak dan net tetap benar pada data uji |

Prioritas bila waktu mepet: F-01, F-03, F-04, dan F-08 memberi nilai terbesar. F-12 dan F-13 hanya dikerjakan bila ada kebutuhan nyata.

## Modul Kesehatan (pasca MVP, tahap 1)

Dikerjakan setelah rilis pribadi (W4-06 dan W4-07 selesai). Spesifikasi: [12-HEALTH-MODULE.md](12-HEALTH-MODULE.md). Total estimasi sekitar 23 jam (kurang lebih dua minggu pada kapasitas 10 sampai 12 jam). Semua migrasi baru butuh persetujuan pemilik sebelum diterapkan.

| ID | Judul | Estimasi | Dependensi | AC singkat |
|---|---|---|---|---|
| H-01 | Skema kesehatan dan migrasi, health_goal, seed preset | 3 jam | W4-06 | migrasi naik dan turun bersih; tabel mengikuti konvensi docs/02; UUID PK buatan client dipakai sebagai kunci idempotency (Q-018, D-024) |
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

Minggu 3: W3-02 menguji PP-OCR + parser dan Tesseract + parser (bukan VLM). W3-03 memakai PaddleOCR di service FastAPI. W3-04 diperluas menjadi pekerjaan utama: parser aturan untuk merchant, tanggal, total, referensi, dan item pada format GoPay, Dana, OVO, ShopeePay, m-banking, dan struk fisik. Estimasi W3-03 dan W3-04 naik sekitar 1 sampai 2 jam total (diterima, Q-010). Direvisi lagi di D-024: W3-03 menjadi 3 jam dan W3-04 menjadi 6 jam. Tambahan backlog bulan 2: decode QRIS dan share-target PWA.
