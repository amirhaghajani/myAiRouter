# AI Router — Gated Step-by-Step Implementation Plan

## How to use this plan
- Each **Step** is one independently runnable, testable increment. I implement only that step, then stop.
- You run the project, check the **You verify** checklist, and reply `step N was good, go to step N+1`
  (or report what's wrong). I do not start the next step until you confirm.
- Every step lists **Tests** (automated) and **You verify** (manual, real run).
- Later steps build on earlier ones; you always run with all steps so far implemented.

## Architecture (chosen)
- **Monorepo** (pnpm workspaces) with a shared core and **two separate sites**:
  - `packages/core` — Drizzle schema, DB, auth, accounting, router, upstream client (shared by both).
  - `apps/admin` — Fastify + **simple server-rendered pages/plain HTML forms** (no SPA, no heavy
    frontend). Only needs to be functional: providers, models, pricing, budgets, payments, metrics.
  - `apps/user` — Fastify + a more polished minimal UI (chat, API keys, balance, top-up). This is the
    customer-facing site, so it gets the UX attention.
  - `packages/ui` — tiny shared UI helpers (optional).
- **One Postgres**, two apps, each with its own port and login. No separate backend service; both use
  `packages/core` directly.
- **Run (every step):** `docker compose up -d` → `pnpm migrate` → `pnpm dev` (starts both sites).
  Admin site `http://localhost:3001`, user site `http://localhost:3002` (ports configurable).

## Decisions (resolved, reference)
- **Stack:** Node.js + Fastify + TypeScript, Postgres, Drizzle ORM + drizzle-kit, Vitest, Zod.
- **Upstream calls:** native `fetch`/undici (streaming via `response.body`).
- **Pricing (dynamic):** one **global** `profit_percent` (admin-editable on the Models page). Each provider
  model has a **client model name**; provider models sharing a client name form one client-facing model.
  The sell rates are the **highest** enabled provider-model cost in that group × (1 + profit%/100), per 1M
  tokens (in / cache / out). The user is always charged from those "user rates", even if a cheaper provider
  actually served. Internally we record the **real** serving provider-model cost; margin = sell − real cost.
- **Cost from usage:** cost is computed from the provider `usage` object
  (`prompt_tokens`, `completion_tokens`, `prompt_tokens_details.cached_tokens`); reasoning tokens are
  already inside `completion_tokens`.
- **Price/profit versioning:** changing a provider-model cost or the global profit% writes a history row
  and only affects **new** requests. Each request snapshots the user rates, profit%, and real provider
  rates it used, so old requests/charges never change.
- **Routing:** ordered `priority` per provider-model, failover to next on error/quota.
- **Budget:** reserve estimate at start (user credit + provider budget), settle actual at end, refund on
  failure. Overage may push user slightly negative.
- **Idempotency:** `Idempotency-Key` (API) + chat fingerprint; store full answer, replay on duplicate.
- **Failover cutoff:** only before first token sent to client.
- **Identity:** unified `users` + credit; API keys (hashed, self-service) + chat login (JWT).
- **API:** OpenAI-compatible `/v1/chat/completions`, `/v1/models`.
- **Usage trace:** user dashboard shows balance, total spent, transaction history, and per-request usage
  (model, tokens, charged sell cost, status, timestamp). Real provider identity never exposed to clients.
- **Wallet / test budget:** every balance change is a `credit_transactions` row
  (topup / test_budget / usage / refund) — no direct balance edits. Admin grants test budget as a
  recorded transaction visible to both admin and user.
- **Privacy / NER:** the service only routes; request content is not read or persisted (only token
  counts, costs, and timing). Optional per-user NER mode redacts names before the provider call and adds
  extra cost + response time.
- **Payments:** manual bank transfer, admin approval (adjustable), email + queue alert.
- **Signup:** seeded accounts in Step 1; email/password signup later; Google OAuth last.
- **Currency:** single configured currency.

## Data model (reference)
- `users(id, email, password_hash, credit_balance, is_admin, status, ner_enabled, created_at)`
- `api_keys(id, user_id, key_prefix, key_hash, revoked, created_at)`
- `providers(id, name, base_url, api_key_enc, budget_remaining, currency, status, created_at)`
- `provider_models(id, provider_id, upstream_model_id, client_model_name, cost_in, cost_cache, cost_out, priority, enabled, status)`
  — all costs are per 1M tokens (cost_cache applies to cached prompt tokens); `client_model_name` is the
  only name clients see (provider models sharing it are one client-facing model)
- `provider_model_cost_history(id, provider_model_id, cost_in, cost_cache, cost_out, effective_at, created_at)`
- `pricing_settings(id=1, profit_percent, updated_at)` — single global profit %
- `profit_history(id, profit_percent, effective_at, created_at)`
- `conversations(id, user_id, client_model_name, title, created_at)`
- `messages(id, conversation_id, role, content, created_at)`
- `requests(id, user_id, idempotency_key, fingerprint, surface, client_model_name, provider_model_id,
  status, estimate_sell, estimate_cost, actual_sell, actual_cost, profit_percent,
  user_cost_in, user_cost_cache, user_cost_out, provider_cost_in, provider_cost_cache, provider_cost_out,
  prompt_tokens, completion_tokens, cached_tokens, response_text, error,
  created_at, completed_at, UNIQUE(user_id, idempotency_key))`
- `credit_transactions(id, user_id, kind[topup|test_budget|usage|refund], amount, balance_after,
  request_id, note, created_at)` — user wallet ledger; every balance change is a row (no direct edits)
- `provider_transactions(id, provider_id, kind[topup|reserve|settle|refund], amount, balance_after,
  request_id, created_at)` — provider budget audit
- `bank_accounts(id, bank_name, account_name, account_number, iban, swift, currency, enabled)`
- `payment_requests(id, user_id, amount, currency, reference_code UNIQUE,
  status[pending|approved|rejected], paid_at, credited_amount, note, created_at, reviewed_at)`

---

## Step 1 — Monorepo + both sites login
**Goal:** both sites run; admin logs in with admin pass, user logs in with user pass (seeded).
**Build:** pnpm monorepo, `packages/core` (Drizzle + Postgres + Zod config), `apps/admin`,
`apps/user`; seed one admin and one user; seed one API key for the user (raw `sk-...` printed once in
the seed output); JWT cookie login on each site; admin-only guard on admin.
**Tests:** admin login success/fail; user login success/fail; admin route rejects non-admin; seeded API
key authenticates.
**You verify:** `pnpm dev`; open admin site → log in with seeded admin; open user site → log in with
seeded user; wrong password is rejected; copy the seeded `sk-...` key for later steps.
**Gate:** reply `step 1 was good`.

## Step 2 — Admin: providers
**Goal:** admin defines a provider with base URL, token, and budget.
**Build:** `providers` admin CRUD UI: name, base_url, api_key (write-only, encrypted at rest),
budget_remaining, currency, status.
**Tests:** create/list/update/delete; token encrypted and never returned by GET.
**You verify:** create a provider with URL + token + budget; confirm it lists with budget; token hidden.
**Gate:** reply `step 2 was good`.

## Step 3 — Admin: provider models + pricing
**Goal:** per provider, define upstream models with cost per 1M tokens and priority.
**Build:** `provider_models` CRUD on the global Models page: upstream_model_id, **client_model_name**
(the only name clients see), cost_in, cost_cache, cost_out (all per 1M tokens), priority, enabled. The
provider's real model id (e.g. `deepseek-v4.1-flash`) is what we send upstream; the client never sees it.
Every create/update writes a `provider_model_cost_history` row (only new requests use the new cost).
**Cost formula (used from Step 6 on):** using the provider `usage` object
(`prompt_tokens`, `completion_tokens`, `prompt_tokens_details.cached_tokens`):
`cost = cost_in*(prompt_tokens - cached_tokens)/1e6 + cost_cache*cached_tokens/1e6 + cost_out*completion_tokens/1e6`.
Reasoning tokens are already inside `completion_tokens`, so they are not billed twice.
**Tests:** create/list/update/delete; priority ordering; disabled excluded; cost formula with cached tokens;
cost history row written on change.
**You verify:** add two models to one provider with different cost/priority; see them ordered.
**Gate:** reply `step 3 was good`.

## Step 4 — Client catalog + `/v1/models`
**Goal:** expose the deduped client-facing model list with computed sell prices. There is no separate
public-model page: the client name comes from each provider model's `client_model_name`.
**Build:** group provider models by `client_model_name`; `GET /v1/models` returns one entry per name with
sell rates = highest enabled group cost × (1 + global profit%). Also shown read-only on the user site.
**Tests:** two provider models sharing a client name → `/v1/models` returns it once; sell price uses the
highest group cost × (1+profit%); profit change writes history and does not alter past requests.
**You verify:** give two provider models the same client name; call `GET /v1/models`; see one entry with
the computed price.
**Gate:** reply `step 4 was good`.

## Step 5 — Admin users + test-budget grants + wallet + user dashboard
**Goal:** admin sees registered users and their budget and can grant test budget as a recorded
transaction; user sees balance and transaction history on a dashboard. No direct balance edits.
**Build:**
- Admin **Users** page: list users with email, current credit, and transaction count.
- Admin **Grant test budget** action: amount + note → inserts `credit_transactions(kind=test_budget)`,
  increments `credit_balance` in the same DB transaction. No raw "set balance" control.
- Accounting engine: reserve/settle/refund writing `credit_transactions(kind=usage|refund)` and
  `provider_transactions`; atomic `UPDATE ... WHERE balance >= hold`, user→provider lock order.
- User **Dashboard**: current balance, total spent, and transaction list (topup / test_budget / usage /
  refund) with amount, `balance_after`, note, timestamp.
**Tests:** grant test_budget adds credit + writes a transaction; reserve holds; settle actual; refund on
failure; overage → small negative; insufficient credit → 402; exhausted provider skipped; no endpoint can
set balance directly.
**You verify:** `pnpm test` all green; in admin, see the seeded user and grant them test budget; log in as
that user and see the balance + the test_budget transaction on the dashboard.
**Gate:** reply `step 5 was good`.

## Step 6 — Non-streaming completions + routing + idempotency
**Goal:** real `POST /v1/chat/completions` (non-stream) that routes, charges once, replays duplicates.
**Build:** resolve client model → idempotency lookup → reserve → route by priority with failover (no bytes
sent yet) → call upstream via `fetch` → settle (writes `usage` transaction) → store request/response;
duplicate key replays.
**Tests:** single provider success; first errors → second used, one charge; duplicate key → replay with
one upstream call; insufficient credit 402; all exhausted 503.
**You verify:** POST twice with the seeded `sk-...` key and same `Idempotency-Key`; confirm one charge
and identical response; kill first provider and confirm failover.
**Gate:** reply `step 6 was good`.

## Step 7 — User: chat site + per-request price trace
**Goal:** user can chat with a client model on the site and see the price of every request.
**Build:** conversations/messages endpoints + chat page (login, pick client model, send, history) using
the non-stream engine; chat fingerprint idempotency; **Usage page** listing each of the user's requests
with model, token usage, charged sell cost, status, timestamp, and running total; dashboard spend total
reflects these usage transactions.
**Tests:** conversation create; message append; history load; fingerprint dedupe; usage list returns the
request with correct `actual_sell`; dashboard total spent equals sum of usage transactions.
**You verify:** chat on the user site with a model; open the Usage page and see each request + its price;
reload to confirm history persists; dashboard shows the consumed amount.
**Gate:** reply `step 7 was good`.

## Step 8 — Streaming + failover cutoff + store-then-replay
**Goal:** token streaming with correct retry behavior and no double charge (upgrades the chat UX).
**Build:** SSE passthrough; persist full answer; duplicate while running → `pending`; once finished →
replay; failover only before first token; stale-`pending` sweeper refunds holds.
**Tests:** stream success; duplicate mid-stream → pending then replay; error after first token → no
failover + settle; sweeper refunds stale pending.
**You verify:** stream a chat, cut network mid-stream, retry same key; stored answer replays; charged once.
**Gate:** reply `step 8 was good`.

## Step 9 — User: self-service API keys + "Use in Kilo"
**Goal:** user creates/lists/revokes API keys and can copy a ready-to-use client config; admin can override.
**Build:** `api_keys` self-service in user site (raw key shown once, stored hashed; list prefix; revoke)
+ admin override; a **"Use in Kilo / external client"** panel showing base URL (`https://<host>/v1`),
the user's token, and the client model name, with a copy button.
**Tests:** create returns raw once; key auth works; revoke blocks; admin override; panel returns base
URL + model list.
**You verify:** create a token on the user site; open the "Use in Kilo" panel; configure Kilo (base URL +
token + model) and send a request; revoke the token and confirm it is blocked.
**Gate:** reply `step 9 was good`.

## Step 10 — Payments (manual bank transfer)
**Goal:** user requests top-up, claims payment, admin approves/rejects, balance updates.
**Build:** `bank_accounts` admin config; `payment_requests` create (arbitrary amount + unique reference
code) → claim (reference code + paid_at) → admin queue + email alert → approve (adjustable
credited_amount) / reject (note); `credit_transactions(kind=topup)` on approval.
**Tests:** create → claim → approve credits; reject no-op; duplicate claim blocked.
**You verify:** user creates top-up and claims; admin sees queue/email and approves; user balance rises.
**Gate:** reply `step 10 was good`.

## Step 11 — User signup (email/password)
**Goal:** new users register on the user site.
**Build:** register/login flow, validation, duplicate-email handling; new users start with 0 credit.
**Tests:** register success; duplicate email rejected; new user can log in and sees 0 balance.
**You verify:** register a new user, log in, confirm 0 balance and empty chat.
**Gate:** reply `step 11 was good`.

## Step 12 — Google OAuth + admin metrics
**Goal:** Google sign-in for the user site; usage/margin reporting for admin.
**Build:** Google OAuth login/link; admin dashboards for usage and margin per provider/model/user;
exhausted-provider alerts; final validation pass.
**Tests:** OAuth callback creates/links user; margin aggregation (sell − cost) per provider/model.
**You verify:** sign in with Google; generate usage and margin reports; trigger an exhausted alert.
**Gate:** reply `step 12 was good`.

## Step 13 — Privacy page + optional NER name anonymization
**Goal:** tell users the service only routes requests (we do not read or store their data), and offer an
optional NER mode that replaces person/place names before the request leaves for the provider.
**Build:**
- User site **Privacy** page (`/privacy`, Persian, RTL): explains routing-only behavior, that request
  content is not read or persisted (only token counts/costs/timing are stored), and that the optional NER
  mode exists for extra security.
- Per-user setting `ner_enabled` (default off) on the dashboard. When on, before calling the provider,
  run NER over the messages, replace detected names with placeholders (e.g. `[NAME_1]`), and send the
  redacted payload upstream. The stored request/response keeps the redacted text.
- NER cost + latency: the NER step adds a model call, so it **increases response time** and **costs
  extra**; record a surcharge on the request and show it in the user's usage/cost.
**Tests:** privacy page renders; toggle persists; with NER on, upstream payload contains placeholders and
not the original names; surcharge is recorded on the request.
**You verify:** open `/privacy`; enable NER; send a message containing a name; confirm the provider
receives placeholders and the usage shows the surcharge/extra time.
**Gate:** reply `step 13 was good` (plan complete).

---

## Failure modes (reference)
- All providers exhausted/disabled → `503` (no hold taken).
- Insufficient user credit → `402`.
- Upstream timeout before first token → failover; after → error + settle partial.
- Crash mid-request → `pending` row; duplicate returns `pending`; sweeper marks stale failed + refunds.
- Payment: operator must verify reference code in the bank statement before approving.

## Out of scope
- Online card/payment gateway (Stripe etc.) — manual bank transfer only.
- Multi-tenant orgs, per-key rate limiting, full SPA billing.
- Token-level stream resume/offset (store-then-replay chosen).