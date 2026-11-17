# 09 Decisions

Status: Draft. Log keputusan gaya ADR singkat dan daftar Open Questions. Rujukan: [01-PRD.md](01-PRD.md), [03-ARCHITECTURE.md](03-ARCHITECTURE.md).

## Decision log

Format: ID, keputusan, alasan, konsekuensi.

**D-001 Aplikasi pribadi, seluruh fitur dibangun bertahap, MVP 1 bulan.** Alasan: kebutuhan hidup nyata, bukan produk. Konsekuensi: scope ketat, fitur baru masuk backlog bulan 2 ([07-BACKLOG.md](07-BACKLOG.md)).

**D-002 Single-user login pada fase awal, X adalah party, bukan akun.** Alasan: menyederhanakan auth dan privasi. Konsekuensi: skema memakai `party`, sehingga akun X bisa ditautkan nanti tanpa migrasi destruktif (Q-006).

**D-003 Tidak membangun auto-sync bank dan e-wallet.** Alasan: API (SNAP BI, e-wallet) untuk bisnis berlisensi, agregator komersial berbayar dan mengirim data keuangan ke pihak ketiga. Jalur input: scan, import mutasi (CSV/PDF), parse notifikasi Android dan email di fase berikutnya.

**D-004 Double-entry untuk model keuangan.** Alasan: transfer otomatis bukan pengeluaran, saldo konsisten. Konsekuensi: tabel `ledger_entry`, akun sistem `external`, invarian R1 ([02-DATA-MODEL.md](02-DATA-MODEL.md)).

**D-005 OCR memakai AI lokal, cloud hanya fallback opsional.** Arsitektur: OCR/VLM lalu validasi deterministik lalu layar konfirmasi. Alasan: privasi screenshot keuangan. Konsekuensi: service FastAPI terpisah, keputusan hardware (Q-005).

**D-006 Open source dipelajari untuk konsep, bukan dipakai langsung** (Firefly III, Actual Budget, Sure/Maybe, GnuCash). Catatan: Firefly III tidak melacak saham, modul aset dibangun sendiri (bulan 2).

**D-007 MVP hanya fitur di Scope MVP.** Sisanya backlog bulan 2.

**D-008 (baru) Tiga pertanyaan terpisah per pengeluaran:** paid_from_account, funded_by, borne_by (per item bila split). Piutang diturunkan otomatis (R4). Alasan: mencakup lima skenario reimbursement tanpa kasus khusus.

**D-009 Stack: Next.js (TypeScript) fullstack + Tailwind CSS + GSAP + PostgreSQL + FastAPI khusus OCR (dikonfirmasi pemilik, Q-004).** Alasan: lihat [03-ARCHITECTURE.md](03-ARCHITECTURE.md) bagian 2.

**D-010 (baru) Uang disimpan sebagai bigint Rupiah utuh.** Tidak pernah float.

**D-011 (baru) Piutang antar party, termasuk `pool`.** Pelunasan membuat transaksi transfer, dengan relasi banyak ke banyak `reimbursement_settlement`.

**D-012 (baru) Offline-tolerant dengan outbox dan idempotency key pada MVP; local-first penuh menyusul sebagai tahap lanjutan (dikonfirmasi pemilik, Q-013).**

**D-013 (baru) Pembelajaran lewat tabel merchant_rule**, koreksi terakhir menang, tanpa fine-tuning.

**D-014 (baru) Soft delete dan audit_log untuk data keuangan.**

**D-015 (baru) Arah visual default: neon gelap + kartu pastel**, berdasarkan referensi yang dibagikan pemilik. Menggantikan usulan awal "hangat dan cozy". Dua mode (gelap dan terang) dikonfirmasi pemilik. Lime dan pastel adalah dekorasi, bukan makna uang (Q-002).

**D-016 (baru) Jarak MVP memakai Haversine**, routing nyata ditunda (Q-012).

**D-017 (baru) Peta memakai Leaflet + OpenStreetMap**, tanpa API berbayar.

