# 04 Design System

Status: Draft. Ringkasan untuk AI coding tool ada di [DESIGN.md](../DESIGN.md). Rujukan: [05-UX-IA-FLOWS.md](05-UX-IA-FLOWS.md), [03-ARCHITECTURE.md](03-ARCHITECTURE.md).

## 1. Tiga arah visual

| Arah | Rasa | Palet | Tipografi | Risiko |
|---|---|---|---|---|
| A. Hangat dan cozy (jurnal cafe) | Kertas krem, cokelat kopi, aksen terakota | Netral hangat | Serif lembut untuk judul, sans untuk angka | Angka keuangan harus tetap tegas |
| B. Bersih dan serius (aplikasi finansial) | Putih/abu dingin, biru-hijau, minim dekorasi | Netral dingin | Sans geometris | Terasa dingin untuk sisi tempat dan review |
| C. Playful berwarna | Warna jenuh, ilustrasi, bentuk bulat besar | Cerah multi-warna | Rounded sans | Warna semantik uang bisa bertabrakan dengan dekorasi |

**Default (diperbarui berdasarkan referensi dari pemilik): Arah D, "Neon gelap + kartu pastel"**, turunan dari Arah C dengan disiplin angka dari Arah B.
- **Mode gelap (utama):** latar hampir hitam, kartu abu sangat gelap, satu aksen lime neon untuk elemen aktif (tab aktif berbentuk pill dengan label, tombol utama, hari terpilih, chip aktif). Kartu besar dengan radius besar, ilustrasi data besar di tengah (donat/gelombang), daftar pengaturan berbaris dengan ikon bulat.
- **Mode terang:** latar abu-putih, kartu pastel besar berwarna (peach, kuning, lilac, mint, sky) dengan angka besar tebal, FAB bulat di tengah navigasi, bottom sheet putih besar, tombol utama oranye penuh lebar.
- Disiplin uang: aksen lime dan warna pastel adalah dekorasi dan penanda aktif, **tidak pernah** dipakai sebagai makna income/expense. Makna uang hanya lewat token semantik.
- Alasan: pemilik menyukai gaya ini (referensi di bagian 9), dan cocok untuk pemakaian harian di HP. Arah A (cozy) tetap tercatat sebagai alternatif; karena semua warna adalah token, berpindah arah cukup mengganti nilai token (Q-002).

## 2. Design tokens

Selaras dengan stack: Tailwind CSS v4 dengan CSS variables (shadcn/ui memakai pola yang sama). Nilai di bawah adalah titik awal, kontras WCAG AA (4,5:1 untuk teks) harus diverifikasi saat implementasi (TODO W1-03).

### Warna (light, kartu pastel)

```css
:root {
  --bg: #F3F2EF;          /* abu-putih */
  --surface: #FFFFFF;
  --surface-2: #ECEAE6;
  --border: #E0DDD7;
  --ink: #1A1A1A;         /* teks utama */
  --ink-muted: #5E5B56;
  --primary: #EE7A14;     /* oranye, tombol utama dan FAB */
  --primary-ink: #1A1A1A; /* teks gelap di atas oranye untuk kontras */
  --focus: #1D5FA8;

  /* kartu pastel dekoratif (bukan makna uang) */
  --card-peach: #F9B27C;
  --card-yellow: #F7DD72;
  --card-lilac: #D9C4F5;
  --card-mint: #BFEBB0;
  --card-sky: #BBDDF7;

  /* semantik uang */
  --income: #1F7A4D;
  --expense: #B3261E;
  --transfer: #2F6690;
  --owed-pending: #B26A00;
  --owed-settled: #5B7F66;

  /* status tempat */
  --place-wishlist: #6D5BB5;
  --place-visited: #1F7A4D;
  --place-revisit: #C27A1A;
  --place-blacklist: #6B6B6B;

  /* pihak */
  --party-abid: #2F6FB0;
  --party-x: #B8466D;
  --party-shared: #5E8040;

  /* feedback */
  --warn: #B26A00;
  --error: #B3261E;
  --success: #1F7A4D;
}
```

### Warna (dark, neon, mode utama)

