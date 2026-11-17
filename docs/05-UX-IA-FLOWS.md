# 05 UX, IA, dan Flows

Status: Draft. Rujukan: [04-DESIGN-SYSTEM.md](04-DESIGN-SYSTEM.md), [01-PRD.md](01-PRD.md), [06-OCR-SPEC.md](06-OCR-SPEC.md).

## 1. Information architecture

Navigasi bawah, 5 tab (sesuai usulan awal; tidak ada alasan kuat untuk mengubahnya):

| Tab | Isi |
|---|---|
| Tempat | Daftar dan peta tempat, wishlist, detail tempat, visit log, review |
| Keuangan | Dashboard dasar, daftar transaksi, akun, budget, kategori |
| Scan (tengah, menonjol) | Unggah atau foto struk, antrean scan, layar konfirmasi |
| Perlu diganti | Piutang per pihak, pelunasan, cocokkan bukti transfer |
| Pengaturan | Titik asal, parameter review dan bobot, pihak, aturan merchant, tampilan, backup dan export, keamanan |

Catatan: "Perlu diganti" mendapat tab sendiri karena inilah pembeda utama aplikasi dan sering dibuka setelah transaksi bersama. Badge angka di tab menunjukkan jumlah piutang pending.

```mermaid
flowchart TD
    NAV[Bottom nav] --> T[Tempat]
    NAV --> K[Keuangan]
    NAV --> S[Scan]
    NAV --> R[Perlu diganti]
    NAV --> P[Pengaturan]
    T --> TL[Daftar dan peta] --> TD[Detail tempat] --> VL[Visit log] --> RV[Review]
    T --> WL[Wishlist]
    K --> DB[Dashboard] 
    K --> TX[Transaksi] --> TXD[Detail transaksi]
    K --> AC[Akun]
    K --> BG[Budget]
    S --> UP[Unggah] --> CF[Konfirmasi]
    R --> RL[Daftar piutang] --> SET[Pelunasan] 
    R --> PR[Bukti transfer]
    P --> OP[Titik asal]
    P --> RP[Parameter review]
    P --> BK[Backup dan export]
```

## 2. User flows

### Scan, konfirmasi, simpan

```mermaid
flowchart TD
    A[Tap Scan] --> B[Pilih foto atau kamera]
    B --> C[Upload]
    C --> D{OCR berhasil?}
    D -->|Tidak| E[Form manual, gambar terlampir]
    D -->|Ya| F[Validasi + cek duplikat + default pintar]
    F --> G{Duplikat definite?}
    G -->|Ya| H[Banner merah: buang atau tetap simpan]
    G -->|Tidak| I[Layar konfirmasi]
    H -->|Tetap simpan| I
    H -->|Buang| Z[Selesai tanpa simpan]
    E --> I
    I --> J[QuickPick: dana siapa]
    J --> K[QuickPick: buat siapa]
    K --> L{Pecah per item?}
    L -->|Ya| M[Tandai pemilik tiap item]
    L -->|Tidak| N[Cek field highlight]
    M --> N
    N --> O[Opsional: tautkan ke tempat atau kunjungan]
    O --> P[Simpan]
    P --> Q[Transaksi + ledger + piutang + update merchant_rule]
```

### Catat kunjungan

```mermaid
flowchart TD
    A[Tap tambah kunjungan] --> B[Pilih tempat atau buat baru]
    B --> C[Tanggal, jam, tujuan, teman]
    C --> D[Foto, menu, catatan]
    D --> E{Buat transaksi?}
    E -->|Scan struk| F[Alur scan, tautkan ke visit]
    E -->|Manual| G[Sheet: nominal, akun, dana siapa, buat siapa]
    E -->|Nanti| H[Simpan tanpa biaya]
    F --> I[Simpan visit]
    G --> I
    H --> I
    I --> J{Isi review sekarang?}
    J -->|Ya| K[Skor parameter, pro dan kontra, cocok buat]
    J -->|Tidak| L[Selesai]
    K --> L
    L --> M[Status tempat menjadi visited, atau revisit bila ditandai]
```

### Pelunasan piutang (satuan dan massal)

```mermaid
flowchart TD
    A[Buka Perlu diganti] --> B[Lihat net per pihak]
    B --> C{Satuan atau massal?}
    C -->|Satuan| D[Tap piutang]
    C -->|Massal| E[Centang beberapa piutang pasangan sama]
    D --> F[Tandai sudah diganti]
    E --> F
    F --> G[Pilih akun asal dan tujuan, nominal default sama dengan net]
    G --> H{Nominal sama dengan total?}
    H -->|Ya| I[Semua settled]
    H -->|Kurang| J[Alokasi terlama dulu, terakhir partial]
    I --> K[Buat transaksi transfer settlement]
    J --> K
    K --> L[Update status piutang dan transaksi sumber]
```

### Pencocokan bukti transfer penggantian