## Open Questions (asumsi berlabel)

| ID | Asumsi | Dampak bila salah | Final paling lambat |
|---|---|---|---|
| Q-001 | **DIPUTUSKAN pemilik:** Dana Bersama adalah akun virtual (hitungan antara Abid dan X, tanpa rekening fisik). Saldo boleh negatif. | Bila nanti ada rekening nyata: ikuti rencana migrasi di docs/02 bagian 9 (non-destruktif). Bila ternyata Dana Bersama tidak dipakai sama sekali, layar Perlu diganti perlu disederhanakan menjadi dua arah Abid dan X. | Akhir minggu 1 (sebelum seed data) |
| Q-002 | **DIPUTUSKAN pemilik:** neon gelap + kartu pastel, dua mode (gelap dan terang) dari awal, default gelap (D-015). Pilihan lain yang ditolak: hangat cozy, bersih serius. | Hanya mengganti nilai token dan sebagian komponen, tanpa dampak ke logika. Biaya kecil bila token dipakai disiplin. | Sebelum W1-03 (layout PWA) |
| Q-003 | **DIPUTUSKAN pemilik:** nama aplikasi "Jejak". Nama disimpan di satu konfigurasi. | Ganti string, manifest, ikon. Biaya kecil. | Sebelum rilis pribadi (minggu 4) |
| Q-004 | **DIPUTUSKAN pemilik:** Next.js + Tailwind + GSAP, Postgres, FastAPI untuk OCR. Laravel tidak dipakai. | Bila beralih setelah minggu 1, kehilangan sekitar 1 minggu. Dokumen data model dan API tetap berlaku. | Awal minggu 1 (W1-01) |
| Q-005 | **DIPUTUSKAN pemilik:** fokus CPU saja, tanpa GPU. Semua komponen (app, DB, OCR) jalan di server Fedora CPU-only. Spesifikasi server menunggu hasil cek (lscpu, free). | Bila PC sering mati, scan tidak tersedia. Mitigasi: pisahkan OCR dari app (hanya ganti URL). Bila model 7B tidak muat, pakai model 1B atau OCR teks + parser. | Awal minggu 3 |
| Q-006 | **DIPUTUSKAN pemilik:** X tidak punya login di MVP, login ditunda ke bulan 2. | Bila X ingin login lebih cepat, perlu auth multi-user, pemisahan privasi per pihak, dan UI berbagi (dipindah dari bulan 2). Skema `party` sudah siap. | Akhir bulan 1 |
| Q-007 | **ASUMSI:** OCR klasik CPU: PaddleOCR (PP-OCR) + parser aturan sebagai utama, Tesseract + parser sebagai pembanding. VLM 7B dan PaddleOCR-VL tidak dipakai di MVP karena tanpa GPU. | Bila semua < 80 persen: fallback koreksi manual dan cloud opsional, UI koreksi menjadi prioritas. | Akhir minggu 3 |
| Q-008 | **DIPUTUSKAN pemilik:** akses HP via Cloudflare Tunnel dengan HTTPS (Tailscale tidak dipakai), bukan VPS publik. | Bila HTTPS tidak tersedia, PWA tidak bisa diinstal dan service worker tidak aktif. | W1-01 |
| Q-009 | **ASUMSI:** untuk budget, porsi `shared` dihitung 50 persen ke Abid (dapat diubah di pengaturan). | Angka budget keliru, mudah dikoreksi dengan mengubah persentase. | W2-05 |
| Q-010 | **DITERIMA pemilik (aman):** jam realistis sekitar 12 jam per minggu. Estimasi backlog 13, 11, 14, 14 jam melebihi kapasitas pada minggu 1, 3, 4. | Bila jam kurang, potong PIN, dashboard, recap. Bila masih kurang, pindahkan layar Perlu diganti penuh ke bulan 2 dan hanya sediakan daftar piutang. | Setiap Minggu malam (weekly report) |
| Q-011 | **ASUMSI:** tidak ada transaksi bersatuan sen, Rupiah utuh. | Bila perlu desimal (misal mata uang asing), tambah kolom `currency` dan exponent. | Sebelum W1-02 |
| Q-012 | **ASUMSI:** jarak garis lurus (Haversine), estimasi waktu kasar. | Jarak bisa jauh lebih kecil dari jarak tempuh. Bila mengganggu, pasang OSRM. | W2-04 |
| Q-013 | **DIPUTUSKAN pemilik:** MVP memakai outbox (input cepat offline). Local-first penuh adalah tahap lanjutan setelah MVP (backlog bulan 2 dan seterusnya). | Bila butuh baca-tulis penuh offline, perlu sync engine (PowerSync atau serupa), pekerjaan besar. | Akhir bulan 1 |
| Q-014 | **ASUMSI:** pelunasan Dana Bersama dicatat sebagai transfer dari akun virtual ke akun tujuan, dan pergerakan uang fisiknya dicatat manual oleh pemilik. Saldo Dana Bersama negatif berarti kontribusi belum dicatat. | Bila pemilik ingin saldo pool selalu akurat, wajib mencatat setoran ke pool. | Minggu 4 (W4-03) |
| Q-015 | **ASUMSI:** pajak, service charge, diskon dialokasikan proporsional ke penanggung item. | Bila pemilik ingin pajak ditanggung bersama selalu, ubah aturan R4. | W1-05 |
| Q-016 | **ASUMSI:** pengaturan keamanan MVP cukup password + sesi; PIN opsional. | Bila HP hilang tanpa PIN, data terbuka selama sesi aktif. Mitigasi: sesi bisa dicabut dari server. | W4-05 |
| Q-017 | **ASUMSI:** tombol Tidur dan Bangun (tahap 2 Modul Kesehatan) berfungsi sebagai pencatat dan pengingat, bukan alarm andal. | PWA tidak menjamin alarm di latar belakang, terutama bila HP dikunci atau hemat daya. Alarm andal butuh app native. | Sebelum tahap 2 kesehatan |
| Q-018 | **ASUMSI:** tabel kesehatan baru memakai `client_id` unik untuk idempotency sejak awal. Tabel MVP tidak dimigrasi kecuali outbox membutuhkannya. | Log set gym saat sinyal buruk bisa terkirim ganda tanpa ini. Menambah `client_id` ke tabel MVP butuh migrasi dan persetujuan. | H-01 |
| Q-019 | **ASUMSI:** preset kafein per minuman hanya perkiraan kasar dan bisa diedit pengguna. | Angka kafein sebenarnya bervariasi menurut kafe dan ukuran, jadi analisis kafein indikatif. | H-07 |

