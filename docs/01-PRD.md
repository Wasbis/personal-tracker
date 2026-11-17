# PRD: Jejak (nama kerja)

Status: Draft. Nama "Jejak" adalah nama kerja dan bisa diganti (lihat [09-DECISIONS.md](09-DECISIONS.md), Q-003).

## 1. Tujuan

Satu aplikasi pribadi (PWA, mobile-first) yang mencatat **tempat yang didatangi** dan **uang yang keluar**, sebagai satu cerita: orang pergi ke suatu tempat, membayar, lalu menilai. Penghubungnya adalah konsep **biaya per kunjungan**.

Tujuan pribadi dalam 1 bulan (9 Nov sampai 6 Des 2026): MVP yang dipakai nyata sehari-hari oleh Abid, dengan input transaksi secepat mungkin (scan atau satu tap).

## 2. Masalah yang diselesaikan

1. Catatan tempat (wishlist, review) dan catatan uang tersebar dan tidak saling terhubung, jadi tidak bisa menjawab "tempat mana yang paling worth it".
2. Pengeluaran bersama dengan X sering dibayar dari dompet yang berbeda, sehingga siapa berutang ke siapa tidak jelas.
3. Input manual transaksi membosankan, sehingga catatan sering bolong.
4. Aplikasi finansial komersial menuntut data keuangan keluar ke pihak ketiga dan tidak mengenal model "dibayar siapa vs ditanggung siapa".

## 3. Pengguna

| Pengguna | Peran di aplikasi | Catatan |
|---|---|---|
| Abid | Satu-satunya pemegang akun login (fase awal) | Pengguna utama |
| X | Sebuah *party* di data, bukan akun | Login terpisah masuk bulan 2+ (Q-006) |
| Dana Bersama | Party virtual | Catatan hitungan antara Abid dan X (Q-001) |

## 4. Prinsip produk

1. **Satu tap atau satu scan**: input harian harus bisa selesai dalam hitungan detik. Default pintar lebih penting daripada form lengkap.
2. **Uang dan tempat satu cerita**: kunjungan dan transaksi selalu bisa saling tertaut.
3. **Privasi dulu**: data keuangan tidak keluar ke layanan pihak ketiga. OCR berjalan lokal. Cloud hanya fallback opsional dan harus eksplisit.
4. **Tidak ada lock-in data**: export CSV/JSON penuh selalu tersedia.
5. **Saldo selalu konsisten**: double-entry, uang integer.
6. **Konfirmasi manusia**: hasil AI tidak pernah tersimpan tanpa layar konfirmasi.
7. **Mobile-first, offline-tolerant**: input cepat harus tetap jalan saat sinyal jelek (lihat [03-ARCHITECTURE.md](03-ARCHITECTURE.md)).

## 5. Scope

### Masuk MVP (bulan 1)

Akun dan dompet (multi-akun, transfer double-entry), transaksi dasar plus kategori, budget bulanan sederhana, tracker tempat (visit log, review berparameter, wishlist, jarak dari titik asal), scan dengan AI lokal (layar konfirmasi, deteksi duplikat, aturan merchant ke kategori, pertanyaan "dana siapa" dan "buat siapa"), model biaya bersama dan layar "Perlu diganti", jembatan (kunjungan tertaut ke transaksi, biaya per kunjungan), PWA terinstal, login single-user, backup dan export.

### Ditunda (bulan 2 dan seterusnya)

Parse notifikasi Android, akun aset (emas, reksa dana, saham), goals tabungan, utang/piutang umum dan tagihan, mode berdua dengan login terpisah, laporan lanjutan, push notification, app native, dashboard lanjutan. PIN dan dashboard dasar adalah kandidat pertama yang dipotong bila waktu mepet. Rincian di [07-BACKLOG.md](07-BACKLOG.md).

## 6. User story dan acceptance criteria

Kode: US-<modul>-<nomor>. Modul: ACC (akun), TRX (transaksi), BUD (budget), PLC (tempat), SCN (scan), RMB (reimbursement), BRG (jembatan), SYS (sistem).

### Akun dan transaksi

- **US-ACC-1** Sebagai Abid, saya membuat akun (cash, bank, e-wallet, kartu kredit) dengan saldo awal. *AC:* saldo tampil per akun dan total; akun bisa diarsipkan; saldo = saldo awal + jumlah ledger entry.
- **US-ACC-2** Saya mentransfer uang antar akun. *AC:* transfer tidak masuk laporan pengeluaran; total saldo semua akun tidak berubah (selain biaya admin yang dicatat terpisah).
- **US-TRX-1** Saya mencatat pengeluaran/pemasukan dengan kategori, tanggal, catatan. *AC:* form selesai dalam maksimal 3 field wajib (nominal, akun, kategori); nominal Rupiah integer.
- **US-TRX-2** Saya memecah struk menjadi beberapa item dengan kategori dan penanggung berbeda. *AC:* jumlah item sama dengan total (validasi); borne_by tersimpan per item.
- **US-TRX-3** Saya memakai template/shortcut satu tap untuk transaksi rutin. *AC:* template menyiapkan form terisi, simpan dengan satu tap.

