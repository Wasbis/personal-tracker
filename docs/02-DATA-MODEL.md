# 02 Data Model

Status: Draft. Dokumen ini adalah sumber kebenaran skema dan aturan bisnis. Perubahan butuh konfirmasi pemilik (lihat [AGENTS.md](../AGENTS.md)).

Rujukan: [01-PRD.md](01-PRD.md), [06-OCR-SPEC.md](06-OCR-SPEC.md), [09-DECISIONS.md](09-DECISIONS.md).

## 1. Konvensi

- Primary key: `uuid` (UUID v7, dibuat di client atau server; mendukung offline queue dan idempotensi).
- **Uang: `bigint` dalam Rupiah utuh** (tanpa sen). Tidak pernah float. Satuan terkecil Rupiah adalah 1 (ASUMSI Q-011, lihat [09-DECISIONS.md](09-DECISIONS.md)). Nama kolom uang berakhiran `_amount` atau `_price`.
- Waktu: `timestamptz` disimpan UTC, ditampilkan Asia/Jakarta. Tanggal murni (`date`) untuk hal seperti due date.
- Semua tabel punya `created_at`, `updated_at`. Tabel utama punya `deleted_at` (soft delete).
- Enum disimpan sebagai `text` dengan CHECK constraint.
- Identifier kode dalam bahasa Inggris.

## 2. Entitas dan penanda MVP

| Entitas | MVP | Keterangan |
|---|---|---|
| user | Ya | Satu baris pada fase awal |
| party | Ya | `abid`, `x`, `pool` |
| account | Ya | Termasuk akun virtual Dana Bersama dan akun sistem `external` |
| category | Ya | Hierarki dua level |
| transaction | Ya | Header |
| ledger_entry | Ya | Baris double-entry |
| transaction_item | Ya | Item struk, borne_by per item |
| reimbursement | Ya | Piutang antar party |
| reimbursement_settlement | Ya | Relasi banyak ke banyak ke transaksi pelunasan |
| merchant, merchant_rule | Ya | Aturan belajar dari koreksi |
| scan_job | Ya | Status, model, raw output, confidence |
| attachment | Ya | Foto struk, foto kunjungan |
| place, place_tag | Ya | |
| visit, visit_companion | Ya | Visit tertaut ke transaction |
| review, review_parameter, review_score | Ya | |
| origin_point | Ya | |
| budget | Ya | Per bulan per kategori |
| wishlist_plan | Ya (dasar) | Prioritas dan estimasi biaya; plan tanggal bisa menyusul |
| recurring_rule | Tidak | Bulan 2 |
| goal, goal_allocation | Tidak | Bulan 2 |
| asset_holding, asset_price | Tidak | Bulan 2 |
| debt_obligation, bill | Tidak | Bulan 2 (utang umum dan tagihan) |
| notification_rule | Tidak | Bulan 2 |
| health_goal, weigh_in | Tidak | Modul Kesehatan, pasca MVP (docs/12) |
| exercise, workout_template, workout_template_exercise, workout_session, set_log, activity_log | Tidak | Modul Kesehatan, pasca MVP (docs/12) |
| meal_log, meal_tag, sleep_log, caffeine_log, caffeine_preset | Tidak | Modul Kesehatan, pasca MVP (docs/12) |
| health_insight | Tidak | Modul Kesehatan tahap 2 (docs/12) |
| audit_log | Ya | Perubahan data keuangan |

## 3. ERD MVP