**D-018 (baru) GSAP dipakai untuk animasi UI** (dikonfirmasi pemilik). Aturan: lewat `@gsap/react` (`useGSAP`), hanya di client component, wajib menghormati `prefers-reduced-motion`, animasi tidak boleh menghalangi input cepat (durasi singkat, tidak memblokir tap), dan dimuat per halaman bila memungkinkan agar bundle PWA tetap kecil. Dipakai untuk transisi pill tab, donat/gelombang budget, strip tanggal, dan bottom sheet.

**D-019 (baru) OCR MVP memakai OCR klasik di CPU (PaddleOCR PP-OCR + parser aturan), tanpa GPU.** Alasan: server CPU-only, VLM 7B tidak realistis, dan prinsip model hanya membaca sementara aturan memutuskan. Pembanding di uji minggu 3: Tesseract + parser. VLM (misal Qwen2.5-VL) dan cloud fallback tetap opsional di masa depan, default mati. Jalur tanpa OCR (import PDF/CSV, parse email, notifikasi Android, decode QRIS, share-target PWA) masuk backlog bulan 2.

**D-020 (baru) Runtime Docker Compose di server Fedora (i5-7500, 7,6 GB RAM, tanpa GPU).** Anggaran memori dan batas OCR di docs/03. Estimasi waktu scan perlu diukur di W3-02.