### Budget

- **US-BUD-1** Saya mengatur budget bulanan per kategori dan total. *AC:* progres, sisa, dan sisa per hari terlihat; ubah budget tidak mengubah transaksi lama.

### Tempat

- **US-PLC-1** Saya menyimpan tempat dengan kategori, tag, koordinat, link Maps, range harga, status. *AC:* status hanya wishlist, visited, revisit, blacklist.
- **US-PLC-2** Saya mencatat kunjungan (tanggal, jam, teman, foto, catatan, tujuan). *AC:* satu tempat banyak kunjungan; multi foto.
- **US-PLC-3** Saya mereview kunjungan dengan parameter yang bisa diatur dan bobot. *AC:* skor total berbobot dihitung otomatis; bisa menyimpan skor X terpisah untuk perbandingan.
- **US-PLC-4** Saya menyimpan titik asal dan melihat jarak. *AC:* jarak garis lurus dan estimasi waktu dari tiap titik; filter "terdekat".
- **US-PLC-5** Saya mengelola wishlist dengan prioritas dan estimasi biaya. *AC:* urut berdasarkan prioritas atau jarak.

### Scan

- **US-SCN-1** Saya mengunggah screenshot atau foto struk dan mendapat hasil terisi. *AC:* merchant, tanggal, total, item terisi; field confidence rendah di-highlight; tidak ada penyimpanan sebelum konfirmasi.
- **US-SCN-2** Saya menjawab "Dibayar pakai dana siapa?" dan "Ini buat siapa?" dengan tombol cepat. *AC:* default berasal dari merchant_rule; mode "Pecah per item" menandai pemilik per item, sisanya Bersama.
- **US-SCN-3** Saya diperingatkan bila transaksi duplikat. *AC:* kriteria di [06-OCR-SPEC.md](06-OCR-SPEC.md); user bisa memilih "tetap simpan" atau "buang".
- **US-SCN-4** Koreksi saya dipelajari. *AC:* setelah koreksi merchant X ke kategori Y, scan berikutnya dari merchant X memberi default kategori Y.

### Reimbursement

- **US-RMB-1** Setiap transaksi dengan funded_by berbeda dari borne_by otomatis membuat piutang pending. *AC:* lima skenario di [02-DATA-MODEL.md](02-DATA-MODEL.md) menghasilkan angka yang benar.
- **US-RMB-2** Layar "Perlu diganti" menampilkan piutang per pihak dan total net. *AC:* net antar dua pihak dihitung dua arah.
- **US-RMB-3** Saya menandai diganti (satuan dan massal). *AC:* membuat transaksi transfer otomatis; piutang berubah settled/partial; satu transfer bisa melunasi banyak piutang.
- **US-RMB-4** Saya mengunggah bukti transfer penggantian dan sistem menyarankan piutang yang cocok. *AC:* saran berdasarkan kecocokan nominal (subset sum atas piutang pending), user mengonfirmasi.

### Jembatan

- **US-BRG-1** Membuat kunjungan menawarkan draft transaksi, dan hasil scan bisa ditautkan ke tempat. *AC:* visit.transaction_id terisi; biaya per kunjungan tampil di detail tempat.
- **US-BRG-2** Recap bulanan. *AC:* jumlah tempat, total pengeluaran nongkrong, tempat favorit, tempat termahal.

### Sistem

- **US-SYS-1** Login single-user dan PWA terinstal. *AC:* bisa Add to Home Screen di Android; sesi bertahan.
- **US-SYS-2** Backup dan export. *AC:* export JSON penuh dan CSV per tabel; restore teruji (lihat [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md)).

## 7. Metrik keberhasilan pribadi

| Metrik | Target |
|---|---|
| Pemakaian nyata | Minimal 4 hari berturut-turut pada akhir minggu 4 |
| Transaksi lewat scan atau input cepat | Minimal 80 persen dari seluruh transaksi |
| Akurasi OCR per field (merchant, tanggal, total) | Minimal 80 persen pada dataset uji (ambang di [06-OCR-SPEC.md](06-OCR-SPEC.md)) |
| Konsistensi saldo | 0 selisih antara saldo tampil dan hitungan ulang dari ledger |
| Temuan pemakaian | Tercatat sebagai backlog bulan 2 |

## 8. Batasan dan non-goals