```mermaid
flowchart TD
    A[Tap Unggah bukti transfer] --> B[OCR: nominal, tanggal, penerima]
    B --> C[Cari kombinasi piutang pending yang jumlahnya sama]
    C --> D{Ada kecocokan?}
    D -->|Satu kombinasi| E[Sarankan piutang yang lunas]
    D -->|Beberapa| F[Tampilkan kandidat berurutan terlama]
    D -->|Tidak ada| G[Tawarkan pelunasan sebagian atau pilih manual]
    E --> H[User konfirmasi]
    F --> H
    G --> H
    H --> I[Buat transfer settlement dengan bukti terlampir]
```

## 3. Wireframe teks layar kunci

### Konfirmasi scan

```
+----------------------------------+
| < Konfirmasi scan        [Gambar]|
+----------------------------------+
| ! Mungkin duplikat: Kopi Tujuh   |
|   Rp 87.500, kemarin 14:30       |
|   [Buang]        [Tetap simpan]  |
+----------------------------------+
| Dibayar pakai dana siapa?        |
| [ Abid* ] [ X ] [ Dana Bersama ] |
|   (* dari kebiasaan)             |
| Ini buat siapa?                  |
| [Bersama*][Pribadi Abid]         |
| [Pribadi X][Pecah per item]      |
+----------------------------------+
| Merchant  Kopi Tujuh        0.93 |
| Tanggal   10 Nov 2026 14:32 0.88 |
| ! Total   Rp 87.500         0.62 |  <- highlight
| Akun      GoPay Abid (otomatis)  |
| Kategori  Nongkrong (kebiasaan)  |
| Tempat    [Kopi Tujuh Sudirman]  |
+----------------------------------+
| Item (2)                         |
| Es kopi susu x2    70.000   [B]  |
| Croissant          17.500   [A]  |
+----------------------------------+
| Perlu diganti: Rp 0              |
| [        Simpan  Rp 87.500     ] |
+----------------------------------+
```

### Perlu diganti

```
+----------------------------------+
| Perlu diganti                    |
+----------------------------------+
| Net                              |
|  Dana Bersama -> Abid  Rp 200.000|
|  Abid -> Dana Bersama  Rp 250.000|
|  Net: Abid bayar Rp 50.000       |
+----------------------------------+
| Abid menunggu (Rp 431.000)       |
| [ ] 10 Nov Kopi Tujuh   231.000  |
| [ ] 9 Nov  Resto Padi   200.000  |
| X menunggu (Rp 150.000)          |
| [ ] 8 Nov  Bensin       150.000  |
+----------------------------------+
| [Unggah bukti transfer]          |
| [Tandai sudah diganti (2)]       |
+----------------------------------+
```

### Visit log (form)

```
+----------------------------------+
| Catat kunjungan                  |
| Tempat   [ Kopi Tujuh Sudirman v]|
| Kapan    [10 Nov 2026] [14:32]   |
| Tujuan   (nongkrong)(kerja)(date)|
|          (meeting)(olahraga)     |
| Bareng   (X) (+ teman)           |
| Foto     [+][img][img]           |
| Menu     [Es kopi susu, croissant]|
| Catatan  [.....................]  |
| Biaya    [ Rp 87.500 ] [Scan]    |
|   [x] Buat transaksi             |
|   Akun [GoPay Abid] Dana [Abid]  |
|   Buat [Bersama]                 |
| [ Simpan ]   [ Simpan + Review ] |
+----------------------------------+
```

### Detail tempat

```
+----------------------------------+
| < Kopi Tujuh Sudirman  [visited] |
| Cafe | outdoor | ada colokan     |
| 2,4 km dari Rumah | 7 mnt Kantor |
| [Buka Maps]                      |
+----------------------------------+
| Skor rata-rata 4,3  (3 kunjungan)|
| Abid 4,5 | X 4,0                 |
| Biaya rata-rata/kunjungan 92 rb  |
| Worth it: 4,3 / Rp 92 rb         |
+----------------------------------+
| Kunjungan                        |
| 10 Nov  kerja   Rp 87.500  4,5   |
| 2 Nov   date    Rp 130.000 4,0   |
+----------------------------------+
| Foto  [img][img][img]            |
| [ + Catat kunjungan ]            |
+----------------------------------+
```

### Dashboard dasar

```
+----------------------------------+
| November 2026                    |
| Saldo total        Rp 12,4 jt    |
| Pengeluaran        Rp 3,2 jt     |
| Pemasukan          Rp 8,0 jt     |
+----------------------------------+
| Budget total  [=======---] 68%   |
| Sisa Rp 1,6 jt, Rp 80 rb/hari    |
| Nongkrong     [=========-] 92% ! |
+----------------------------------+
| Perlu diganti: Rp 431 rb | Net   |
+----------------------------------+
| Tempat bulan ini: 6 | Rp 540 rb  |
| Termahal: Resto Padi Rp 210 rb   |
| Favorit: Kopi Tujuh              |
+----------------------------------+
| [grafik cash flow 30 hari]       |
+----------------------------------+
```