```mermaid
erDiagram
    USER ||--o{ PARTY : owns
    PARTY ||--o{ ACCOUNT : owns
    ACCOUNT ||--o{ LEDGER_ENTRY : has
    TRANSACTION ||--|{ LEDGER_ENTRY : balances
    TRANSACTION ||--o{ TRANSACTION_ITEM : contains
    CATEGORY ||--o{ TRANSACTION : classifies
    CATEGORY ||--o{ TRANSACTION_ITEM : classifies
    CATEGORY ||--o{ CATEGORY : parent
    MERCHANT ||--o{ TRANSACTION : at
    MERCHANT ||--o| MERCHANT_RULE : learned
    TRANSACTION ||--o{ REIMBURSEMENT : creates
    PARTY ||--o{ REIMBURSEMENT : creditor
    PARTY ||--o{ REIMBURSEMENT : debtor
    REIMBURSEMENT ||--o{ REIMBURSEMENT_SETTLEMENT : paid_by
    TRANSACTION ||--o{ REIMBURSEMENT_SETTLEMENT : settles
    SCAN_JOB ||--o| TRANSACTION : produces
    ATTACHMENT }o--|| SCAN_JOB : source
    PLACE ||--o{ PLACE_TAG : tagged
    PLACE ||--o{ VISIT : has
    VISIT |o--o| TRANSACTION : paid_by
    VISIT ||--o{ ATTACHMENT : photos
    VISIT ||--o| REVIEW : rated
    REVIEW ||--o{ REVIEW_SCORE : scores
    REVIEW_PARAMETER ||--o{ REVIEW_SCORE : measures
    ORIGIN_POINT ||--o{ PLACE : distance_to
    PLACE ||--o| WISHLIST_PLAN : planned
    CATEGORY ||--o{ BUDGET : limited
    MERCHANT ||--o{ PLACE : may_be

    USER {
        uuid id PK
        text email
        text password_hash
        text timezone
    }
    PARTY {
        uuid id PK
        text code "abid, x, pool"
        text name
        text kind "person or pool"
    }
    ACCOUNT {
        uuid id PK
        uuid owner_party_id FK
        text name
        text type "cash bank ewallet credit asset debt"
        boolean is_virtual
        boolean is_system
        bigint opening_balance
        boolean archived
    }
    TRANSACTION {
        uuid id PK
        text type "income expense transfer settlement opening adjustment"
        timestamptz occurred_at
        bigint total_amount
        uuid merchant_id FK
        uuid category_id FK
        uuid paid_from_account_id FK
        uuid funded_by_party_id FK
        text borne_by "shared personal_abid personal_x split"
        text reimbursement_status "none pending partial settled"
        text note
        uuid scan_job_id FK
        text source "manual quick scan import"
        timestamptz deleted_at
    }
    LEDGER_ENTRY {
        uuid id PK
        uuid transaction_id FK
        uuid account_id FK
        bigint amount "signed"
    }
    TRANSACTION_ITEM {
        uuid id PK
        uuid transaction_id FK
        text name
        int quantity
        bigint unit_price
        bigint line_amount
        uuid category_id FK
        text borne_by "shared personal_abid personal_x"
    }
    CATEGORY {
        uuid id PK
        uuid parent_id FK
        text name
        text kind "income or expense"
    }
    MERCHANT {
        uuid id PK
        text display_name
        text normalized_name
    }
    MERCHANT_RULE {
        uuid id PK
        uuid merchant_id FK
        uuid category_id FK
        uuid default_funded_by_party_id FK
        text default_borne_by
        int confirm_count
        int override_count
    }
    REIMBURSEMENT {
        uuid id PK
        uuid transaction_id FK
        uuid creditor_party_id FK
        uuid debtor_party_id FK
        bigint amount
        bigint settled_amount
        text status "pending partial settled void"
    }
    REIMBURSEMENT_SETTLEMENT {
        uuid id PK
        uuid reimbursement_id FK
        uuid settlement_transaction_id FK
        bigint applied_amount
    }
    SCAN_JOB {
        uuid id PK
        text status "queued running review saved failed discarded"
        text model_name
        text image_sha256
        text image_phash
        jsonb raw_output
        jsonb field_confidence
        int duration_ms
    }
    ATTACHMENT {
        uuid id PK
        text owner_type
        uuid owner_id
        text storage_path
        text mime
        text sha256
    }
    PLACE {
        uuid id PK
        text name
        text category
        text address
        numeric lat
        numeric lng
        text maps_url
        text opening_hours
        int price_min
        int price_max
        text status "wishlist visited revisit blacklist"
        text reason
        text source_recommendation
    }
    PLACE_TAG {
        uuid id PK
        uuid place_id FK
        text tag
    }
    VISIT {
        uuid id PK
        uuid place_id FK
        timestamptz visited_at
        text purpose "hangout work date meeting sport"
        text note
        text menu_ordered
        uuid transaction_id FK
    }
    REVIEW {
        uuid id PK
        uuid visit_id FK
        text reviewer_party_code "abid or x"
        numeric weighted_score
        text pros
        text cons
        text suitable_for
    }
    REVIEW_PARAMETER {
        uuid id PK
        text name
        numeric weight
        int sort_order
        boolean active
    }
    REVIEW_SCORE {
        uuid id PK
        uuid review_id FK
        uuid parameter_id FK
        int score "1 to 5"
    }
    ORIGIN_POINT {
        uuid id PK
        text name
        numeric lat
        numeric lng
    }
    WISHLIST_PLAN {
        uuid id PK
        uuid place_id FK
        int priority
        bigint estimated_cost
        date planned_date
    }
    BUDGET {
        uuid id PK
        uuid category_id FK
        date month
        bigint amount
    }
```

