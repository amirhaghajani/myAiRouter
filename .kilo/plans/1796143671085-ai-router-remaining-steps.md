# AI Router — Remaining Steps (10–13)

Full design doc (steps 1–9 done): `docs/1796143671085-ai-router-budget-routing-plan.md`.
Steps 1–9 are implemented and confirmed (`step 9 was good`). Implement **one step at a time**, stop, and wait for `step N was good`.

## Context
- Monorepo: `packages/core`, `apps/admin` (3001), `apps/user` (3002, Persian RTL).
- Postgres + Drizzle; tests use `TEST_DATABASE_URL`; run `pnpm test` (migrates test DB first).
- Chat, streaming, budgets, idempotency, API keys, admin usages/transactions are done.

## Step 10 — Payments (manual bank transfer)
**Goal:** user requests top-up, claims payment, admin approves/rejects, balance updates.
**Build:**
- Admin `bank_accounts` config (global account details).
- User: create top-up request (arbitrary amount) → unique `reference_code`; submit claim (reference code + paid_at).
- Admin: pending-payments queue + email alert; approve (adjustable `credited_amount`) → `credit_transactions(kind=topup)` + balance; reject (note).
**Data model:** `bank_accounts`, `payment_requests` (already in full doc).
**Tests:** create → claim → approve credits; reject no-op; duplicate claim blocked.
**You verify:** user creates/claims; admin approves; balance rises.
**Gate:** `step 10 was good`.

## Step 11 — User signup (email/password)
**Build:** register/login, validation, duplicate email; new users 0 credit.
**Tests:** register success; duplicate rejected; login works.
**Gate:** `step 11 was good`.

## Step 12 — Google OAuth + admin metrics
**Build:** Google login/link; admin usage/margin dashboards; exhausted-provider alerts.
**Tests:** OAuth callback creates/links; margin aggregation.
**Gate:** `step 12 was good`.

## Step 13 — Privacy page + optional NER
**Build:** Persian `/privacy` (routing-only, no content read/stored); per-user `ner_enabled`; NER redacts names before provider call; adds cost + latency (surcharge on request).
**Data model:** `users.ner_enabled`.
**Tests:** page renders; toggle persists; redacted payload; surcharge recorded.
**Gate:** `step 13 was good` (plan complete).

## Validation
- `pnpm test` after each step; manual run of both sites.
- Migrations: `pnpm migrate` (dev) and test DB auto-migrated by `pnpm test`.

## Out of scope
- Online card gateway; multi-tenant orgs; per-key rate limiting; token-level stream resume.