# 04 Design System

Status: Draft. Ringkasan untuk AI coding tool ada di [DESIGN.md](../DESIGN.md). Rujukan: [05-UX-IA-FLOWS.md](05-UX-IA-FLOWS.md), [03-ARCHITECTURE.md](03-ARCHITECTURE.md).

## 1. Tiga arah visual

| Arah | Rasa | Palet | Tipografi | Risiko |
|---|---|---|---|---|
| A. Hangat dan cozy (jurnal cafe) | Kertas krem, cokelat kopi, aksen terakota | Netral hangat | Serif lembut untuk judul, sans untuk angka | Angka keuangan harus tetap tegas |
| B. Bersih dan serius (aplikasi finansial) | Putih/abu dingin, biru-hijau, minim dekorasi | Netral dingin | Sans geometris | Terasa dingin untuk sisi tempat dan review |
| C. Playful berwarna | Warna jenuh, ilustrasi, bentuk bulat besar | Cerah multi-warna | Rounded sans | Warna semantik uang bisa bertabrakan dengan dekorasi |

**Default (diganti, D-040): Arah E, "Fintech ungu bersih"**, mengikuti referensi E-Wallet di `design-reference/` (bagian 9). Menggantikan Arah D (neon gelap + kartu pastel, D-015). Arah D, A, B, dan C tetap tercatat sebagai alternatif; karena semua warna adalah token, berpindah arah cukup mengganti nilai token.
- **Mode terang (default):** latar putih, satu aksen ungu `#6F12F6` untuk tombol utama, tab aktif, dan penanda aktif. Header hero bergradient ungu tua (`#1C0044` ke `#4C00BB`) berisi saldo besar, kartu aksi cepat putih melayang di atasnya, lalu konten di lembar putih bersudut atas 32. Kartu putih bergaris tipis atau bayangan lembut, tombol utama bergradient ungu, bottom sheet putih besar.
- **Mode gelap (turunan):** latar ungu sangat tua `#0E0023`, permukaan `#1A0A38`, aksen ungu muda `#B48CFF` dengan teks gelap di atasnya. Referensi tidak punya mode gelap, jadi ini turunan kami; bayangan diganti border dan bayangan hitam.
- Disiplin uang: ungu dan warna pastel adalah dekorasi dan penanda aktif, **tidak pernah** dipakai sebagai makna income/expense. Makna uang hanya lewat token semantik. Status tempat "wishlist" memakai ungu kebiruan `--place-wishlist`; ia selalu disertai ikon dan teks sehingga tidak tertukar dengan ungu merek.
- Alasan: pemilik memilih referensi E-Wallet sebagai basis design system (22 Des 2026). Dari referensi hanya App A (E-Wallet, Inter) yang dipakai. Font Montserrat dan kartu biru App B tidak dipakai (Inter saja); App B hanya memberi pola carousel kartu dan segmented control.

## 2. Design tokens

Selaras dengan stack: Tailwind CSS v4 dengan CSS variables. Kontras WCAG AA (4,5:1 untuk teks) diuji otomatis oleh `tokens.test.ts`.

### Warna (light, mode default)

Nilai sebenarnya ada di `apps/web/src/app/globals.css`; bila beda, file itu menang. Kontras setiap pasangan diuji otomatis oleh `apps/web/src/app/tokens.test.ts`.

```css
:root {
  --bg: #FFFFFF;
  --surface: #FFFFFF;
  --surface-2: #F7F5FA;   /* tile, chip, baris */
  --input-bg: #F8F8FA;
  --border: #E9E5EF;
  --ink: #0E0023;         /* teks utama */
  --ink-muted: #6A6673;   /* referensi memakai #8C8A8E (3,4:1), digelapkan agar lolos AA */
  --primary: #6F12F6;     /* ungu, tombol utama, tab aktif, FAB */
  --primary-ink: #FFFFFF;
  --primary-deep: #1C0045;
  --primary-soft: #F1E9FF; /* latar item terpilih, hover menu */
  --focus: #6F12F6;

  /* hero (selalu ungu tua, teksnya selalu terang) */
  --hero-ink: #FFFFFF;
  --hero-ink-muted: #E4DBF5;
  --gradient-hero: linear-gradient(52deg, #1C0044 0%, #4C00BB 100%);
  --gradient-cta: radial-gradient(ellipse at 50% 0, #A05CFD 0, transparent 70%), linear-gradient(180deg, #9954FC, #751CF8);

  /* kartu pastel dekoratif (bukan makna uang) */
  --card-peach: #F9B27C;  --card-yellow: #F7DD72;  --card-lilac: #D9C4F5;
  --card-mint: #BFEBB0;   --card-sky: #BBDDF7;

  /* semantik uang */
  --income: #1F7A4D;  --expense: #B3261E;  --transfer: #2F6690;
  --owed-pending: #8F5400;  --owed-settled: #4F7259;

  /* status tempat */
  --place-wishlist: #6D5BB5;  --place-visited: #1F7A4D;
  --place-revisit: #9A5C08;   --place-blacklist: #6B6B6B;

  /* pihak */
  --party-abid: #2F6FB0;  --party-x: #B8466D;  --party-shared: #4E6E35;

  /* feedback */
  --warn: #8F5400;  --error: #B3261E;  --success: #1F7A4D;
}
```