```css
:root[data-theme="dark"], .dark {
  --bg: #0A0A0A;
  --surface: #141414;
  --surface-2: #1D1D1D;
  --border: #2A2A2A;
  --ink: #F5F5F5;
  --ink-muted: #9C9C9C;
  --primary: #C8F31D;     /* lime neon: tab aktif, tombol utama, hari terpilih */
  --primary-ink: #0A0A0A;
  --focus: #7DB2F0;
  --card-peach: #3A2418;  /* di dark, kartu dekoratif lebih redup */
  --card-yellow: #3A3418;
  --card-lilac: #2B2340;
  --card-mint: #1F3A24;
  --card-sky: #1B2F40;
  --income: #5BC48B;
  --expense: #F07A70;
  --transfer: #7FB3E0;
  --owed-pending: #E5A94C;
  --owed-settled: #8FB59A;
  --place-wishlist: #A797E6;
  --place-visited: #5BC48B;
  --place-revisit: #E8A85A;
  --place-blacklist: #A0A0A0;
  --party-abid: #7DB2F0;
  --party-x: #E98CAB;
  --party-shared: #A3C77F;
}
```

Default adalah mode gelap; Pengaturan menyediakan Gelap, Terang, atau Ikuti sistem.

### Tipografi

- Satu keluarga: **Inter** (judul bobot 600 sampai 700, isi 400 sampai 500), self-host (tanpa CDN pihak ketiga, selaras privasi). Angka hero (saldo, total) boleh sangat besar (36 sampai 56px) seperti referensi.
- Angka uang: Inter dengan `font-variant-numeric: tabular-nums`, bobot 600.
- Skala (px/rem): 12 / 14 / 16 (base) / 18 / 22 / 28 / 36. Line-height 1,4 untuk isi, 1,2 untuk judul.
- Ukuran teks isi minimal 16px di input (mencegah zoom otomatis iOS), 14px untuk keterangan sekunder.

### Jarak, radius, bayangan

- Jarak: skala 4 px: 4, 8, 12, 16, 24, 32, 48.
- Radius: sm 8, md 16 (kartu), lg 28 (kartu hero dan bottom sheet), full 999 (chip, pill tab aktif, FAB).
- Navigasi bawah: kapsul melayang (pill) dengan ikon; tab aktif berubah menjadi pill berwarna `--primary` berisi ikon plus label. Tab Scan di tengah boleh berupa FAB bulat menonjol.
- Bayangan: `--shadow-1: 0 1px 2px rgb(43 33 24 / 0.08)`, `--shadow-2: 0 6px 20px rgb(43 33 24 / 0.12)` (sheet). Di dark mode pakai border, bukan bayangan.

## 3. Aturan warna semantik

| Konsep | Token | Aturan tambahan |
|---|---|---|
| Pemasukan | `--income` | Prefiks "+" |
| Pengeluaran | `--expense` | Prefiks "-" |
| Transfer | `--transfer` | Tanpa tanda, ikon panah dua arah |
| Piutang pending | `--owed-pending` | Badge "Perlu diganti" |
| Piutang lunas | `--owed-settled` | Badge "Lunas" |
| Wishlist, visited, revisit, blacklist | `--place-*` | Selalu disertai ikon dan teks, bukan warna saja. Blacklist: teks dicoret ringan |
| Abid, X, Bersama | `--party-*` | Titik warna 8px plus inisial (A, X, B) |

Warna tidak pernah menjadi satu-satunya pembeda (aksesibilitas): selalu ada ikon, tanda, atau teks.

## 4. Aturan format

