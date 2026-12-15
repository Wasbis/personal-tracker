# 12 Modul Kesehatan (HLT)

Status: Draft. Modul tambahan, **pasca MVP** (dikerjakan setelah rilis pribadi bulan 1). Tidak mengubah scope MVP di [01-PRD.md](01-PRD.md). Rujukan: [02-DATA-MODEL.md](02-DATA-MODEL.md), [09-DECISIONS.md](09-DECISIONS.md) (D-023), [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md).

## 1. Tujuan

Mencatat gym, makan, tidur, kopi, dan berat badan dengan input secepat mungkin, lalu menyatukannya dengan data tempat dan uang yang sudah ada. Nilai akhirnya adalah **analisis pola hidup**: kebiasaan apa yang berjalan bersamaan dengan naik turunnya berat badan, tenaga, dan konsistensi latihan.

Prinsip khusus modul ini:

1. **Kumpulkan data dulu, analisis belakangan.** Tahap 1 hanya mencatat dan menampilkan. Analisis pola baru dibangun setelah data cukup (bagian 8).
2. **Input bebas untuk makan.** Tidak ada database makanan dan tidak ada hitungan kalori di tahap 1. Pengguna menulis apa yang dimakan.
3. **Tidak menghukum.** Bahasa selalu suportif. Hari yang terlewat bukan kegagalan.
4. **Informatif, bukan medis.** Aplikasi tidak memberi diagnosis atau nasihat medis. Angka acuan hanya kisaran umum yang bisa diubah pengguna.
5. **Satu cerita dengan modul lain.** Nongkrong dan pengeluaran diambil dari kunjungan dan transaksi yang sudah ada, bukan dicatat dua kali.

## 2. Cakupan per tahap

| Tahap | Isi | Waktu |
|---|---|---|
| **Tahap 1: Catat** | Berat dan target, gym (library, template, log set, rest timer), aktivitas non-gym, log makan bebas, log tidur manual, log kopi, timeline harian, ringkasan mingguan deskriptif | Setelah MVP (bulan 2) |
| **Tahap 2: Pola** | Analisis pola hidup (korelasi tidur, kopi, makan, nongkrong dengan berat dan performa), tombol Tidur dan Bangun, target kalori dan protein, progressive overload otomatis | Setelah data terkumpul |
| **Tahap 3: Lanjutan** | Foto progress privat, makro lengkap, database makanan yang tumbuh dari pemakaian, weekly review otomatis | Belakangan |

Di luar lingkup modul ini: recovery atau proteksi cedera, saran medis, integrasi jam tangan, app native.

## 3. Tujuan (goal) dan rekomendasi

Pengguna memilih satu tujuan aktif. Daftar di bawah adalah rekomendasi bawaan. Semua angka adalah **kisaran umum** untuk orang dewasa sehat, bukan resep, dan bisa diubah pengguna. Aplikasi menampilkan catatan bahwa kondisi medis atau kehamilan perlu konsultasi tenaga kesehatan.

| Tujuan | Arah berat | Laju perubahan umum | Protein (kisaran umum) | Latihan | Indikator yang dipantau |
|---|---|---|---|---|---|
| Turunkan lemak | Turun | Sekitar 0,5 sampai 1 persen berat badan per minggu | 1,6 sampai 2,2 g per kg | Strength 3x per minggu untuk menjaga otot, ditambah aktivitas ringan | Tren berat 7 hari, lingkar pinggang |
| Tambah massa otot | Naik pelan | Sekitar 0,25 sampai 0,5 persen per minggu | 1,6 sampai 2,2 g per kg | Strength 3 sampai 5x, progressive overload | Tren berat, PR dan volume per otot |
| Rekomposisi | Relatif stabil | Mendekati nol | 1,8 sampai 2,2 g per kg | Strength 3 sampai 4x, fokus naik beban | Lingkar pinggang, kekuatan, foto (tahap 3) |
| Jaga berat badan | Stabil | Dalam kisaran sempit | Menyesuaikan | Bebas, target hari aktif | Tren berat dalam rentang |
| Naik berat badan sehat | Naik | Sekitar 0,25 sampai 0,5 persen per minggu | 1,4 sampai 2,0 g per kg | Strength 3x untuk mengarahkan kenaikan ke otot | Tren berat, kekuatan |
| Kekuatan (performa) | Bebas | Tidak menjadi fokus | 1,6 sampai 2,0 g per kg | Strength 3 sampai 4x, fokus PR | PR per gerakan |
| Konsistensi (kebiasaan) | Tidak ada target | Tidak ada | Tidak ada | Target hari aktif per minggu | Hari aktif, streak sesi |