### Warna (dark, turunan)

```css
:root[data-theme="dark"] {
  --bg: #0E0023;  --surface: #1A0A38;  --surface-2: #241048;  --input-bg: #241048;
  --border: #34205A;
  --ink: #F4F0FF;  --ink-muted: #B3A9C9;
  --primary: #B48CFF;  --primary-ink: #0E0023;  --primary-soft: #2E1A5C;  --focus: #B48CFF;
  --card-peach: #3A2418;  --card-yellow: #3A3418;  --card-lilac: #2B2340;
  --card-mint: #1F3A24;   --card-sky: #1B2F40;
  --income: #5BC48B;  --expense: #F07A70;  --transfer: #7FB3E0;
  --owed-pending: #E5A94C;  --owed-settled: #8FB59A;
  --place-wishlist: #A797E6;  --place-visited: #5BC48B;
  --place-revisit: #E8A85A;   --place-blacklist: #A0A0A0;
  --party-abid: #7DB2F0;  --party-x: #E98CAB;  --party-shared: #A3C77F;
  --warn: #E5A94C;  --error: #F07A70;  --success: #5BC48B;
}
```

Default adalah mode terang (D-040); Pengaturan menyediakan Terang, Gelap, atau Ikuti sistem. Cookie lama bernilai `dark` tetap dihormati.

### Tipografi

- Satu keluarga: **Inter** (judul bobot 600 sampai 700, isi 400 sampai 500), self-host (tanpa CDN pihak ketiga, selaras privasi). Angka hero (saldo, total) boleh sangat besar (36 sampai 56px) seperti referensi.
- Angka uang: Inter dengan `font-variant-numeric: tabular-nums`, bobot 600.
- Skala (px/rem): 12 / 14 / 16 (base) / 18 / 22 / 28 / 36. Line-height 1,4 untuk isi, 1,2 untuk judul.
- Ukuran teks isi minimal 16px di input (mencegah zoom otomatis iOS), 14px untuk keterangan sekunder.

### Jarak, radius, bayangan, gerak

- Jarak: skala 4 px: 4, 8, 12, 16, 24, 32, 48. Margin layar 24.
- Radius (token Tailwind): `xs` 8, `sm` 12, `md` 18 (tombol, tile), `lg` 22 (kartu), `xl` 32 (sheet dan lembar hero), `input` 20, `full` 999 (chip, pill, FAB). Tombol ikon 15 mengikuti `sm` sampai `md`.
- Navigasi bawah: bar putih menempel di dasar dengan lekukan di tengah dan FAB Scan bulat bergradient ungu menonjol. Susunan tab: Tempat, Keuangan, **Scan** (FAB), Perlu diganti, Pengaturan. Tab aktif berwarna `--primary` dengan ikon solid dan label. Ikon dan label wajib ada (warna bukan satu-satunya pembeda).
- Bayangan: `shadow-float` (kartu aksi cepat), `shadow-card` (receipt), `shadow-cta` (tombol utama). Di dark mode bayangan hitam lebih pekat dan elemen tetap memakai border.
- Gerak: easing `ease-soft` (`cubic-bezier(.2,.8,.2,1)`), durasi 150 ms (tekan, skala .95), 350 ms (transisi), 700 ms (kartu masuk). Semua mati bila `prefers-reduced-motion`.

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

Status: **ada** berarti sudah dibuat di `apps/web/src/components/` (D-040 tahap 3) dan bisa dilihat di katalog dev `/desain` (tidak tersedia di build produksi). **rencana** berarti belum ada.

