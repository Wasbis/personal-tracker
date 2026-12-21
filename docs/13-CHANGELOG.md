# 13 Changelog

Satu-satunya catatan semua perubahan di project ini. Baris terbaru ditaruh di paling atas tabel. Setiap task selesai, tambahkan baris sebelum commit. Keputusan arsitektur tetap ditulis di [09-DECISIONS.md](09-DECISIONS.md), changelog hanya menautkannya.

Kolom Tipe: Ditambah, Diubah, Diperbaiki, Dihapus, Docs, Catatan. Kolom Rujukan: id task (docs/07), id keputusan (docs/09), dan hash commit bila sudah ada. Tanpa tanda pisah panjang (em dash atau en dash).

| Tanggal | Tipe | Perubahan | Rujukan |
|---|---|---|---|
| 2026-12-21 | Ditambah | Budget bulanan `/keuangan/budget`: budget total dan per kategori (induk menghitung anak), progres dengan angka dan teks status, sisa dan sisa per hari, porsi Abid (pribadi penuh, bersama sesuai persentase yang bisa diubah), navigasi bulan, salin dari bulan lalu. Transfer, pemasukan, dan transaksi terhapus tidak dihitung. Audit log untuk perubahan budget | W2-05, D-032 |
| 2026-12-21 | Ditambah | Titik asal `/tempat/asal` (maksimal 10, tombol lokasi saat ini), jarak Haversine dan perkiraan waktu di daftar dan detail tempat, filter jarak maksimal, urutan terdekat. Peta Leaflet ditunda | W2-04, D-032 |
| 2026-12-21 | Ditambah | Review berbobot: parameter dan bobot di Pengaturan, form review per penilai (Abid atau X) dengan skor total langsung, bobot disalin ke tiap skor (`weight_snapshot`), tombol hitung ulang review lama, perbandingan skor Abid dan X di detail tempat | W2-03, D-032 |
| 2026-12-21 | Ditambah | Catat kunjungan `/tempat/kunjungan/baru`: tanggal, jam, tujuan, teman, banyak foto (dikecilkan di browser), menu, catatan, dan opsi membuat pengeluaran dalam satu DB transaction yang sama. Tempat wishlist otomatis menjadi visited. Foto disimpan di `UPLOADS_DIR` dan disajikan lewat `/api/attachments/[id]` yang memeriksa sesi | W2-02, D-032 |
| 2026-12-21 | Ditambah | Tempat: tambah, ubah, hapus, daftar dengan filter status, kategori, tag, cari nama, urutan, dan rencana wishlist (prioritas, perkiraan biaya, tanggal). Koordinat diambil dari tautan Google Maps bila ada. Halaman detail dengan skor, biaya rata-rata, kunjungan, dan foto | W2-01, D-032 |
| 2026-12-21 | Diubah | `MoneyInput` kini membaca `defaultValue`. `next.config.ts`: batas body server action 12 MB. Link Budget di Keuangan, link Parameter review dan Titik asal di Pengaturan. Tambah pesan error budget di `ERROR_MESSAGES` | W2-01, D-032 |
| 2026-12-21 | Catatan | Test bertambah dari 110 menjadi 175 (jarak, tempat, kunjungan, review, budget di PGlite). Uji asap di viewport 390 px lewat Chromium pada database sementara: tempat, titik asal, kunjungan dengan foto dan pengeluaran, review, budget. Belum dicoba di HP asli | D-032 |
| 2026-12-21 | Ditambah | Layanan `updateTransaction` (R6): ubah nominal, akun, kategori, dana siapa, ditanggung siapa, dan item dengan menulis ulang ledger, item, dan piutang dalam satu DB transaction. Ditolak bila sudah ada pelunasan (`SETTLEMENT_LOCKED`), jenis tidak bisa diganti, akun terarsip boleh dipertahankan. Layar ubah belum dibuat. 110 test lolos | W1-05 |
| 2026-12-21 | Diperbaiki | Daftar transaksi: baris pemasukan kini menampilkan akun penerima (sebelumnya kosong) | W1-05 |
| 2026-12-16 | Docs | Changelog tunggal dalam bentuk tabel dan aturan memperbaruinya di AGENTS.md (Definition of Done 6a) | b8cfdff |
| 2026-12-16 | Docs | Jadwal ulang: rilis v0 tanpa scan sekitar 4 Jan 2027, lalu M2 dan M3. Keputusan D-029 sampai D-031 dicatat | D-030, 730502c |
| 2026-12-16 | Ditambah | Fungsi murni `calculateReimbursements` (R4) dengan test lima skenario docs/02 | W1-05, D-030, 770ef10 |
| 2026-12-16 | Ditambah | Layanan transaksi di `src/lib/ledger/` (`createTransaction`, `deleteTransaction`, `listTransactions`, `getTransaction`, `listCategories`): ledger, item, piutang, dan audit log dalam satu DB transaction, idempoten lewat id dari client | W1-05, 770ef10 |
| 2026-12-16 | Ditambah | Halaman `/keuangan/transaksi` (daftar, paginasi cursor), `/keuangan/transaksi/baru` (form lengkap dengan mode per item, pajak, diskon), `/keuangan/transaksi/[id]` (detail, hapus), beserta state loading dan error | W1-05, 770ef10 |
| 2026-12-16 | Ditambah | Tambah cepat `/keuangan/cepat`: keypad nominal, kategori sering dipakai (90 hari), akun terakhir dipakai, template satu ketuk (tabel `setting`, maksimal 12), tombol Batalkan | W1-08, D-031, 770ef10 |
| 2026-12-16 | Ditambah | `MoneyInput` dan `formatMoneyInput`: pemisah ribuan otomatis ("30000000" menjadi "30.000.000") di semua kolom nominal. Singkatan seperti "87rb" tetap terbaca | W1-05, 770ef10 |
| 2026-12-16 | Ditambah | `ChoiceGroup` (pilihan pill 48px) di `components/ui/form.tsx`. Total 103 test lolos | 770ef10 |
| 2026-12-16 | Diubah | Login memakai username, email tetap disimpan. Kolom `user.username` unik lewat migrasi `0002_user_username` (baris lama diisi dari bagian depan email). Rate limit per IP dan username. `npm run user:create -- <username> <email>` | D-029, db137cb |
| 2026-12-16 | Diubah | Panjang minimum password dari 10 menjadi 8 karakter | D-029, db137cb |
| 2026-12-16 | Diubah | Halaman Keuangan: "Tambah cepat" jadi tombol utama, ditambah "Catat lengkap" dan "Semua transaksi", jarak kotak "Belum ada akun" diperbaiki | W1-08, 770ef10 |
| 2026-12-16 | Diperbaiki | Error "gagal dimuat" di Tambah cepat: bundle dev lama (stale) setelah penggantian nama action, hilang setelah dev server dijalankan ulang. Tidak ada perubahan kode | - |
| 2026-12-16 | Catatan | Port database dev dipindah ke 5434 di `.env` lokal karena 5433 dipakai container Postgres project lain. `.env.example` masih menyebut 5433 | - |
| 2026-12-16 | Catatan | Belum dikerjakan: edit transaksi (R6), deploy ke server (W1-07), backup dini (W1-09) | docs/07 |
| 2026-12-15 | Docs | Fase Keuangan lanjutan M9 (F-01 sampai F-13) di backlog | D-028, c902c4e |
| 2026-12-15 | Ditambah | Akun, saldo (dihitung dari saldo awal dan ledger), dan transfer antar akun double-entry yang bukan pengeluaran | W1-04, D-027, c2f81c2 |
| 2026-11-17 | Docs | Dokumentasi perencanaan lengkap: PRD, data model, arsitektur, design system, UX, OCR, backlog, API, keputusan, privasi dan backup, laporan mingguan, modul kesehatan | 93a4bac |
| 2026-11-17 | Ditambah | Commit awal repo: skema database, auth single-user, layout PWA | W1-02, W1-03, D-021, D-022, 26f815c |