Yang aktif di tahap 1 untuk setiap tujuan: target sesi per minggu, label tujuan, dan pembacaan tren berat terhadap arah tujuan. Kolom kalori dan protein baru dipakai di tahap 2.

## 4. Entitas

Mengikuti konvensi [02-DATA-MODEL.md](02-DATA-MODEL.md) bagian 1: UUID, `timestamptz` UTC, `created_at`, `updated_at`, soft delete pada tabel utama, enum sebagai `text` dengan CHECK. Besaran tubuh dan beban memakai `numeric` (bukan float). Aturan "uang bukan float" tetap berlaku untuk kolom uang.

| Entitas | Tahap | Keterangan |
|---|---|---|
| health_goal | 1 | Tujuan aktif, berat awal, berat target (opsional), tanggal target (opsional), target sesi per minggu |
| weigh_in | 1 | Berat badan, lemak tubuh dan lingkar pinggang (opsional), catatan |
| exercise | 1 | Library gerakan milik pengguna, grup otot, tipe beban |
| workout_template, workout_template_exercise | 1 | Template sesi dan gerakan di dalamnya (target set dan rep) |
| workout_session | 1 | Satu sesi gym, template opsional, tempat opsional, transaksi opsional |
| set_log | 1 | Beban, rep, RPE opsional, penanda pemanasan |
| activity_log | 1 | Aktivitas non-gym: jenis, durasi, intensitas |
| meal_log, meal_tag | 1 | Log makan bebas dengan tag dan perasaan sesudahnya |
| sleep_log | 1 | Jam tidur dan bangun, kualitas opsional |
| caffeine_log, caffeine_preset | 1 | Log minuman berkafein, tautan opsional ke kunjungan atau transaksi |
| health_insight | 2 | Hasil analisis pola yang disimpan |

```mermaid
erDiagram
    HEALTH_GOAL ||--o{ WEIGH_IN : tracked_by
    EXERCISE ||--o{ WORKOUT_TEMPLATE_EXERCISE : used_in
    WORKOUT_TEMPLATE ||--o{ WORKOUT_TEMPLATE_EXERCISE : contains
    WORKOUT_TEMPLATE ||--o{ WORKOUT_SESSION : based_on
    WORKOUT_SESSION ||--o{ SET_LOG : has
    EXERCISE ||--o{ SET_LOG : performed
    PLACE |o--o{ WORKOUT_SESSION : held_at
    TRANSACTION |o--o{ WORKOUT_SESSION : paid_by
    MEAL_LOG ||--o{ MEAL_TAG : tagged
    TRANSACTION |o--o{ MEAL_LOG : paid_by
    VISIT |o--o{ MEAL_LOG : during
    VISIT |o--o{ CAFFEINE_LOG : during
    TRANSACTION |o--o{ CAFFEINE_LOG : paid_by
    CAFFEINE_PRESET ||--o{ CAFFEINE_LOG : default_for

    HEALTH_GOAL {
        uuid id PK
        text goal_type "cut lean_bulk recomp maintain gain strength habit"
        date started_on
        numeric start_weight_kg
        numeric target_weight_kg
        date target_date
        int weekly_session_target
        boolean active
    }
    WEIGH_IN {
        uuid id PK
        timestamptz occurred_at
        numeric weight_kg
        numeric body_fat_pct
        numeric waist_cm
        text note
    }
    EXERCISE {
        uuid id PK
        text name
        text muscle_group
        text load_type "barbell dumbbell machine bodyweight cable"
        boolean archived
    }
    WORKOUT_SESSION {
        uuid id PK
        timestamptz started_at
        timestamptz ended_at
        uuid template_id FK
        uuid place_id FK
        uuid transaction_id FK
        int perceived_effort "1 to 5"
        text note
    }
    SET_LOG {
        uuid id PK
        uuid session_id FK
        uuid exercise_id FK
        int set_no
        numeric weight_kg
        int reps
        numeric rpe
        boolean is_warmup
    }
    ACTIVITY_LOG {
        uuid id PK
        timestamptz occurred_at
        text kind "badminton walk run cycle swim other"
        int duration_min
        int intensity "1 to 3"
        uuid place_id FK
        uuid transaction_id FK
    }
    MEAL_LOG {
        uuid id PK
        timestamptz occurred_at
        text meal_type "breakfast lunch dinner snack drink other"
        text description
        text feeling "tired normal energetic bloated sleepy"
        uuid visit_id FK
        uuid transaction_id FK
    }
    SLEEP_LOG {
        uuid id PK
        timestamptz sleep_at
        timestamptz wake_at
        timestamptz target_wake_at
        int quality "1 to 5"
        text source "manual button"
    }
    CAFFEINE_LOG {
        uuid id PK
        timestamptz occurred_at
        text drink_type
        int size_ml
        int caffeine_mg_estimate
        uuid visit_id FK
        uuid transaction_id FK
    }
```

