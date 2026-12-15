# 03 Architecture

Status: Draft. Rujukan: [01-PRD.md](01-PRD.md), [02-DATA-MODEL.md](02-DATA-MODEL.md), [06-OCR-SPEC.md](06-OCR-SPEC.md), [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md).

## 1. Kebutuhan yang menentukan stack

- PWA mobile-first, bisa diinstal, input cepat tetap jalan saat sinyal buruk.
- Satu pengguna, data kecil (ribuan transaksi per tahun). Tidak butuh skala.
- Service OCR/VLM butuh Python (PaddleOCR, transformers, llama.cpp/vLLM).
- Pemilik kuat di Laravel, Next.js, FastAPI. Waktu hanya 10 sampai 12 jam per minggu, jadi kecepatan pengembangan dan kemudahan AI coding tool (TypeScript, tipe ketat) penting.
- Tidak boleh ada data keuangan di layanan pihak ketiga.

## 2. Opsi stack

| | Opsi A: Next.js fullstack + FastAPI OCR | Opsi B: Laravel + FastAPI OCR | Opsi C: Next.js (UI) + FastAPI (semua backend) |
|---|---|---|---|
| UI/PWA | Next.js App Router, Serwist, React | Laravel + Inertia/Vue atau Livewire, PWA manual | Next.js |
| Logika bisnis | TypeScript di route handler/server actions | PHP (Eloquent) | Python (SQLModel/SQLAlchemy) |
| Offline/PWA | Kuat (ekosistem React, IndexedDB, Serwist) | Lebih manual | Kuat |
| Satu bahasa | TS di app, Python hanya di OCR | PHP + Python | TS + Python |
| Migrasi/ORM | Drizzle + SQL migration | Eloquent, migration matang | Alembic |
| Kecepatan bagi pemilik | Tinggi (Next.js dikuasai) | Sangat tinggi (Laravel) | Sedang (dua codebase besar) |
| Cocok untuk AI coding | Sangat (tipe end-to-end) | Baik | Baik, tapi kontrak API antar dua bahasa |
| Risiko | Next.js berubah cepat | PWA offline paling merepotkan | Dua stack penuh untuk satu orang |

### Keputusan: Opsi A (dikonfirmasi pemilik)

**Next.js (App Router, TypeScript) fullstack + PostgreSQL + FastAPI khusus OCR.**

Alasan:
1. PWA offline-tolerant paling natural di React dengan Serwist dan IndexedDB.
2. Satu bahasa untuk UI dan logika bisnis, tipe dibagi ke validasi (Zod). AI coding tool bekerja paling akurat di sini.
3. Python hanya dipakai di tempat yang memang wajib (OCR), terisolasi sebagai service stateless. Ini sesuai pembagian peran: model untuk membaca, kode biasa untuk validasi.
4. Satu pengguna: tidak perlu microservice lain. Monolit Next.js cukup.
5. Postgres (bukan SQLite) dipilih untuk constraint, trigger invarian ledger, jsonb, dan backup `pg_dump` yang matang.

Opsi B adalah cadangan yang sah bila pemilik merasa lebih cepat di Laravel. Konsekuensinya pada PWA offline dan UI berat. Keputusan ini sudah dikonfirmasi pemilik (Q-004).

## 3. Diagram komponen

```mermaid
flowchart LR
    subgraph Device[HP Abid]
        PWA[PWA Next.js + Service Worker]
        IDB[(IndexedDB: cache + outbox)]
        PWA <--> IDB
    end
    subgraph Host[Server pribadi: PC Fedora / home server]
        PROXY[Reverse proxy + HTTPS]
        APP[Next.js app: UI + API]
        DB[(PostgreSQL)]
        FILES[(File storage: uploads)]
        OCR[FastAPI OCR service]
        MODEL[[Model lokal: OCR / VLM]]
        APP --> DB
        APP --> FILES
        APP -->|HTTP internal| OCR
        OCR --> MODEL
        OCR -->|baca gambar| FILES
    end
    PWA -->|HTTPS| PROXY --> APP
    APP -.->|opsional, off secara default| CLOUD[Cloud VLM fallback]
    DB -->|pg_dump terjadwal| BK[(Backup terenkripsi)]
    FILES -->|rsync| BK
```

## 4. Alur data scan

```mermaid
sequenceDiagram
    participant U as User (PWA)
    participant A as Next.js API
    participant F as File storage
    participant O as OCR service
    participant D as Postgres
    U->>A: POST /scans (gambar)
    A->>F: simpan file, hitung sha256 dan phash
    A->>D: insert scan_job (queued)
    A-->>U: 202 scan_job_id
    A->>O: POST /extract (path, job_id)
    O->>O: preprocess, model, parse ke JSON
    O-->>A: JSON ketat + confidence
    A->>A: validasi deterministik, normalisasi merchant
    A->>D: cek duplikat, cari merchant_rule
    A->>D: update scan_job (review) + default funded_by/borne_by
    U->>A: GET /scans/:id (polling atau SSE)
    A-->>U: hasil + peringatan + default pintar
    U->>A: POST /scans/:id/confirm (koreksi)
    A->>D: simpan transaction, items, ledger, reimbursement, update merchant_rule
    A-->>U: transaction tersimpan
```