Catatan relasi: `visit_companion` (visit_id, party_id atau nama teks) dan `audit_log` tidak digambar demi keterbacaan. `merchant` terhubung opsional ke `place` lewat `place.merchant_id` agar scan bisa menaut ke tempat.

## 4. ERD ekstensi (setelah MVP)

```mermaid
erDiagram
    ACCOUNT ||--o{ ASSET_HOLDING : holds
    ASSET_HOLDING ||--o{ ASSET_PRICE : valued
    GOAL ||--o{ GOAL_ALLOCATION : funded
    ACCOUNT ||--o{ GOAL_ALLOCATION : from
    ACCOUNT ||--o{ DEBT_OBLIGATION : liability
    PARTY ||--o{ DEBT_OBLIGATION : counterparty
    BILL ||--o{ TRANSACTION : paid_by
    RECURRING_RULE ||--o{ TRANSACTION : generates
    USER ||--o{ NOTIFICATION_RULE : configures
    USER ||--o{ PARTY : may_link
    ASSET_HOLDING {
        uuid id PK
        uuid account_id FK
        text asset_type "gold fund stock savings"
        numeric quantity
        bigint cost_basis
    }
    ASSET_PRICE {
        uuid id PK
        uuid holding_id FK
        date price_date
        bigint unit_price
    }
    GOAL {
        uuid id PK
        text name
        bigint target_amount
        date due_date
    }
    GOAL_ALLOCATION {
        uuid id PK
        uuid goal_id FK
        uuid account_id FK
        bigint amount
    }
    DEBT_OBLIGATION {
        uuid id PK
        uuid account_id FK
        uuid party_id FK
        bigint principal
        int tenor_months
        date due_date
    }
    BILL {
        uuid id PK
        text name
        bigint amount
        date due_date
        text recurrence
    }
    RECURRING_RULE {
        uuid id PK
        text template_json
        text cadence
        date next_run
    }
    NOTIFICATION_RULE {
        uuid id PK
        text kind
        jsonb config
    }
```

## 5. Model double-entry

Setiap `transaction` punya 2 atau lebih `ledger_entry` dengan **jumlah amount = 0**.

- `account` sistem bertipe `external` (is_system=true) menjadi lawan untuk pemasukan dan pengeluaran. Kategori adalah klasifikasi laporan, bukan akun.
- Pengeluaran Rp 100.000 dari BCA: entry BCA = -100.000, entry external = +100.000.
- Pemasukan Rp 5.000.000 ke BCA: external = -5.000.000, BCA = +5.000.000.
- Transfer: from = -n, to = +n. Tidak masuk laporan pengeluaran karena `type = transfer` (laporan hanya membaca `income` dan `expense`).
- Saldo akun = `opening_balance` + SUM(`ledger_entry.amount`) untuk transaksi tidak terhapus. Saldo tidak disimpan sebagai kolom; cache boleh, tetapi harus bisa dihitung ulang.
- Akun `credit` dan `debt` memakai saldo negatif untuk kewajiban.