| Hal | Aturan | Contoh |
|---|---|---|
| Rupiah | `Rp` + spasi tipis tidak dipakai; format `Rp 87.500`, titik ribuan, tanpa desimal | Rp 87.500 |
| Negatif/positif | Pengeluaran `-Rp 87.500`, pemasukan `+Rp 5.000.000`; tanda minus memakai tanda hubung biasa | -Rp 87.500 |
| Angka besar ringkas (kartu, grafik) | `rb` untuk ribu, `jt` untuk juta, `M` untuk miliar, satu desimal maksimal, koma sebagai desimal | Rp 1,5 jt, Rp 87 rb |
| Angka penuh | Selalu dipakai di detail dan input; ringkasan hanya di kartu dan sumbu grafik | |
| Tanggal | Daftar: `Sen, 9 Nov`; detail: `9 November 2026`; dengan tahun bila bukan tahun berjalan | |
| Jam | 24 jam, `14:32`, zona Asia/Jakarta | |
| Jarak | `< 1 km`: meter dibulatkan 50 (`350 m`); selain itu `2,4 km` | |
| Skor | Satu desimal, skala 1 sampai 5 | 4,3 |

Input nominal: keypad numerik, menampilkan format ribuan saat mengetik, menyimpan integer. Tombol cepat `+10rb`, `+50rb`, `+100rb`.

## 5. Inventaris komponen

| Komponen | Catatan |
|---|---|
| Button | Primer, sekunder, ghost, destruktif; tinggi minimal 48px |
| AmountInput | Keypad numerik, format Rupiah, tombol cepat |
| TransactionCard | Merchant, kategori, akun, nominal berwarna, badge piutang, ikon tempat bila tertaut |
| PlaceCard | Nama, kategori, status chip, jarak, skor rata-rata, biaya rata-rata |
| Chip/Tag | Pilihan tunggal atau jamak, tinggi 36px |
| ParameterRating | Baris parameter dengan skor 1 sampai 5 (tap bintang/titik), bobot terlihat |
| BottomSheet | Pilihan cepat dan form singkat; ditutup dengan drag atau tombol |
| QuickPick | Grup tombol besar untuk "Dibayar pakai dana siapa?" dan "Ini buat siapa?" |
| ItemRow | Nama, qty, harga, penanda pemilik (A/X/B) yang bisa di-tap bergantian |
| PartyDot | Titik warna pihak dengan inisial |
| OwedSummary | Ringkasan net per pihak |
| Chart | Garis (cash flow, tren), batang (per kategori), donat dibatasi; satu seri satu warna token |
| EmptyState, Skeleton, ErrorBanner, Toast | Lihat bagian 7 |
| BottomNav | 5 tab (lihat docs/05) |

## 6. Pola khusus

### Layar konfirmasi scan
- Gambar sumber bisa diciutkan di atas. Field terbaca di bawah dalam daftar.
- Field confidence < 0,75: latar `--owed-pending` 12 persen, ikon peringatan kecil, border kiri tebal. Field wajib confidence < 0,5: ditandai merah dan harus disentuh sebelum tombol Simpan aktif.
- Dua QuickPick di bagian atas konten: "Dibayar pakai dana siapa?" (Abid / X / Dana Bersama) dan "Ini buat siapa?" (Bersama / Pribadi Abid / Pribadi X / Pecah per item). Default dari merchant_rule sudah terpilih dan diberi label "dari kebiasaan".
- Mode Pecah per item: tiap ItemRow punya PartyDot yang di-tap bergantian, item tanpa penanda default Bersama.
- Banner duplikat (definite: merah, likely: kuning) di paling atas.
- Tombol Simpan lengket di bawah, dengan total dan ringkasan piutang yang akan dibuat ("Perlu diganti: Rp 231.000").

### Layar Perlu diganti
- Ringkasan net per pasangan pihak di atas. Daftar piutang dikelompokkan per pihak. Pilih banyak (checkbox) untuk pelunasan massal, tombol "Tandai sudah diganti" menampilkan akun asal/tujuan dan total.
- Tombol "Unggah bukti transfer" untuk pencocokan otomatis.

### Form visit log
Tempat (cari atau pilih), tanggal dan jam (default sekarang), tujuan (chip), teman (chip), foto (multi), menu dan catatan, total biaya dengan toggle "buat transaksi" (bottom sheet singkat: akun, dana siapa, buat siapa). Review bisa diisi nanti.

### Input cepat satu tap
Layar utama Keuangan punya baris template (misal "Kopi pagi 25rb") yang menyimpan transaksi dengan satu tap setelah konfirmasi toast "Batalkan" selama 5 detik. Tombol tambah (FAB) membuka AmountInput.