Catatan desain:

- `sleep_log.wake_at` boleh kosong. Pencatatan manual mengisi semuanya sekaligus. Tombol Tidur dan Bangun di tahap 2 cukup membuat baris dengan `sleep_at` dan `target_wake_at`, lalu mengisi `wake_at` saat Bangun ditekan. Tidak perlu migrasi.
- `meal_log.description` adalah teks bebas ("nasi goreng + es teh", "gorengan 3"). `meal_tag` adalah tag bebas dengan saran dari tag yang pernah dipakai, supaya pola bisa dikelompokkan nanti tanpa database makanan.
- `meal_log.feeling` opsional dan hanya satu tap. Ini bahan analisis "makan ini membuat lemas atau berenergi".
- Tautan ke `visit`, `transaction`, dan `place` semuanya nullable. Tiap bagian modul tetap berdiri sendiri.
- `caffeine_preset` berisi minuman umum dengan perkiraan kafein kasar yang bisa diedit (Q-019).
- Nongkrong tidak punya tabel baru. Data jam, teman, dan tempat diambil dari `visit` dan `visit_companion`.

## 5. Aturan bisnis

- **H1.** Semua waktu disimpan UTC. "Hari" untuk ringkasan dan analisis adalah hari kalender Asia/Jakarta, dihitung saat query, bukan disimpan.
- **H2.** Tren berat adalah rata-rata bergerak 7 hari dari `weigh_in`. Satu timbangan tidak dipakai untuk menyimpulkan apa pun.
- **H3.** Hari aktif adalah hari dengan minimal satu `workout_session` atau `activity_log` berdurasi minimal 20 menit. Aktivitas non-gym dihitung sah, setara sesi gym untuk target hari aktif.
- **H4.** Prefill set: sesi baru dengan gerakan yang sama mengisi beban dan rep dari sesi terakhir untuk gerakan itu. PR dihitung per gerakan dari beban tertinggi pada rep tertentu atau estimasi 1RM.
- **H5.** Estimasi 1RM memakai satu rumus tetap (Epley) dan hanya dipakai untuk perbandingan antar sesi, bukan klaim kemampuan.
- **H6.** Log makan tidak pernah menghitung kalori di tahap 1. Tidak ada angka kalori yang ditampilkan.
- **H7.** Hari "lengkap" untuk keperluan analisis: ada minimal satu `meal_log` dan satu `sleep_log` yang menutupi hari itu. Hari tidak lengkap tetap tampil di timeline tetapi tidak dihitung dalam analisis.
- **H8.** Perubahan tujuan aktif tidak mengubah riwayat. Satu `health_goal` aktif pada satu waktu.

## 6. Timeline harian dan ringkasan

Inilah wujud "satu cerita" di tahap 1, sekaligus fondasi analisis tahap 2.