### Pengeluaran: tiga pertanyaan terpisah

| Pertanyaan | Kolom | Nilai |
|---|---|---|
| Uang keluar dari akun mana | `paid_from_account_id` | akun mana pun, termasuk Dana Bersama virtual |
| Dana siapa yang dipakai | `funded_by_party_id` | `abid`, `x`, `pool` |
| Siapa yang menanggung | `borne_by` | `shared`, `personal_abid`, `personal_x`, `split` |

Bila `borne_by = split`, penanggung ditentukan oleh `transaction_item.borne_by` (nilai `shared`, `personal_abid`, `personal_x`). Item tanpa penanda default `shared`. Bila bukan split, semua item mewarisi `borne_by` transaksi.

## 6. Aturan bisnis

**R1 Invarian ledger.** SUM(ledger_entry.amount) per transaction = 0. Dilindungi constraint trigger atau validasi service di dalam satu DB transaction.

**R2 Transfer.** Transfer tidak punya kategori, tidak punya funded_by/borne_by, dan tidak dihitung sebagai pemasukan atau pengeluaran. Biaya admin transfer dicatat sebagai expense terpisah.

**R3 Item.** Bila ada item, SUM(line_amount) harus sama dengan total_amount transaksi setelah diskon, pajak, service charge diperlakukan sebagai item bernama khusus (`kind` implisit lewat nama, atau item dengan line_amount negatif untuk diskon). Penanggung item pajak/service mengikuti proporsi item lain (R4).

**R4 Perhitungan piutang.** Untuk tiap transaksi `expense` dengan funder F (dari `funded_by`), hitung porsi tiap penanggung B dari item (atau seluruh total bila bukan split). Untuk tiap B dengan B tidak sama dengan F, buat satu baris `reimbursement` dengan creditor = F, debtor = B, amount = porsi B. Pemetaan borne_by ke party: `shared` ke `pool`, `personal_abid` ke `abid`, `personal_x` ke `x`. Pajak, service charge, dan diskon dialokasikan proporsional terhadap subtotal item, dengan sisa pembulatan masuk ke porsi terbesar sehingga jumlah porsi tepat sama dengan total.

**R5 Status piutang.** `pending` bila settled_amount = 0, `partial` bila 0 < settled_amount < amount, `settled` bila settled_amount = amount, `void` bila transaksi sumber dihapus atau diubah sehingga porsi hilang. `transaction.reimbursement_status` adalah agregasi: `none` bila tidak ada piutang, `pending` bila ada yang pending, `partial` bila ada yang partial dan tidak ada yang pending, `settled` bila semua settled.

**R6 Edit transaksi sumber.** Mengubah funded_by, borne_by, item, atau total membuat ulang baris reimbursement yang belum punya settlement. Bila sudah ada settlement, edit ditolak kecuali settlement dibatalkan dahulu (UI memberi pesan jelas).

**R7 Pelunasan.** "Tandai sudah diganti" membuat transaksi `settlement` bertipe transfer dari akun debitur ke akun kreditur, dengan satu atau lebih baris `reimbursement_settlement`. Akun asal: akun milik debtor party; untuk debtor `pool` dipakai akun virtual Dana Bersama. Akun tujuan: akun yang dipilih milik creditor (default: akun paid_from asli transaksi, bila masih milik creditor).

**R8 Pelunasan massal.** Satu transfer senilai N boleh melunasi banyak piutang dengan pasangan creditor-debtor yang sama. Alokasi: urut `occurred_at` terlama dulu. SUM(applied_amount) harus sama dengan N. Piutang terakhir boleh partial. Piutang arah berlawanan boleh di-net: transfer = selisih, piutang di kedua arah ditandai lunas sebesar yang di-net (dua baris settlement dengan arah berlawanan, satu transaksi transfer senilai net).

**R9 Net.** Layar "Perlu diganti" menampilkan per pasangan party: total pending A ke B, total pending B ke A, dan net = selisihnya.

**R10 Duplikat.** Lihat [06-OCR-SPEC.md](06-OCR-SPEC.md) bagian deteksi duplikat. Hasil `definite` memblokir simpan kecuali user menekan "tetap simpan"; `likely` hanya peringatan.