## 7. State kosong, loading, error, gagal scan

| Pola | Kosong | Loading | Error | Gagal scan |
|---|---|---|---|---|
| Konfirmasi scan | n/a | Skeleton field + "Membaca struk..." | Banner "Gagal menyimpan, data masih aman di layar" + coba lagi | "Struk tidak terbaca. Isi manual" dengan gambar tetap terlampir, tombol "Coba scan ulang" |
| Perlu diganti | Ilustrasi + "Semua sudah impas" | Skeleton kartu | Banner + coba lagi | n/a |
| Visit log | "Belum ada kunjungan. Catat kunjungan pertama" | Skeleton | Draft disimpan lokal, banner "Belum terkirim" | n/a |
| Daftar transaksi | "Belum ada transaksi" + tombol scan/tambah | Skeleton 5 baris | Banner + coba lagi | n/a |
| Detail tempat | "Belum pernah dikunjungi" | Skeleton | Banner | n/a |
| Dashboard | "Data belum cukup" | Skeleton kartu | Banner | n/a |
| Input cepat (offline) | n/a | n/a | Toast "Disimpan di perangkat, dikirim saat online" | n/a |

Semua pesan dalam Bahasa Indonesia, nada ramah, tanpa menyalahkan pengguna.

## 8. Prinsip mobile-first

- Area tap minimal 48x48 px, jarak antar target minimal 8 px.
- Navigasi bawah (BottomNav), aksi utama dalam jangkauan jempol. FAB di kanan bawah di atas BottomNav.
- Kontras teks minimal 4,5:1, teks besar 3:1. Ukuran teks isi 16px, hormati pengaturan ukuran font sistem.
- Satu tangan: sheet dari bawah, bukan modal tengah.
- Safe area (notch) dengan `env(safe-area-inset-*)`.
- Gerakan dikurangi bila `prefers-reduced-motion`.
- Target performa: interaksi terasa instan; skeleton, bukan spinner penuh layar.

## 9. Referensi visual dari pemilik

Dua set referensi (aplikasi kesehatan, bukan keuangan, dipakai hanya untuk gaya):
1. **Gelap neon:** latar hitam, kartu gelap berradius besar, aksen lime untuk elemen aktif, navigasi bawah kapsul dengan pill aktif berlabel, chip filter horizontal, strip tanggal mingguan dengan hari terpilih berwarna lime, visual data besar di tengah kartu, daftar pengaturan dengan ikon bulat dan chevron.
2. **Terang pastel:** kartu besar berwarna (oranye, kuning, lilac, mint), angka besar tebal, FAB bulat di tengah navigasi, layar kamera dengan bottom sheet putih dan tombol Simpan penuh lebar, donat berlabel persen dengan daftar berwarna di bawah.

Pemetaan ke Jejak (usulan, bukan salinan):
- Strip tanggal mingguan: dipakai di Keuangan untuk memilih hari; chip filter (Semua, Kopi, Makan, Kerja) untuk tempat dan transaksi.
- Visual hero di tengah kartu: donat atau gelombang untuk sisa budget bulan ini.
- Layar kamera dengan bottom sheet: layar Scan (bingkai dokumen, sheet hasil dengan QuickPick dan tombol Simpan).
- Kartu pastel: ringkasan per kategori atau per pihak (Abid, X, Bersama) di mode terang.
- Daftar pengaturan berikon: tab Pengaturan.
- Kartu statistik tiga kolom (profil): ringkasan Saldo, Budget, Perlu diganti.

## 10. Motion (GSAP)

Animasi memakai GSAP (D-018 di [09-DECISIONS.md](09-DECISIONS.md)). Aturan: durasi 150 sampai 400 ms, easing keluar yang lembut, tidak memblokir input, dan semua animasi dimatikan atau disederhanakan bila `prefers-reduced-motion`. Kandidat: pill tab aktif berpindah halus, donat atau gelombang budget terisi, strip tanggal, bottom sheet naik, angka hero menghitung naik. Animasi hanya dekorasi, informasi penting tidak boleh bergantung padanya.
