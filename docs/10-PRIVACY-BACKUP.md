# 10 Privacy dan Backup

Status: Draft. Rujukan: [03-ARCHITECTURE.md](03-ARCHITECTURE.md), [06-OCR-SPEC.md](06-OCR-SPEC.md), [02-DATA-MODEL.md](02-DATA-MODEL.md).

## 1. Data yang disimpan dan lokasinya

| Data | Lokasi | Sensitivitas |
|---|---|---|
| Akun, transaksi, piutang, budget | PostgreSQL di server pribadi | Tinggi |
| Tempat, kunjungan, review | PostgreSQL | Sedang (lokasi) |
| Foto struk, screenshot, foto kunjungan | Folder `uploads/` di server pribadi | Tinggi (struk), sedang (foto) |
| Raw output OCR (`scan_job.raw_output`) | PostgreSQL | Tinggi (bisa memuat teks sensitif) |
| Sesi, hash password | PostgreSQL | Tinggi |
| Cache dan outbox | IndexedDB di HP | Sedang, hilang bila data situs dihapus |
| Sampel OCR anonim | `data/ocr-samples/anon/` | Rendah setelah anonimisasi |
| Sampel OCR asli | Perangkat pribadi terenkripsi, di luar repo | Tinggi |

Tidak ada data keuangan di layanan pihak ketiga. Pengecualian yang dibatasi: tile peta OpenStreetMap (hanya koordinat tile), dan cloud fallback OCR (default mati, hanya gambar anonim/disamarkan dan dengan persetujuan per scan).

## 2. Enkripsi

- **Saat disimpan:** disk server dienkripsi penuh (LUKS di Fedora). Backup dienkripsi terpisah (age atau gpg, kunci disimpan di luar server). Kolom tidak dienkripsi per kolom pada MVP (pertimbangan kompleksitas, satu pengguna).
- **Saat berjalan:** HTTPS wajib di semua akses dari HP (Cloudflare Tunnel). Trafik internal app ke Postgres dan ke OCR service berada di jaringan compose privat, tanpa port publik.
- Rahasia (password DB, token internal OCR, kunci backup) di file `.env` yang tidak di-commit.

## 3. Backup dan restore

| Hal | Kebijakan |
|---|---|
| Jadwal | `pg_dump` harian (cron/systemd timer, malam hari), rsync `uploads/` harian |
| Retensi | 7 harian, 4 mingguan, 6 bulanan |
| Lokasi | 1) disk eksternal lokal, 2) salinan terenkripsi di lokasi lain (cloud storage pribadi boleh karena sudah terenkripsi sebelum keluar, atau disk kedua di rumah lain) |
| Format tambahan | Export JSON/CSV dari app, bisa dipicu manual (tanpa lock-in) |
| Uji restore | Wajib satu kali di minggu 4 (W4-05/W4-06) dan tiap bulan sesudahnya: restore ke DB kosong, bandingkan saldo semua akun dengan hitungan sebelum backup |
| Pemantauan | Skrip backup menulis log dan gagal keras; health endpoint menampilkan waktu backup terakhir |

Prosedur restore: hentikan app, buat DB kosong, `pg_restore`, kembalikan `uploads/`, jalankan skrip verifikasi ledger (R1) dan bandingkan saldo, jalankan app.

## 4. Kebijakan data sampel OCR

- Hanya sampel yang sudah dianonimkan sesuai [06-OCR-SPEC.md](06-OCR-SPEC.md) bagian 8 yang boleh masuk repo lokal (folder `anon`) atau dipakai uji cloud.
- Wajib disamarkan: nomor rekening, nomor kartu, nama lengkap pihak lain, saldo, nomor telepon, QR, EXIF.
- Sampel asli tidak masuk repo, tidak dikirim ke cloud, tidak dibagikan.
- Repo harus memiliki `.gitignore` untuk `data/ocr-samples/raw-private/`, `uploads/`, `.env`, backup.

## 5. Penghapusan data

- Hapus biasa: soft delete (dapat dipulihkan).
- Hapus permanen: aksi eksplisit di Pengaturan, menghapus baris dan file lampiran, serta menjalankan VACUUM. Backup lama masih berisi data sampai tergeser retensi (dicatat di UI).
- Hapus gambar scan setelah transaksi tersimpan: opsi pengaturan "hapus gambar sumber setelah N hari" (default: simpan, karena dipakai untuk bukti dan deteksi duplikat; hash tetap disimpan walau gambar dihapus).

## 6. Ancaman utama dan mitigasi

| Ancaman | Mitigasi |
|---|---|
| HP hilang atau dicuri | PIN aplikasi (W4-05), sesi dapat dicabut dari server, cookie `Secure`+`HttpOnly`, kunci layar HP |
| Server diakses orang tidak berwenang | Tidak ada port publik langsung, Cloudflare Tunnel, login argon2id, rate limit, update sistem berkala |
| Kebocoran lewat backup | Backup dienkripsi sebelum keluar server, kunci terpisah |
| Kebocoran lewat cloud fallback OCR | Default mati, hanya gambar anonim/disamarkan, persetujuan per scan |
| Salah input AI menyebabkan data keuangan salah | Layar konfirmasi wajib, validasi deterministik, audit log, undo |
| Kehilangan data (disk rusak) | Backup 3 lokasi, uji restore rutin |
| Dependency berbahaya | Batasi dependency, catatan keputusan untuk dependency besar, lockfile, audit berkala |
| Sampel OCR bocor ke repo | `.gitignore`, daftar centang anonimisasi, pemeriksaan sebelum commit |
| Kunci backup hilang | Simpan kunci di password manager dan satu salinan fisik terpisah |
| Data lokasi (rumah) terekspos | Titik asal hanya di DB pribadi, tidak dikirim ke layanan peta; hanya tile peta yang diminta |
