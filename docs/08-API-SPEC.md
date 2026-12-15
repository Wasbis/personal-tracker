# 08 API Spec (MVP)

Status: Draft. Rujukan: [02-DATA-MODEL.md](02-DATA-MODEL.md), [06-OCR-SPEC.md](06-OCR-SPEC.md), [03-ARCHITECTURE.md](03-ARCHITECTURE.md).

## Konvensi

- Base path `/api/v1`. JSON, UTF-8. Auth: cookie sesi (kecuali `POST /auth/login`).
- **Uang:** integer Rupiah, nama field berakhiran `_amount`/`_price`. Tidak pernah string atau float. Contoh `87500`.
- **Tanggal:** ISO 8601 dengan offset, contoh `2026-11-10T14:32:00+07:00`. Tanggal murni `YYYY-MM-DD`. Server menyimpan UTC.
- **ID:** UUID. Client boleh mengirim `id` sendiri pada POST (offline). Header `Idempotency-Key` pada semua POST yang membuat data.
- **Party code:** `abid`, `x`, `pool`. **borne_by:** `shared`, `personal_abid`, `personal_x`, `split`.
- **Paginasi:** cursor. `?limit=50&cursor=<opaque>`; respons `{ "data": [...], "next_cursor": "..." | null }`.
- **Error:** HTTP status sesuai, body `{ "error": { "code": "VALIDATION_FAILED", "message": "teks Indonesia", "fields": { "total_amount": "harus > 0" } } }`. Kode: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `DUPLICATE_DETECTED`, `LEDGER_IMBALANCE`, `SETTLEMENT_LOCKED`, `OCR_FAILED`, `RATE_LIMITED`.
- Soft delete: `DELETE` menandai `deleted_at`.
- **Antarmuka (D-025):** logika bisnis ada di `lib/`. Jalur tulis yang dipakai outbox offline dan upload scan diekspos sebagai route handler di path berikut dengan `Idempotency-Key`. Layar biasa boleh memakai server action yang memanggil layanan `lib/` yang sama. Login saat ini adalah server action, jadi endpoint `/auth/*` belum dibangun dan tidak wajib.
- **Penanda:** endpoint bertanda "pasca MVP" atau "boleh ditunda" tidak dibangun di bulan 1.
- **Idempotensi:** `id` UUID buatan client pada POST sudah menjadi kunci idempotency (insert ulang dengan id sama mengembalikan data lama). `Idempotency-Key` hanya wajib untuk aksi tanpa id baru, misalnya `settle` dan `confirm`.

## Auth

| Method | Path | Request | Response |
|---|---|---|---|
| POST | /auth/login | `{email, password}` | 200 `{user}` + cookie; 401; 429 |
| POST | /auth/logout | - | 204 |
| GET | /auth/me | - | `{user}` |

## Parties, akun

| Method | Path | Catatan |
|---|---|---|
| GET | /parties | `[ {id, code, name, kind} ]` |
| GET | /accounts | `[ {id, name, type, owner_party_code, is_virtual, balance_amount, archived} ]` |
| POST | /accounts | `{name, type, owner_party_code, opening_balance, is_virtual?}` 201 |
| PATCH | /accounts/:id | nama, arsip. Saldo awal berubah hanya dengan transaksi adjustment |
| GET | /accounts/summary | `{net_worth_amount, by_type: {...}}` |

## Kategori

GET /categories, POST /categories `{name, parent_id?, kind}`, PATCH /categories/:id, DELETE /categories/:id (409 `CONFLICT` bila dipakai, tawarkan merge).

## Transaksi

| Method | Path | Catatan |
|---|---|---|
| GET | /transactions | Filter: `from,to,account_id,category_id,type,q,place_id,reimbursement_status`; paginasi cursor |
| POST | /transactions | Lihat contoh di bawah |
| GET | /transactions/:id | Termasuk items, ledger, reimbursements |
| PATCH | /transactions/:id | 409 `SETTLEMENT_LOCKED` bila sudah ada settlement |
| DELETE | /transactions/:id | Soft delete, piutang menjadi void |
| POST | /transfers | `{from_account_id, to_account_id, amount, occurred_at, note?}` 201 (transaksi type transfer) |

Request `POST /transactions` (expense):

```json
{
  "id": "0192f0c1-...",
  "type": "expense",
  "occurred_at": "2026-11-10T14:32:00+07:00",
  "total_amount": 330000,
  "merchant_name": "Resto Padi",
  "category_id": "uuid",
  "paid_from_account_id": "uuid",
  "funded_by": "abid",
  "borne_by": "split",
  "note": "makan malam",
  "place_id": null,
  "visit_id": null,
  "items": [
    {"name": "Nasi goreng", "quantity": 1, "unit_price": 45000, "line_amount": 45000, "category_id": "uuid", "borne_by": "personal_abid"},
    {"name": "Pajak", "quantity": 1, "unit_price": 30000, "line_amount": 30000, "borne_by": "shared"}
  ]
}
```

Response 201: transaksi lengkap, `ledger` (entry), `reimbursements` (hasil R4), `reimbursement_status`. 422 `LEDGER_IMBALANCE` atau `VALIDATION_FAILED` bila SUM(item) tidak sama total.