| Komponen | Status | Catatan |
|---|---|---|
| Button | ada | `buttonPrimaryClass` (gradient ungu, bayangan) dan `buttonSecondaryClass` di `ui/form.tsx`, `SubmitButton`; tinggi 56 (minimal 48). Varian destruktif ada di `DeleteButton` |
| IconButton, IconLink | ada | 48px, varian `plain` dan `glass` (di atas hero), label wajib |
| Input, Field, ChoiceGroup | ada | Input tinggi 56, radius 20, fokus ring ungu 4px |
| AmountInput | ada | `MoneyInput` (teks berformat) dan `Keypad` + `AmountDisplay` (3x4, logika di `lib/keypad.ts`) |
| HeroHeader, HeroSheet | ada | Gradient ungu, judul tengah, tombol kembali kaca; sheet putih bersudut atas 32 menimpa hero |
| PageHeader | ada | Judul polos dengan tombol kembali dan slot aksi opsional |
| BottomNav | ada | Bar menempel dengan lekukan dan FAB Scan di tengah, tab aktif memakai pil lembut, ikon tebal, dan label tebal |
| QuickActions, Card, Tile, StatCard, LinkRows | ada | Kartu aksi cepat melayang, kartu dasar (nada pastel opsional), kartu KPI dengan lingkaran dekoratif, daftar menu berikon dengan chevron |
| Segmented | ada | Pil bergeser 300 ms, semantik radio |
| BottomSheet | ada | Escape dan latar menutup, scroll terkunci, fokus kembali ke pemicu. `InstitutionPicker` menyusul dipindah ke komponen ini |
| Toast | ada | `ToastProvider` + `useToast`, wilayah live polite, hilang 3 detik. Terpasang di layout (main) |
| EmptyState, ErrorState, Skeleton, PageLoading, PageError | ada | Lihat bagian 7. `PageLoading` untuk loading.tsx, `PageError` untuk error.tsx |
| CountUp | ada | Angka hero menghitung naik (GSAP), nilai akhir tetap terbaca pembaca layar, mati untuk reduced motion |
| BarChart, LineChart | ada | SVG tanpa library; tiap grup atau titik bisa difokus dan menampilkan jumlah penuh. Geometri di `lib/charts.ts` |
| Ikon | ada | `lucide-react`, stroke 1,8 (aktif 2,4). Tidak membuat set ikon sendiri |
| TransactionCard | rencana | Merchant, kategori, akun, nominal berwarna, badge piutang, ikon tempat bila tertaut |
| PlaceCard | rencana | Nama, kategori, status chip, jarak, skor rata-rata, biaya rata-rata |
| Chip/Tag | rencana | Pilihan tunggal atau jamak, tinggi 36px |
| ParameterRating | rencana | Baris parameter dengan skor 1 sampai 5 (tap bintang/titik), bobot terlihat |
| QuickPick | rencana | Grup tombol besar untuk "Dibayar pakai dana siapa?" dan "Ini buat siapa?" |
| ItemRow, PartyDot, OwedSummary | rencana | Penanda pemilik A/X/B, ringkasan net per pihak |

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
- Navigasi bawah (BottomNav), aksi utama dalam jangkauan jempol. FAB Scan menjadi bagian dari BottomNav di tengah.
- Kontras teks minimal 4,5:1, teks besar 3:1. Ukuran teks isi 16px, hormati pengaturan ukuran font sistem.
- Satu tangan: sheet dari bawah, bukan modal tengah.
- Safe area (notch) dengan `env(safe-area-inset-*)`.
- Gerakan dikurangi bila `prefers-reduced-motion`.
- Target performa: interaksi terasa instan; skeleton, bukan spinner penuh layar.

## 9. Referensi visual dari pemilik

### 9a. Basis aktif: E-Wallet (D-040)

Berkas `design-reference/E-Wallet Mobile App_ Mockup & Spesifikasi/index.html` (mockup interaktif 375x812 beserta panel spesifikasi) adalah basis design system. Pemetaan ke Jejak:

| Referensi | Layar Jejak |
|---|---|
| Home: hero gradient, saldo besar, kartu aksi cepat | `/keuangan`: saldo total dan aksi cepat (Catat, Scan, Transfer, Riwayat) |
| Grid kategori dan carousel promo | Pintasan kategori atau tempat, dan kartu insight (sisa budget, Perlu diganti) |
| Statistic: bar chart, dropdown rentang, dua kartu KPI | Laporan: pemasukan vs pengeluaran, Minggu, Bulan, Tahun |
| Contact dan search | Pemilih akun, institusi, dan pihak |
| Send Money dengan keypad | Input nominal transaksi |
| Receipt dengan animasi centang | Layar transaksi tersimpan |
| App B: carousel kartu dan segmented control | Carousel akun dan dompet, filter rentang dan status |

Yang berbeda dari referensi dan sengaja: font Inter saja, area tap 48 (bukan 44), abu teks digelapkan untuk AA, mata uang Rupiah integer, layout responsif (bukan posisi absolut), dan state kosong, loading, dan error yang tidak ada di referensi dirancang dengan gaya yang sama.

### 9b. Referensi lama (Arah D, tidak lagi aktif)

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