**D-021 (baru) Implementasi skema W1-02.** (a) Test database memakai PGlite (`@electric-sql/pglite`, dev dependency kecil, Postgres in-process) agar migrasi, seed, trigger, dan constraint teruji tanpa Docker; produksi tetap PostgreSQL 16. (b) Primary key memakai `gen_random_uuid()` (v4) sebagai default di DB, karena Postgres 16 belum punya UUID v7 bawaan. Client boleh mengirim UUID v7 sendiri (offline) dan itu diterima apa adanya. (c) Invarian R1 dijaga constraint trigger deferred pada `ledger_entry` (migrasi `0001_ledger_invariant.sql`), dicek saat COMMIT. Transaksi tanpa satu pun ledger entry belum ditolak oleh trigger; service layer W1-04/W1-05 wajib selalu membuat entry. (d) Ditambah tabel `session` (auth) dan `setting` (misal persentase porsi bersama untuk budget, Q-009), serta tipe akun `external` untuk akun sistem. (e) Seed memakai id deterministik sehingga idempotent.

**D-022 (baru) Implementasi auth, PWA, dan layout (W1-03).**
(a) Next.js 16: `middleware` berganti nama menjadi `proxy` (`src/proxy.ts`). Proxy hanya memeriksa keberadaan cookie sesi; validasi sebenarnya di `getCurrentUser()` pada layout dan server action. Cookie palsu lolos proxy tetapi ditolak layout (teruji). (b) `cacheComponents` dari scaffold dimatikan: seluruh aplikasi privat dan dinamis, dan fitur itu mewajibkan Suspense di setiap pembacaan cookie. (c) Sesi memakai token acak, DB menyimpan hash SHA-256, masa berlaku tetap 30 hari (tidak geser; sliding ditunda). Password argon2id lewat `@node-rs/argon2`. Rate limit login 5 kegagalan per 15 menit per kombinasi IP dan email, disimpan di memori proses (hilang saat restart, cukup untuk satu proses). (d) Tema gelap, terang, atau ikuti sistem disimpan di cookie `jejak_theme`, default gelap. (e) Service worker ditulis tangan (`public/sw.js`), tanpa Serwist: hanya fallback offline dan cache aset statis, tidak pernah menyimpan HTML atau respons API. Serwist dipertimbangkan lagi saat outbox offline dibangun. (f) Dependency baru: `@node-rs/argon2`, `lucide-react` (ikon), `tsx` dan `sharp` untuk skrip. (g) Skrip CLI memakai ekstensi `.mts` karena paket bertipe CommonJS dan skrip memakai top-level await. (h) Pembuatan user: `npm run user:create -- email`, password diketik tersembunyi, atau lewat env `NEW_USER_PASSWORD` untuk otomasi.

**D-023 (baru) Modul Kesehatan (HLT) ditambahkan sebagai modul pasca MVP**, tanpa mengubah scope MVP (dikonfirmasi pemilik). (a) Isi tahap 1: berat dan tujuan, gym, aktivitas non-gym, log makan bebas, log tidur manual, log kopi, timeline harian. (b) Tidak ada analisis nutrisi atau hitungan kalori di tahap 1: makan dicatat sebagai teks bebas dengan tag dan perasaan sesudahnya, sebagai bahan analisis pola di tahap 2. (c) Pengguna memilih tujuan dari daftar rekomendasi (turunkan lemak, tambah otot, rekomposisi, jaga berat, naik berat sehat, kekuatan, konsistensi). (d) Tidur dicatat manual; tombol Tidur dan Bangun menyusul di tahap 2, dan struktur `sleep_log` sudah menyiapkannya. (e) Recovery atau proteksi cedera dikeluarkan dari lingkup. (f) Template gym belum ada, jadi disediakan titik awal yang bisa diedit. (g) Dikerjakan setelah MVP. Detail di docs/12.