## Budget

| Method | Path | Catatan |
|---|---|---|
| GET | /budgets?month=2026-11 | `[ {category_id, amount, spent_amount, remaining_amount, per_day_amount} ]` plus total |
| PUT | /budgets/:month/:category_id | `{amount}`; `category_id = "total"` untuk total |

## Scan

| Method | Path | Catatan |
|---|---|---|
| POST | /scans | multipart `image`; 202 `{id, status: "queued"}`; 409 `DUPLICATE_DETECTED` bila sha256 sama (berisi `existing_scan_id`, boleh dipaksa dengan `?force=true`) |
| GET | /scans/:id | `{status, result, validation_issues[], duplicate: {level, matches[]}, suggestions: {category_id, funded_by, borne_by, source: "merchant_rule"}}` |
| POST | /scans/:id/confirm | Body sama dengan `POST /transactions` (nilai akhir user) plus `{rule_feedback: true}`; 201 transaksi; memperbarui merchant_rule |
| POST | /scans/:id/discard | 204 |
| POST | /scans/:id/retry | 202 |

Status `scan_job`: `queued`, `running`, `review`, `saved`, `failed`, `discarded`. Respons gagal memuat `error.code = OCR_FAILED`.

## Reimbursement

| Method | Path | Catatan |
|---|---|---|
| GET | /reimbursements?status=pending | `{ pairs: [ {creditor, debtor, pending_amount, items: [...] } ], net: [ {from, to, amount} ] }` |
| POST | /reimbursements/settle | Request di bawah |
| POST | /reimbursements/match-proof | multipart `image`; 200 `{extracted: {total_amount, occurred_at, counterparty}, suggestions: [ {reimbursement_ids: [...], total_amount, confidence} ]}`. Boleh ditunda (W4-03b) |
| POST | /settlements/:transaction_id/undo | Membatalkan pelunasan |

```json
{
  "reimbursement_ids": ["uuid1", "uuid2"],
  "from_account_id": "uuid",
  "to_account_id": "uuid",
  "amount": 50000,
  "occurred_at": "2026-11-12T09:00:00+07:00",
  "proof_attachment_id": null
}
```

Response 201: `{settlement_transaction, applied: [ {reimbursement_id, applied_amount} ]}`. Error 422 bila `amount` tidak sama dengan net dari piutang terpilih atau pasangan party berbeda.

## Tempat

| Method | Path | Catatan |
|---|---|---|
| GET | /places | Filter: `status,category,tag,q,near_origin_id,max_distance_m,sort(distance|score|cost|recent)`; item memuat `distances: [ {origin_id, distance_m, est_minutes} ]`, `avg_score`, `avg_cost_amount` |
| POST | /places | `{name, category, tags[], address, lat, lng, maps_url, opening_hours, price_min, price_max, status, reason, source_recommendation}` |
| GET/PATCH/DELETE | /places/:id | |
| GET | /places/random | `?max_distance_m&max_budget_amount&list` (rekomendasi acak dari wishlist). Pasca MVP, backlog bulan 2 |
| GET | /origin-points | CRUD: POST/PATCH/DELETE `/origin-points/:id` |
| GET/PUT | /wishlist/:place_id | `{priority, estimated_cost, planned_date}` |

## Kunjungan dan review

| Method | Path | Catatan |
|---|---|---|
| GET | /visits?place_id= | |
| POST | /visits | `{place_id, visited_at, purpose, companions[], note, menu_ordered, attachment_ids[], transaction_id?, create_transaction?: {...body transaksi}}` |
| PATCH/DELETE | /visits/:id | |
| POST | /visits/:id/review | `{reviewer: "abid"|"x", scores: [ {parameter_id, score} ], pros, cons, suitable_for[]}` menghitung weighted_score |
| GET | /review-parameters | CRUD; `{name, weight, sort_order, active}` |
| GET | /places/:id/stats | `{visit_count, total_spent_amount, avg_cost_amount, avg_score, worth_it}` |

## Lampiran

POST /attachments (multipart; `{id, url}`), GET /attachments/:id (stream, auth), DELETE /attachments/:id.

## Sistem

| Method | Path | Catatan |
|---|---|---|
| GET | /reports/summary?month= | Dasar dashboard dan recap: `{income_amount, expense_amount, by_category[], places: {count, total_spent_amount, favorite, most_expensive}}` |
| GET | /export?format=json | Seluruh data (zip bila ada lampiran) |
| GET | /export?format=csv&table=transactions | CSV per tabel |
| POST | /backup | Memicu backup manual; 202. Pasca MVP. Backup MVP lewat skrip server (W1-09, W4-05) |
| GET | /health | `{status, db, ocr}` tanpa auth, tanpa data sensitif |

## Service OCR (internal)

Tidak diekspos ke luar. `POST /extract` `{image_path, job_id, hints?}` mengembalikan JSON sesuai [06-OCR-SPEC.md](06-OCR-SPEC.md) bagian 1; `GET /health`; `GET /models` (model aktif). Autentikasi internal dengan token bersama dari env.