**R11 Visit dan transaksi.** `visit.transaction_id` opsional dan unik (satu transaksi untuk satu kunjungan; satu transaksi tidak ditautkan ke banyak visit di MVP). Biaya per kunjungan = `transaction.total_amount` yang tertaut. Membuat visit menawarkan draft transaksi (akun, kategori nongkrong, tempat sebagai merchant), tidak otomatis disimpan.

**R12 Skor review.** weighted_score = SUM(score x weight) / SUM(weight) atas parameter yang dinilai, skala 1 sampai 5, disimpan dengan 2 desimal. Mengubah bobot tidak menghitung ulang review lama kecuali user memilih "hitung ulang" (bobot saat review disimpan di review_score sebagai `weight_snapshot`).

**R13 Budget.** Terpakai = SUM(expense) pada kategori (dan turunannya) di bulan kalender Asia/Jakarta. Yang dihitung adalah porsi yang **ditanggung Abid**: `personal_abid` penuh, ditambah porsi `shared` (ASUMSI Q-009: porsi bersama dihitung setengah ke Abid; konfigurasi di pengaturan). Ini membuat budget Abid tidak membengkak oleh pengeluaran X.

**R14 Dana Bersama.** Party `pool` dengan satu akun virtual (`is_virtual = true`). Saldo boleh negatif (artinya kontribusi belum dicatat). Setoran ke Dana Bersama adalah transfer biasa ke akun virtual itu.

## 7. Lima skenario acuan dengan angka

Semua nominal Rupiah. Notasi piutang: `kreditur <- debitur`.

**S1. Abid bayar dengan dana pribadi untuk pengeluaran bersama.**
Makan malam Rp 200.000 dibayar dari BCA Abid. paid_from = BCA Abid, funded_by = abid, borne_by = shared.
Ledger: BCA Abid -200.000, external +200.000.
Piutang: abid <- pool, Rp 200.000, pending. Dana Bersama berutang ke Abid.
Setelah pelunasan: transfer pool ke BCA Abid Rp 200.000. Piutang settled.

**S2. X bayar dengan dana pribadi untuk pengeluaran bersama.**
Bensin Rp 150.000 dibayar GoPay X. paid_from = GoPay X, funded_by = x, borne_by = shared.
Ledger: GoPay X -150.000, external +150.000.
Piutang: x <- pool, Rp 150.000, pending.

**S3. Bayar langsung dari Dana Bersama untuk pengeluaran bersama.**
Belanja Rp 300.000 dari akun virtual Dana Bersama. paid_from = Dana Bersama, funded_by = pool, borne_by = shared.
Ledger: Dana Bersama -300.000, external +300.000.
Piutang: tidak ada (funder = penanggung). reimbursement_status = none.

**S4. Dana Bersama dipakai untuk keperluan pribadi Abid.**
Beli kaos Rp 250.000 dari Dana Bersama. funded_by = pool, borne_by = personal_abid.
Ledger: Dana Bersama -250.000, external +250.000.
Piutang: pool <- abid, Rp 250.000, pending. Abid berutang ke Dana Bersama.

**S5. Struk campur.**
Struk resto total Rp 330.000 (subtotal item Rp 300.000 + pajak 10 persen Rp 30.000), dibayar BCA Abid. funded_by = abid, borne_by = split.

| Item | line_amount | borne_by |
|---|---|---|
| Nasi goreng | 45.000 | personal_abid |
| Es teh | 15.000 | personal_abid |
| Ayam bakar | 90.000 | shared |
| Kopi susu | 30.000 | personal_x |
| Pizza | 120.000 | shared |

Subtotal 300.000. Pajak 30.000 dialokasikan proporsional:
- Porsi Abid: 60.000 x 1,1 = 66.000
- Porsi shared (pool): 210.000 x 1,1 = 231.000
- Porsi X: 30.000 x 1,1 = 33.000
Jumlah 330.000, tepat.

