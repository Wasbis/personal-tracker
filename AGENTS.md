# AGENTS.md

Primary instructions for AI coding tools working in this repo. Read this first, then the docs it points to.

## Project summary

1. "Jejak" (working name, replaceable) is a personal PWA, mobile-first, for one user (Abid).
2. It unifies a place tracker (visits, reviews, wishlist, distance) and a finance tracker (accounts, transactions, budget).
3. The link between them is cost per visit.
4. X (the partner) is a `party` in data, not a login account in the early phase.
5. Finance uses double-entry, so transfers are never expenses and balances stay consistent.
6. Each expense answers three separate questions: paid from which account, whose funds, who bears the cost.
7. When funder differs from bearer, a reimbursement (receivable) is created automatically.
8. Scan flow: local OCR/VLM, deterministic validation, confirmation screen, save. Nothing is saved without confirmation.
9. UI language is Indonesian, currency is Rupiah, timezone is Asia/Jakarta. Code and identifiers are English.
10. MVP started 2026-11-09. The schedule was revised in D-024 (milestones M0 to M8 in docs/07-BACKLOG.md, personal release around 2026-12-21 to 12-24). Scope is in docs/01-PRD.md, tasks in docs/07-BACKLOG.md.

## Document map

| Doc | Purpose |
|---|---|
| docs/01-PRD.md | Goals, scope, user stories, acceptance criteria |
| docs/02-DATA-MODEL.md | Schema, business rules R1 to R14, reimbursement scenarios |
| docs/03-ARCHITECTURE.md | Stack, components, offline, deployment, folder layout |
| docs/04-DESIGN-SYSTEM.md and DESIGN.md | Tokens, components, patterns |
| docs/05-UX-IA-FLOWS.md | IA, flows, wireframes |
| docs/06-OCR-SPEC.md | JSON schema, validation, duplicates, learning, model tests |
| docs/07-BACKLOG.md | Task list, one task per prompt |
| docs/08-API-SPEC.md | Endpoints and conventions |
| docs/09-DECISIONS.md | ADR log and Open Questions |
| docs/10-PRIVACY-BACKUP.md | Privacy, backup, threats |
| docs/11-WEEKLY-REPORT-TEMPLATE.md | Weekly report |
| docs/12-HEALTH-MODULE.md | Health module (gym, meals, sleep, caffeine, weight), post-MVP, not part of the 4-week MVP |
| docs/13-CHANGELOG.md | Single log of every change, newest first. Update it with each task before committing |

## Folder structure

See docs/03-ARCHITECTURE.md section 9. Summary: `apps/web` (Next.js app and API), `apps/ocr` (FastAPI), `infra/`, `scripts/`, `data/` (sample data, never committed except anonymized), `docs/`.
Domain logic (ledger, reimbursement, duplicate detection, scores) lives in pure functions under `apps/web/src/lib/` with unit tests, separate from UI and DB code.

## Commands

Stack is confirmed: Next.js (App Router, TypeScript), Tailwind CSS, GSAP (via @gsap/react, see D-018), PostgreSQL with Drizzle, FastAPI for OCR. Next.js 16 has breaking changes: read `apps/web/AGENTS.md` and the docs in `apps/web/node_modules/next/dist/docs/` before writing Next.js code.

Run from `apps/web` unless noted. Package manager: npm.

- Setup: `cp .env.example .env` (repo root), then `cd apps/web && npm install`
- Run (dev): `npm run dev` (app at http://localhost:3000)
- Run (full stack, Docker): `docker compose -f infra/compose.yaml --env-file .env up -d --build` from repo root
- Test: `npm test` (Vitest)
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`
- Create the login user (once): `npm run user:create -- <username> <email>`
- Regenerate PWA icons: `npm run icons`
- DB migrate: `npm run db:migrate` (needs DATABASE_URL in root .env), seed: `npm run db:seed`, new migration after schema change: `npm run db:generate`
- OCR service: TODO (W3-03)


## Code and naming conventions

- Identifiers, table and column names, endpoints: English. `snake_case` in DB and API JSON, `camelCase` in TypeScript, `PascalCase` for components and types.
- Money columns end with `_amount` or `_price`. Dates: ISO 8601 with offset in APIs, UTC in DB.
- Validate all input with Zod (web) or Pydantic (OCR). Share types, do not duplicate.
- User-facing text in Indonesian, friendly tone. Keep strings centralized.
- Small, focused modules. No dead code, no speculative abstractions.

## Money rules

- Money is an integer number of Rupiah (`bigint`). **Never use float or decimal for money.** Format only at display time.
- Parse user input ("87rb", "Rp 87.500") into integers at the boundary.
- Allocation (tax, service, discount) must sum exactly to the total. Put rounding remainder on the largest share.

## Domain rules

- Double-entry: every transaction's ledger entries sum to 0. Balances are computed from `opening_balance` + ledger, never stored as source of truth.
- Transfers are not income or expense and have no category or funded_by/borne_by.
- Expense has three separate fields: `paid_from_account_id`, `funded_by_party_id`, `borne_by` (`shared`, `personal_abid`, `personal_x`, `split`; per item when split).
- If funder differs from bearer, create `reimbursement` rows (rules R4 to R9 in docs/02).
- "Dana Bersama" (`pool`) is a virtual account and party, convertible to a real account without destructive migration.
- Place status values: `wishlist`, `visited`, `revisit`, `blacklist`. Reimbursement status: `pending`, `partial`, `settled`, `void`.
- Soft delete via `deleted_at`. Write `audit_log` for finance changes.

## Do not change without confirmation

- The database schema (docs/02) and migrations already applied.
- Business rules in docs/02 (R1 to R14) and the five reimbursement scenarios.
- API conventions in docs/08.
- Decisions in docs/09. If a change is needed, propose it and wait for approval, then log it.

## UI rules

- Always follow docs/04-DESIGN-SYSTEM.md and DESIGN.md. Use CSS variable tokens, never hardcoded colors.
- Every screen needs empty, loading, and error states. Scan screens also need a failed-scan state.
- Mobile-first, tap targets at least 48px, never rely on color alone.
- Follow the flows and wireframes in docs/05.

## Definition of done (per task)

1. Acceptance criteria in the task (docs/07) pass.
2. Unit tests for domain logic; e2e or manual check on a phone-size viewport for UI.
3. Lint, typecheck, and tests pass.
4. Money and ledger invariants verified (balances unchanged by transfers, sums match).
5. Empty, loading, error states exist.
6. Docs updated if behavior or decisions changed (docs/09 for decisions).
6a. Entry added to docs/13-CHANGELOG.md (what changed, task id, decision id, commit when known).
7. No new large dependency without a decision entry.

## Explicit prohibitions

- Do not add large dependencies without a decision note in docs/09.
- GSAP animations must use `useGSAP`, run only in client components, and respect `prefers-reduced-motion`.
- Do not store financial data in third-party services. Cloud OCR fallback is opt-in per scan and only for anonymized images.
- Do not commit real receipts, screenshots, `.env`, backups, or `uploads/`.
- Do not auto-save AI/OCR results without the confirmation screen.
- Do not build bank or e-wallet auto-sync.
- Do not use em dashes or en dashes in any generated text, docs, or UI strings. Use commas, periods, colons, or plain hyphens.
- Diagrams in docs are Mermaid text, not images.