Aturan: tidak ada transaksi yang dibuat sebelum `confirm`. Bila OCR gagal atau timeout (batas 60 detik CPU, 20 detik GPU), `scan_job.status = failed` dan UI menawarkan form manual dengan gambar tetap terlampir.

## 5. Strategi offline dan sync

Cakupan MVP (ASUMSI Q-013): **offline-tolerant, bukan offline-first penuh.**

- Service worker mem-cache app shell dan aset, jadi app terbuka tanpa sinyal.
- Data baca terakhir (akun, kategori, daftar tempat) di-cache di IndexedDB untuk tampilan baca-saja saat offline.
- **Outbox** untuk aksi tulis cepat: buat transaksi manual, buat kunjungan, tambah catatan. Client membuat UUID sendiri dan menaruh aksi di outbox. Saat online, outbox dikirim berurutan ke endpoint dengan header `Idempotency-Key` (UUID aksi). Server menolak duplikat.
- **Antarmuka tulis (D-025):** logika bisnis ada di `lib/`. Jalur tulis yang dipakai outbox dan upload scan diekspos sebagai route handler dengan `Idempotency-Key`. Layar biasa (login, pengaturan, form online) boleh memakai server action yang memanggil layanan `lib/` yang sama. UUID primary key buatan client sudah menjadi kunci idempotency untuk data baru.
- Scan dan upload foto membutuhkan online (butuh server OCR). Foto bisa diantrekan di outbox dan diproses saat online.
- Konflik: satu pengguna, jadi strategi **last-write-wins berdasarkan `updated_at`** untuk edit. Transaksi bersifat append-mostly. Edit transaksi yang menyentuh ledger hanya online.
- Local-first penuh (seperti Actual Budget) ditunda. Bila nanti dibutuhkan, kandidat: PowerSync atau ElectricSQL, dicatat sebagai keputusan baru.

## 6. Autentikasi single-user

- Satu baris `user`, dibuat lewat skrip `npm run user:create -- <username> <email>` (tidak ada halaman registrasi publik dan tidak akan dibuat, D-026).
- Password di-hash argon2id. Sesi: cookie `HttpOnly`, `Secure`, `SameSite=Lax`, sesi server di tabel `session` (masa berlaku tetap 30 hari, tidak geser, lihat D-022).
- Rate limit login (5 percobaan per 15 menit) dan lockout sementara.
- Lapisan kedua opsional: PIN aplikasi di sisi client (kunci layar saat app dibuka ulang). Termasuk kandidat dipotong bila waktu mepet. WebAuthn/passkey masuk bulan 2. Login Google dengan allowlist email (G-01, D-026) juga pasca MVP, dengan password tetap sebagai cadangan.
- Akses jaringan: lihat bagian deployment (tidak diekspos publik tanpa HTTPS dan auth).

## 7. Deployment dan lokasi inferensi

Catatan yang berlaku (D-019, D-020): server terukur adalah Fedora CPU-only tanpa GPU, jadi baris "GPU 12 GB" di tabel berikut tidak dipakai di MVP dan dipertahankan hanya sebagai rujukan opsi. Deploy awal dilakukan di akhir M0 (W1-07), bukan di minggu 4.

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| PC Fedora milik pemilik (GPU 12 GB) | GPU tersedia, data tidak ke mana-mana, gratis | PC harus menyala, bukan 24 jam |
| Home server (mini PC) | 24 jam, murah listrik | Model 7B sulit tanpa GPU |
| VPS | 24 jam, IP publik | Tanpa GPU (model 1B CPU saja), data finansial di mesin pihak lain, biaya |

ASUMSI (Q-005, Q-008): fase MVP berjalan sepenuhnya di PC Fedora lewat `docker compose` (atau podman compose): app, Postgres, OCR service. Akses dari HP lewat Cloudflare Tunnel (keputusan pemilik, Q-008) dengan HTTPS, tanpa port publik di router. PWA memerlukan HTTPS. Bila PC mati, aplikasi tidak bisa diakses; outbox di HP menampung input cepat.

Pemisahan yang mungkin kemudian: app + DB di home server 24 jam, OCR service di PC GPU dan dipanggil lewat jaringan privat. Karena OCR service adalah service HTTP stateless, pemisahan ini tanpa ubah kode (hanya `OCR_SERVICE_URL`). **Keputusan lokasi inferensi final di awal minggu 3**, kriterianya di [06-OCR-SPEC.md](06-OCR-SPEC.md).

## 8. Strategi backup (ringkas)

Rincian di [10-PRIVACY-BACKUP.md](10-PRIVACY-BACKUP.md). `pg_dump` harian terenkripsi, rsync folder uploads, salinan ke disk eksternal dan satu lokasi lain, uji restore bulanan. Export JSON/CSV dari dalam app sebagai jalur tanpa lock-in.

## 9. Struktur folder repo yang diusulkan