- **Timeline harian:** garis waktu satu hari yang menampilkan bangun dan tidur, makan, kopi, sesi gym atau aktivitas, kunjungan dan nongkrong, serta pengeluaran besar. Diurutkan menurut `occurred_at`.
- **View data harian** (`v_health_day`): satu baris per hari Asia/Jakarta dengan berat terakhir, jumlah makan, jam kopi terakhir, jumlah kopi, jam tidur dan bangun, durasi tidur, sesi atau aktivitas, jumlah kunjungan, dan total pengeluaran nongkrong. Tahap 2 membaca dari view ini.
- **Ringkasan mingguan deskriptif:** hari aktif, jumlah sesi, tren berat, rata-rata durasi tidur, jumlah kopi, jumlah nongkrong. Hanya angka, tanpa penilaian.
- **Slot "Hari ini"** di Home: sesi berikutnya, status tidur semalam, dan ajakan mencatat makan.

## 7. Layar utama (tahap 1)

| Layar | Isi singkat |
|---|---|
| Kesehatan (hub) | Tujuan aktif, tren berat, hari aktif minggu ini, tombol catat cepat |
| Sesi gym | Pilih template atau mulai bebas, daftar gerakan, input set kurang dari 3 tap, rest timer, prefill |
| Library dan template | Tambah gerakan, susun template, salin sesi terakhir, titik awal bawaan (bagian 7.1) |
| Catat makan | Satu kolom teks, pilih jenis makan, tag, perasaan opsional, foto opsional |
| Catat tidur | Jam tidur dan bangun, kualitas opsional |
| Catat kopi | Pilih preset satu tap, tautan ke kunjungan bila ada |
| Berat dan target | Timbang, grafik tren, tujuan dan target |
| Timeline harian | Bagian 6 |

Setiap layar punya state kosong, memuat, dan gagal, serta mengikuti [04-DESIGN-SYSTEM.md](04-DESIGN-SYSTEM.md).

### 7.1 Titik awal template gym

Pengguna belum punya program. Aplikasi menawarkan kerangka yang bisa dipilih lalu diedit, bukan program yang dipaksakan:

- **Full body 3x per minggu:** cocok untuk pemula atau waktu terbatas.
- **Upper dan Lower 4x per minggu:** menengah.
- **Push, Pull, Legs (3 sampai 6x per minggu):** menengah ke atas.

Isi gerakan awal berupa daftar umum yang bisa diubah. Pengguna juga boleh mulai sesi bebas tanpa template.

## 8. Analisis pola (tahap 2)

Syarat data sebelum insight ditampilkan: minimal 4 minggu data dan minimal 70 persen hari berstatus lengkap (H7). Di bawah itu, tampilkan pesan "data belum cukup" dan jumlah hari yang kurang.

Contoh pola yang akan dicari (semua bersifat korelasi, bukan sebab):

- Jam kopi terakhir dan durasi atau jam tidur malam itu.
- Durasi tidur dan performa sesi gym berikutnya (volume, RPE).
- Jenis atau tag makan dan perasaan sesudahnya (lemas, berenergi, begah).
- Jenis atau tag makan yang sering muncul pada minggu berat naik atau turun.
- Hari nongkrong malam dan jam tidur atau hari aktif berikutnya.

Aturan penyajian: bahasa netral dan suportif, tampilkan jumlah sampel, dan jelaskan bahwa ini data satu orang sehingga hanya indikasi. Tidak ada kalimat yang menyalahkan atau memberi diagnosis.

## 9. Privasi

- Data berat, makan, tidur, dan foto bersifat sensitif. Tidak dikirim ke layanan pihak ketiga. Tidak ada analisis berbasis cloud.
- Foto (makanan atau progress) memakai `attachment` yang sudah ada, EXIF dihapus, hanya dilayani lewat URL bertanda tangan berumur pendek.
- Semua tabel modul ikut backup terenkripsi dan export JSON/CSV penuh (lihat [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md)).

## 10. Hal yang belum diputuskan

- Posisi navigasi: BottomNav saat ini lima tab. Modul ini diakses lewat Home dan halaman hub, keputusan final saat task H-09.
- Isi preset kafein dan daftar gerakan awal.
- Tombol Tidur dan Bangun: PWA tidak bisa menjamin alarm di latar belakang, jadi tahap 2 dimulai sebagai pencatat dan pengingat (Q-017).
- Idempotency: UUID primary key buatan client sudah cukup sebagai kunci (Q-018, D-024), tidak perlu kolom `client_id`. Antrean offline tetap penting untuk log set di gym dengan sinyal buruk.
