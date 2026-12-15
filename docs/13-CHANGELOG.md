# 13 Changelog

Satu-satunya catatan semua perubahan di project ini, terbaru di atas. Setiap task selesai, tambahkan entri di bagian "Belum dirilis" (atau tanggal hari itu) sebelum commit. Keputusan arsitektur tetap ditulis di [09-DECISIONS.md](09-DECISIONS.md), changelog hanya menautkannya.

Format entri: tipe (Ditambah, Diubah, Diperbaiki, Dihapus, Docs, Catatan), isi singkat, rujukan task atau keputusan. Tanpa tanda pisah panjang (em dash atau en dash).

## Belum di-commit

- Ditambah: log perubahan ini (docs/13-CHANGELOG.md) dan aturan memperbaruinya di AGENTS.md.

## 2026-12-16

### Ditambah
- Transaksi pengeluaran dan pemasukan (W1-05, D-030): `calculateReimbursements` murni (R4) dengan test lima skenario docs/02, layanan `createTransaction`, `deleteTransaction`, `listTransactions`, `getTransaction`, `listCategories` di `src/lib/ledger/`. Ledger, item, piutang, dan audit log ditulis dalam satu DB transaction dan idempoten lewat id dari client.
- Halaman `/keuangan/transaksi` (daftar dengan paginasi cursor), `/keuangan/transaksi/baru` (form lengkap: dana siapa, ditanggung siapa, mode per item dengan pajak dan diskon), `/keuangan/transaksi/[id]` (detail, hapus), beserta state loading dan error.
- Tambah cepat di `/keuangan/cepat` (W1-08, D-031): keypad nominal, kategori yang sering dipakai (90 hari), akun terakhir dipakai, template satu ketuk (disimpan di tabel `setting`, maksimal 12), tombol Batalkan setelah simpan.
- Komponen `MoneyInput` dan `formatMoneyInput`: pemisah ribuan otomatis ("30000000" menjadi "30.000.000") di semua kolom nominal (transfer, akun, transaksi lengkap). Kata singkat seperti "87rb" tetap terbaca.
- Pembukuan: `ChoiceGroup` (pilihan pill 48px) di `components/ui/form.tsx`.
- Test: 103 test lolos (reimbursement, transactions, quick, money).

### Diubah
- Login memakai username, email tetap disimpan (D-029). Kolom `user.username` unik lewat migrasi `0002_user_username`, baris lama diisi dari bagian depan email. Rate limit login per IP dan username. `npm run user:create -- <username> <email>`.
- Panjang minimum password dari 10 menjadi 8 karakter.
- Halaman Keuangan: tombol "Tambah cepat" jadi tombol utama, "Catat lengkap" dan "Semua transaksi" ditambah, jarak kotak "Belum ada akun" diperbaiki.
- Jadwal: rilis dipecah menjadi v0 tanpa scan (sekitar 4 Jan 2027) lalu M2 dan M3 (D-030, docs/07).

### Diperbaiki
- Error "gagal dimuat" di Tambah cepat setelah penggantian nama action: penyebabnya bundle dev lama (stale), hilang setelah dev server dijalankan ulang. Tidak ada perubahan kode.

### Catatan
- Port database dev project ini dipindah ke 5434 di `.env` lokal karena 5433 dipakai container Postgres project lain. `.env.example` masih menyebut 5433.
- Belum dikerjakan: edit transaksi (R6), deploy ke server (W1-07), backup dini (W1-09). Lihat docs/07.
- Commit: db137cb, 770ef10, 730502c.

## 2026-12-15

### Ditambah
- Fase Keuangan lanjutan M9 (F-01 sampai F-13) di docs/07 dan keputusan D-028 (c902c4e).
- Akun, saldo, dan transfer antar akun (W1-04, D-027): saldo dihitung dari saldo awal dan ledger, transfer double-entry yang tidak dihitung sebagai pengeluaran (c2f81c2).

## 2026-11-17

### Ditambah
- Dokumentasi perencanaan lengkap: PRD, data model, arsitektur, design system, UX, OCR, backlog, API, keputusan, privasi dan backup, template laporan mingguan, modul kesehatan (93a4bac).
- Commit awal repo, termasuk skema database (W1-02, D-021) serta auth dan layout PWA (W1-03, D-022) (26f815c).