- **Auto-sync bank dan e-wallet tidak dibangun.** API bank (SNAP BI) dan e-wallet ditujukan untuk bisnis berlisensi, dan agregator komersial berbayar serta mengirim data finansial ke pihak ketiga. Jalur input: scan screenshot/struk, import mutasi CSV/PDF (bulan 2), parse notifikasi Android native dan email (bulan 2+).
- Bukan produk komersial, tidak ada monetisasi, tidak ada multi-tenant.
- Tidak ada fine-tuning model. Pembelajaran lewat tabel aturan.
- Tidak ada akun login untuk X pada fase awal.
- Tidak menyimpan data di layanan pihak ketiga.

## 9. Risiko

| Risiko | Mitigasi |
|---|---|
| Jam kurang. Estimasi timeline: minggu 1 sekitar 13 jam, minggu 2 sekitar 11 jam, minggu 3 sekitar 14 jam, minggu 4 sekitar 14 jam, di atas batas 10 sampai 12 jam | Potong dashboard dan PIN dahulu, jangan kompromikan scan dan visit log. Lihat Q-010 |
| Akurasi OCR jelek | Checkpoint minggu 3, fallback koreksi manual dan cloud opsional |
| Scope melebar | Fitur baru masuk backlog bulan 2 |
| Hardware inferensi belum jelas | Putuskan awal minggu 3 (Q-005) |

## 10. Modul Kesehatan (pasca MVP)

Tambahan di luar scope MVP bulan 1. Dikerjakan setelah rilis pribadi. Spesifikasi lengkap di [12-HEALTH-MODULE.md](12-HEALTH-MODULE.md). Kode modul: HLT.

**Tujuan.** Mencatat gym, makan, tidur, kopi, dan berat badan untuk mendukung tujuan berat badan, lalu menyatukannya dengan data kunjungan dan transaksi supaya pola hidup bisa dianalisis. Tahap 1 hanya mencatat dan menampilkan. Analisis pola dibangun setelah data cukup.

### User story

- **US-HLT-1** Saya memilih tujuan (turunkan lemak, tambah otot, rekomposisi, jaga berat, naik berat sehat, kekuatan, atau konsistensi) dan mencatat berat badan. *AC:* tujuan punya rekomendasi bawaan yang bisa diubah; tren berat 7 hari tampil; satu timbangan tidak dipakai menyimpulkan apa pun.
- **US-HLT-2** Saya menyusun template gym dan mencatat sesi. *AC:* tersedia titik awal template yang bisa diedit dan sesi bebas tanpa template; satu set dicatat dalam kurang dari 3 tap; beban dan rep terisi dari sesi terakhir; ada rest timer.
- **US-HLT-3** Saya mencatat aktivitas non-gym (badminton, jalan, sepeda, dan lain-lain). *AC:* selesai dalam kurang dari 10 detik; dihitung sebagai hari aktif yang sah.
- **US-HLT-4** Saya mencatat makan secara bebas. *AC:* teks bebas, jenis makan, tag, dan perasaan sesudahnya opsional; tidak ada hitungan kalori di tahap 1.
- **US-HLT-5** Saya mencatat jam tidur dan bangun secara manual. *AC:* satu layar; kualitas opsional; struktur data siap untuk tombol Tidur dan Bangun di tahap 2 tanpa migrasi.
- **US-HLT-6** Saya mencatat kopi. *AC:* pilihan preset satu tap; bisa tertaut ke kunjungan kafe.
- **US-HLT-7** Saya melihat satu hari sebagai garis waktu. *AC:* bangun, tidur, makan, kopi, gym, kunjungan, dan pengeluaran besar muncul berurutan; ringkasan mingguan hanya angka tanpa penilaian.
- **US-HLT-8** (tahap 2) Saya melihat pola dari kebiasaan saya. *AC:* hanya tampil bila minimal 4 minggu data dan 70 persen hari lengkap; menampilkan jumlah sampel; bahasa netral dan suportif.

### Prinsip dan batasan

- Bahasa selalu suportif, tidak menghukum hari yang terlewat.
- Informatif, bukan nasihat medis atau diagnosis. Angka acuan adalah kisaran umum yang bisa diubah.
- Data kesehatan tidak dikirim ke pihak ketiga, foto privat, dan ikut backup terenkripsi.
- Di luar lingkup: recovery atau proteksi cedera, integrasi jam tangan, app native.

### Metrik

| Metrik | Target |
|---|---|
| Kelengkapan data | Minimal 70 persen hari berstatus lengkap (makan dan tidur tercatat) sebelum analisis dibuka |
| Konsistensi pencatatan gym | Sesi tercatat langsung saat latihan, dengan input set kurang dari 3 tap |
| Konsistensi aktivitas | Mengikuti target hari aktif per minggu yang dipilih pengguna |
