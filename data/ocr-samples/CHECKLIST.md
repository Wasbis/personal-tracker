# Daftar centang anonimisasi

Salin blok ini per sampel, atau cukup centang di kepala dan catat hasilnya di [MANIFEST.md](MANIFEST.md). Sampel baru boleh dipakai bila **semua** poin lolos pada dua pemeriksaan berbeda (misal malam ini dan besok pagi).

Keputusan Abid (21 Des 2026): nomor kartu dan nama lengkap tidak wajib disamarkan, karena data di app ini tidak terhubung ke bank dan tidak sedetail itu. Nomor rekening tetap wajib diganti dummy.

Jangan pernah mengirim gambar asli ke layanan cloud atau memasukkannya ke repo.

## Data pribadi yang harus tertutup

- [ ] Nomor rekening: diganti **nomor dummy** dengan jumlah digit yang sama dengan aslinya (misal 10 digit tetap 10 digit), bukan sekadar dihitamkan, supaya format yang dibaca OCR tetap realistis
- [ ] Saldo akun atau saldo e-wallet
- [ ] Nomor telepon, termasuk yang di profil e-wallet
- [ ] Alamat email
- [ ] Alamat rumah atau alamat pengantaran
- [ ] QR code dan barcode (pembayaran, member, tiket)
- [ ] Kode member, nomor voucher, nomor order yang bisa dilacak
- [ ] Nomor referensi: diganti nilai palsu berformat sama, atau ditutup

## Kualitas penyamaran

- [ ] Memakai blok solid, bukan blur
- [ ] Tidak ada bagian sensitif yang cuma digeser atau ditimpa lapisan yang bisa dibuka (ekspor ulang sebagai gambar datar)
- [ ] Metadata EXIF dihapus, termasuk GPS dan nama perangkat
- [ ] Nama file tidak memuat nama orang atau toko (pakai id seperti `ew-01`)
- [ ] Gambar ditaruh di `anon/`, bukan hanya di `raw-private/`

## Tetap terbaca (supaya sampel berguna)

- [ ] Nama toko atau merchant terbaca
- [ ] Tanggal dan jam terbaca
- [ ] Item, harga, pajak, service, diskon, total terbaca
- [ ] Metode bayar terbaca

## Ground truth

- [ ] Ditulis dari gambar anon, bukan dari gambar asli
- [ ] Total dan item sama dengan yang tampak di gambar
- [ ] Nilai uang berupa integer, tanggal berformat ISO 8601 dengan +07:00
- [ ] Field yang tidak ada di gambar diisi `null`
- [ ] JSON valid dan nama file `<id>.json` sama dengan nama gambar