```
jejak/
  AGENTS.md
  CLAUDE.md
  DESIGN.md
  docs/
  apps/
    web/                      # Next.js app (UI + API)
      src/
        app/                  # routes (App Router)
          (auth)/ (main)/ api/
        features/
          accounts/ transactions/ places/ visits/ reviews/
          budget/ scan/ reimbursements/ settings/
        lib/
          money/              # format + parse Rupiah, integer helpers
          ledger/             # double-entry service (pure, teruji)
          reimbursement/      # kalkulasi piutang (pure, teruji)
          db/                 # drizzle schema + migrations
          offline/            # outbox, idempotency
        components/ui/        # komponen dasar sesuai docs/04
      public/ (manifest, icons)
      tests/
    ocr/                      # FastAPI service
      app/ (main.py, schemas.py, extract.py, models/)
      tests/ eval/            # skrip evaluasi dataset
  data/
    ocr-samples/              # TIDAK di-commit (gitignore), hanya versi anonim
  infra/
    compose.yaml
    backup/                   # skrip backup/restore
  scripts/                    # seed, export
```

Prinsip: logika domain (ledger, reimbursement, duplikat, skor) berupa fungsi murni di `lib/` dengan unit test, terpisah dari UI dan DB.

## 10. Library inti

| Library | Fungsi | Alasan |
|---|---|---|
| Next.js (App Router) + React + TypeScript | App | Dikuasai, ekosistem PWA |
| Tailwind CSS + shadcn/ui (Radix) | UI | Cepat, selaras dengan token di docs/04 |
| Service worker tulis tangan (`public/sw.js`) | Fallback offline dan cache aset | Dipilih di D-022. Serwist dipertimbangkan lagi saat outbox dibangun |
| idb | IndexedDB | API kecil |
| Drizzle ORM + drizzle-kit | DB + migrasi | Tipe ketat, SQL jelas |
| PostgreSQL 16 | DB | Constraint, trigger, jsonb |
| Zod | Validasi | Kontrak request/response |
| TanStack Query | Cache data client | Sinkron dengan outbox |
| @node-rs/argon2 | Hash password | Standar, dipilih di D-022 |
| GSAP + @gsap/react | Animasi UI | Dipilih pemilik, aturan di D-018 |
| Recharts | Grafik | Cukup untuk dashboard dasar |
| Leaflet + OpenStreetMap | Peta | Tanpa API key berbayar. Tile dari server pihak ketiga hanya mengirim koordinat tile, bukan data keuangan |
| sharp | Thumbnail gambar, phash | Cepat |
| Vitest + Playwright | Test | Unit dan e2e |
| FastAPI + Pydantic | Service OCR | Dikuasai, skema ketat |
| PaddleOCR (PP-OCR) + parser aturan | OCR | Dipilih di D-019, Tesseract sebagai pembanding. VLM hanya opsi masa depan |
| rapidfuzz (Python) atau fastest-levenshtein (TS) | Fuzzy match | Duplikat dan merchant |

Menambah dependency besar di luar daftar ini butuh catatan di [09-DECISIONS.md](09-DECISIONS.md).

## 11. Jarak dan rute (ASUMSI Q-012)

MVP: jarak **garis lurus (Haversine)** dari tiap origin_point, ditambah estimasi waktu kasar (jarak x faktor jalan 1,3, kecepatan rata-rata konfigurabel). Routing nyata (OSRM self-host atau API) ditunda. Link Google Maps disimpan untuk membuka rute di aplikasi Maps.

## 12. Keputusan yang masih perlu konfirmasi pemilik

1. (Selesai) Opsi A Next.js dipilih pemilik (Q-004).
2. (Selesai) Lokasi inferensi dan hosting: server Fedora CPU-only dengan Docker Compose (D-019, D-020).
3. Cakupan offline: outbox cukup atau local-first penuh (Q-013).
4. (Selesai) Akses dari HP: Cloudflare Tunnel (Q-008).

## 13. Pembaruan: server CPU-only (D-019)

Semua komponen berjalan di server Fedora tanpa GPU: app, Postgres, dan OCR service dengan PaddleOCR (PP-OCR). Batas memori container ditetapkan setelah spesifikasi server dicek (lscpu, free). OCR service tetap terpisah dan stateless agar engine VLM atau cloud bisa dicolokkan nanti tanpa mengubah app.

### Spesifikasi server terukur (dicek pemilik)

Intel Core i5-7500 (4 core, 3,4 sampai 3,8 GHz, AVX2 ada), RAM 7,6 GB (sekitar 3,8 GB tersedia saat dicek), swap 7,6 GB, disk 29 GB kosong, tanpa GPU diskrit (Intel HD 630 tidak dipakai), Fedora 44, Docker 29.5.2 dan Podman 5.8.2 tersedia. Runtime yang dipakai: Docker Compose.

Anggaran memori container (`mem_limit`): Postgres 512 MB, Next.js 768 MB, OCR 1,5 GB, sisa sekitar 0,5 GB untuk sistem. OCR memproses satu gambar pada satu waktu, gambar diperkecil ke sisi terpanjang sekitar 1600 px. Estimasi PP-OCR mobile 1 sampai 3 detik per gambar (belum diukur, diverifikasi di W3-02). Backup wajib di disk atau lokasi lain, bukan di disk root yang sama.