Ledger: BCA Abid -330.000, external +330.000.
Piutang (funder = abid): 
- abid <- pool, 231.000 (porsi bersama)
- abid <- x, 33.000 (porsi pribadi X)
- porsi Abid sendiri 66.000 tidak membuat piutang.
Dua baris reimbursement, keduanya pending. Net dengan pool dan x ditampilkan terpisah per party di layar Perlu diganti.

**Contoh pelunasan massal (S1 + S2 + S4).**
Pending: abid <- pool 200.000 (S1), x <- pool 150.000 (S2), pool <- abid 250.000 (S4).
Antara abid dan pool: abid <- pool 200.000 dan pool <- abid 250.000, net pool menerima 50.000 dari abid. Satu transfer Rp 50.000 dari BCA Abid ke Dana Bersama menutup keduanya (dua baris settlement berlawanan, applied 200.000 dan 250.000 dengan net 50.000).
x <- pool 150.000 tetap pending sampai transfer pool ke GoPay X.

## 8. Strategi soft delete dan audit

- Soft delete lewat `deleted_at`. Query default memfilter `deleted_at IS NULL`. Menghapus transaksi menandai ledger_entry dan reimbursement turunannya (void), tidak menghapus fisik.
- Hapus permanen hanya lewat aksi eksplisit "hapus permanen" di Pengaturan, dan menghapus file lampiran terkait.
- `audit_log` (id, entity_type, entity_id, action, before jsonb, after jsonb, at, source) ditulis untuk transaction, account, reimbursement, merchant_rule. Retensi tanpa batas pada MVP.

## 9. Rencana migrasi Dana Bersama virtual ke akun nyata

Desain: Dana Bersama sudah merupakan baris `account` biasa dengan `is_virtual = true`, di bawah party `pool`. Semua transaksi dan ledger memakai `account_id`, jadi tidak ada perlakuan khusus di skema.

Langkah konversi (non-destruktif):
1. Buat akun bank nyata, misalnya "Rekening Bersama BCA" (is_virtual = false).
2. Hitung saldo virtual saat ini. Buat transaksi `transfer` dari akun virtual ke akun nyata senilai saldo yang sesungguhnya disetor (atau gunakan `adjustment` bila selisih).
3. Ubah akun virtual menjadi `archived = true`, atau langsung ubah `is_virtual = false`, isi nama bank, dan tetapkan saldo sesuai rekening (dengan satu transaksi `adjustment` untuk penyesuaian).
4. Piutang pool tetap valid karena merujuk party `pool`, bukan akun. Settlement berikutnya otomatis memakai akun nyata.
Tidak ada migrasi data historis; ledger lama tetap utuh.

## 10. Indeks dan constraint penting

- `ledger_entry(account_id, transaction_id)`, `transaction(occurred_at)`, `transaction(deleted_at)`.
- `scan_job(image_sha256)`, `scan_job(image_phash)`.
- `merchant(normalized_name)` unik.
- `visit(transaction_id)` unik bila tidak null.
- CHECK `borne_by`, `status`, `type` sesuai enum di atas.

## 11. Tambahan D-036: institusi keuangan

| Tabel atau kolom | Isi |
|---|---|
| `institution` | `code` (unik, slug), `name`, `kind` (bank_konvensional, bank_syariah, bank_daerah, bank_digital, dompet_digital, paylater), `logo_path` (boleh null), `sort_order`, `active`. Diisi seed dari docs/14 |
| `institution.category` | Kolom turunan (generated, stored): `pembayaran_digital` bila jenis dompet_digital atau paylater, selain itu `bank`. Migrasi 0004 |
| `institution_request` | Permintaan menambah institusi: `requested_by_user_id`, `name`, `kind` (opsional), `note`, `status` (pending, approved, rejected), `resolved_institution_id`, `admin_note`, `resolved_at` |
| `account.institution_id` | Opsional. Kecocokan dengan `account.type` dicek di layanan (bank hanya bank, ewallet hanya dompet digital, credit bank atau paylater, cash tanpa institusi) |
| `user.role` | `owner` (default) atau `member`. Hanya owner yang memproses `institution_request` |
