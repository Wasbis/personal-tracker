# 14 Daftar Institusi Keuangan

Status: Draft untuk ditinjau Abid. Daftar bank dan dompet digital yang bisa dipilih saat membuat akun dan saat mengelompokkan jenis struk atau screenshot (W1-06, M2). Nama dan status berdasarkan pengetahuan umum per akhir 2026, **belum diverifikasi satu per satu ke OJK atau situs resmi**. Kolom Catatan menandai yang paling mungkin berubah (rebranding, merger).

Id adalah slug untuk nama file logo (`apps/web/public/logos/<id>.png`) dan, bila disetujui, kunci di database.

## Kategori utama

Selain jenis, setiap institusi punya **kategori** yang diturunkan otomatis oleh database dari jenisnya (kolom `institution.category`, tidak bisa tidak sinkron):

| Kategori | Jenis yang termasuk |
|---|---|
| Bank | bank_konvensional, bank_syariah, bank_daerah, bank_digital |
| Pembayaran digital | dompet_digital, paylater |

Bank digital seperti Jago dan SeaBank tetap berkategori Bank, karena berizin bank. GoPay, DANA, dan OVO adalah uang elektronik, bukan bank.

## Ringkasan jenis

| Jenis | Arti | Contoh |
|---|---|---|
| `bank_konvensional` | Bank umum konvensional, cabang dan ATM | BRI, BCA, Mandiri |
| `bank_syariah` | Bank umum syariah | BSI, Muamalat |
| `bank_daerah` | Bank pembangunan daerah (BPD) | Bank DKI, BJB |
| `bank_digital` | Bank berbasis aplikasi, tanpa atau sedikit cabang | Jago, SeaBank, Superbank |
| `dompet_digital` | Uang elektronik, bukan bank | GoPay, DANA, OVO |
| `paylater` | Cicilan atau kredit digital (dihitung seperti kartu kredit) | GoPayLater, ShopeePayLater |
| `tunai` | Uang tunai | Dompet fisik |

## Bank konvensional

| Id | Nama | Catatan |
|---|---|---|
| bri | Bank Rakyat Indonesia (BRI) | BUMN, aplikasi BRImo |
| mandiri | Bank Mandiri | BUMN, aplikasi Livin' |
| bni | Bank Negara Indonesia (BNI) | BUMN, aplikasi wondr |
| btn | Bank Tabungan Negara (BTN) | BUMN |
| bca | Bank Central Asia (BCA) | aplikasi myBCA dan m-BCA |
| cimb | CIMB Niaga | aplikasi OCTO |
| danamon | Bank Danamon | aplikasi D-Bank PRO |
| permata | Bank Permata | aplikasi PermataMobile X |
| maybank | Maybank Indonesia | |
| ocbc | OCBC (dulu OCBC NISP) | cek nama merek terbaru |
| panin | Bank Panin | |
| uob | UOB Indonesia | aplikasi TMRW |
| mega | Bank Mega | |
| smbc | SMBC Indonesia (dulu BTPN) | induk dari Jenius |
| sinarmas | Bank Sinarmas | |
| kb | KB Bank (dulu KB Bukopin) | cek nama merek terbaru |
| mayapada | Bank Mayapada | |
| woori | Bank Woori Saudara | |

## Bank syariah

| Id | Nama | Catatan |
|---|---|---|
| bsi | Bank Syariah Indonesia (BSI) | hasil merger BRIS, BNIS, BSM |
| muamalat | Bank Muamalat | |
| bca-syariah | BCA Syariah | |
| btn-syariah | BTN Syariah | bisa menjadi unit BTN |
| mega-syariah | Bank Mega Syariah | |
| aladin | Bank Aladin Syariah | digital |

## Bank daerah

| Id | Nama | Catatan |
|---|---|---|
| bjb | Bank BJB | Jawa Barat dan Banten |
| dki | Bank DKI | Jakarta, aplikasi JakOne |
| jatim | Bank Jatim | |
| jateng | Bank Jateng | |
| nagari | Bank Nagari | Sumatera Barat |
| bpd-bali | Bank BPD Bali | |
| kaltimtara | Bank Kaltimtara | |
| sumut | Bank Sumut | |

Daftar BPD masih bisa bertambah, ada 25 lebih di Indonesia. Delapan di atas cukup sebagai awal.

## Bank digital

| Id | Nama | Catatan |
|---|---|---|
| jago | Bank Jago | aplikasi Jago |
| seabank | SeaBank | milik Sea Group (Shopee) |
| superbank | Superbank | |
| blu | blu by BCA Digital | |
| allo | Allo Bank | |
| neo | Bank Neo Commerce (neobank) | |
| jenius | Jenius | produk SMBC Indonesia, bukan bank terpisah |
| raya | Bank Raya | milik BRI |
| saqu | Saqu (Bank Sahabat Sampoerna) | |
| krom | Krom Bank | |
| motion | Motion Banking (MNC Bank) | |
| line-bank | LINE Bank | cek apakah masih beroperasi |
| tmrw | TMRW by UOB | |
| digibank | digibank by DBS | cek status layanan |
| hibank | Hibank | |

## Dompet digital

| Id | Nama | Catatan |
|---|---|---|
| gopay | GoPay | |
| ovo | OVO | |
| dana | DANA | |
| shopeepay | ShopeePay | |
| linkaja | LinkAja | |
| sakuku | Sakuku (BCA) | |
| isaku | i.saku | |
| doku | DOKU Wallet | opsional |
| astrapay | AstraPay | opsional |

## Paylater

| Id | Nama | Catatan |
|---|---|---|
| gopaylater | GoPayLater | |
| shopeepaylater | ShopeePayLater (SPayLater) | |
| kredivo | Kredivo | |
| akulaku | Akulaku | |
| traveloka-paylater | Traveloka PayLater | opsional |

## Pertanyaan terbuka

- Apakah semua dimasukkan, atau cukup yang Abid dan X pakai? Usul: tampilkan semuanya, tapi urutkan yang sering dipakai di atas.
- Haruskah bank dan dompet menjadi tabel database sendiri (`institution`, dipilih saat membuat akun), atau tetap teks bebas di nama akun? Ini perubahan skema, perlu keputusan di docs/09.
- Kartu kredit tidak dibuat per bank di sini: tipe akun `credit` tetap dan institusinya diambil dari daftar di atas.
