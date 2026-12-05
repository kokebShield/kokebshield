# Safe Path Backend — Explained in Plain Language

**Audience:** Jemmy (Platform & Backend)  
**How this document was verified:** Every file path, route, table, security claim, test count, and limitation below comes directly from reading the repository files and running local checks in this session. Wherever something was **not** checked or **not** built yet, this document says so explicitly.

---

## 1. The 60-Second Summary

Safe Path is a hackathon prototype for reporting gender-based violence (GBV) and connecting survivors with support services, hidden behind a neutral calculator shell called **Calc Plus** (I read `README.md`).  
So far, the **backend API and database foundation are built**: a Fastify server in `backend/`, PostgreSQL 16 schema with migrations in `backend/src/db/`, synthetic seed data, zero-key-storage encrypted "passport" endpoints, two-factor staff login with role checks, k-anonymized gap analytics, Ed25519 receipt signing, and a typed frontend API helper with offline fallback (I read `backend/src/app.ts`, `backend/src/db/schema.ts`, and `frontend/web/src/lib/api.ts`).  
What is **not** built yet: the actual Calc Plus UI and quick-exit/encryption logic on the survivor web app (Elsa and Sosi), the institution portal UI screens (Sosi and Jemmy), real support content/translations and on-device text classification (Sosena), and any live SMS, USSD, alert dispatch, or server LLM connections (I read `frontend/web/src/main.tsx`, `frontend/portal/src/App.tsx`, `packages/nlp/src/index.ts`, and `backend/src/modules/ai/service.ts`).  
All data in the database and fixtures is 100% synthetic placeholder data, and several routes (`ai`, `ussd`, `sms`, `alerts`) and build guards (`check:palette`, `check:disguise`) are stubs or simulations (I read `backend/src/db/seed/index.ts`, `scripts/check-palette.ts`, and `scripts/check-disguise-bundle.ts`).

---

## 2. Status Table of Every Feature

| Feature                                    | What it does in one sentence                                                                                                                 | Status                                                                | Where the code is                                                                                                                          | How I know                                                                                                                                                                                            |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo scaffold & tooling                    | pnpm workspace, strict TypeScript, ESLint, Prettier, Lefthook git hooks, gitleaks config                                                     | **Working and tested**                                                | `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `lefthook.yml`, `.gitleaks.toml`                                              | I read `package.json`, `lefthook.yml`, `.gitleaks.toml`; I ran `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, and `gitleaks` via Docker and saw all exit `0`.                                    |
| Shared contracts & fixtures                | Zod validation schemas, shared constants/routes, and offline mock data used by backend & frontend                                            | **Working and tested**                                                | `packages/shared/src/`                                                                                                                     | I read `packages/shared/src/constants.ts`, `enums.ts`, `schemas/*.ts`; I ran `pnpm test` and saw `packages/shared/src/shared.test.ts` pass (`4/4` tests).                                             |
| Database & migrations                      | 8 PostgreSQL tables with foreign keys, indexes, and SQL `CHECK` constraints managed by Drizzle ORM                                           | **Working and tested**                                                | `backend/src/db/schema.ts`, `backend/src/db/client.ts`, `backend/src/db/migrations/0000_init_schema.sql`                                   | I read `schema.ts` and `client.ts`; I ran `drizzle-kit check`, `drizzle-kit migrate`, and `11` backend integration test files against Docker Postgres and saw all pass.                               |
| Synthetic seed data                        | Idempotently inserts 12 fake support services and 6 fake staff role logins (refuses `NODE_ENV=production`)                                   | **Working but only tested with fake data**                            | `backend/src/db/seed/index.ts`, `scripts/seed.ts`                                                                                          | I read both files; I ran `pnpm test` and saw `services.test.ts` (idempotent seed) and `securityAudit.test.ts` (`NODE_ENV=production` guard) pass.                                                     |
| Services directory                         | Public endpoints listing/filtering synthetic support services with HTTP `ETag` caching (`304`)                                               | **Working but only tested with fake data**                            | `backend/src/modules/services/`                                                                                                            | I read `routes.ts` and `service.ts`; I saw all `3` tests in `services.test.ts` pass. Only synthetic services exist (`verified_by: null`).                                                             |
| Passports (create, status, revoke, expiry) | Stores client-encrypted ciphertext under a 6-char code, verifies tokens/codeWords safely, and wipes ciphertext on revoke/expiry              | **Working and tested (no real client encryption UI yet)**             | `backend/src/modules/passports/` (`routes.ts`, `service.ts`, `stateMachine.ts`, `expiry.ts`), `scripts/expire-passports.ts`                | I read all 5 files; I saw `9` tests in `passports.test.ts` and `securityAudit.test.ts` pass using synthetic base64 bytes as mock ciphertext.                                                          |
| Staff login with MFA                       | Email + Argon2id password login, account lockout after 5 failures, TOTP 6-digit MFA, and session rotation                                    | **Working but only tested with fake data**                            | `backend/src/modules/staffAuth/` (`routes.ts`, `service.ts`), `backend/src/plugins/auth.ts`                                                | I read `routes.ts`, `service.ts`, and `auth.ts`; I saw `6` tests in `staffAuth.test.ts` pass using synthetic staff accounts.                                                                          |
| Roles & permissions (RBAC)                 | Maps 6 staff roles (`nurse`, `shelter_coordinator`, `legal_officer`, `counsellor`, `responder`, `admin`) to allowed actions & service scope  | **Working and tested**                                                | `backend/src/modules/staffAuth/rbac.ts`, `backend/src/plugins/auth.ts`                                                                     | I read `rbac.ts` and `auth.ts`; I saw table-driven tests across every route x all 6 roles pass in `securityAudit.test.ts` and `staffAuth.test.ts`.                                                    |
| Intake & redeem                            | Lets receiving facility staff redeem a passport by 6-char code, view metadata-only queue, and update status                                  | **Working but only tested with fake data**                            | `backend/src/modules/intake/`                                                                                                              | I read `routes.ts` and `service.ts`; I saw all `3` tests in `intake.test.ts` and `goldenPath.test.ts` pass.                                                                                           |
| Referrals                                  | Transfers a passport from one synthetic service to another (`referred`) while recording a referral row & audit log                           | **Working but only tested with fake data**                            | `backend/src/modules/referrals/`                                                                                                           | I read `routes.ts` and `service.ts`; I saw `referrals.test.ts` (`1/1`) pass.                                                                                                                          |
| Capacity updates                           | Lets owning service staff or admin change a synthetic service's `capacity_status` (`available`/`limited`/`full`/`paused`)                    | **Working but only tested with fake data**                            | `backend/src/modules/capacity/`                                                                                                            | I read `routes.ts` and `service.ts`; I saw `capacity.test.ts` (`1/1`) pass.                                                                                                                           |
| Gaps dashboard data                        | Counts passports grouped by region & service type and hides any cell with count `< 5` (`K_ANON_MIN = 5`)                                     | **Working and tested**                                                | `backend/src/modules/gaps/`, `backend/src/lib/kAnon.ts`                                                                                    | I read `kAnon.ts`, `gaps/service.ts`, and `gaps/routes.ts`; I saw `2` tests in `gaps.test.ts` plus region-filter isolation in `securityAudit.test.ts` pass.                                           |
| Audit log                                  | Records non-payload staff/auth actions (`action`, `object_type`, `object_id`) and lets `admin` read paginated entries                        | **Working and tested**                                                | `backend/src/modules/audit/`                                                                                                               | I read `routes.ts` and `service.ts`; I saw `audit.test.ts` (`1/1`) and `securityAudit.test.ts` pass.                                                                                                  |
| Live stream (SSE)                          | Pushes `heartbeat`, `passport.updated`, `referral.created`, and `alert.created` events over HTTP Server-Sent Events filtered by role/service | **Working and tested (single-process in-memory bus)**                 | `backend/src/modules/staffAuth/streamRoutes.ts`, `backend/src/lib/streamBus.ts`                                                            | I read `streamRoutes.ts`; I saw SSE tests pass in `intake.test.ts`, `alerts.test.ts`, and `securityAudit.test.ts`. Multi-instance scaling is not built.                                               |
| Evidence receipts                          | Signs a client-supplied 64-hex SHA-256 hash using Ed25519 and serves the verification public key (`503` if key env var is blank)             | **Working and tested (requires `RECEIPT_PRIVATE_KEY` env var)**       | `backend/src/modules/receipts/`, `scripts/gen-receipt-keys.ts`                                                                             | I read `receipts/routes.ts`, `receipts/service.ts`, and `receipts.test.ts`; I saw both receipt tests pass. `.env.example` leaves `RECEIPT_PRIVATE_KEY` blank.                                         |
| USSD / SMS / Alerts                        | Returns fake USSD menus, keyword SMS replies, and stores coarse region alerts without calling telecoms or dispatching help                   | **Simulated**                                                         | `backend/src/modules/ussd/`, `sms/`, `alerts/`, `backend/src/lib/gateways/sms.ts`                                                          | I read all 4 service/route implementations; every response returns `simulated: true`. I saw 1 test pass for each module.                                                                              |
| AI classification route                    | Route shell accepting text + opt-in; returns `"disabled"` fallback when `AI_ENABLED=false`, delegates to injected `LlmProvider` if enabled   | **Stub only**                                                         | `backend/src/modules/ai/`, `backend/src/lib/llm/` (`provider.ts`, `anthropic.ts` empty stub)                                               | I read `ai/routes.ts`, `ai/service.ts`, `provider.ts`, and `anthropic.ts`; `anthropic.ts` is `export {};` and `@anthropic-ai/sdk` is not installed.                                                   |
| Frontend API client with fallback          | Typed `fetch` wrapper for `frontend/web` that validates responses with Zod and falls back to mock fixtures offline or on 5xx                 | **Working but only tested with fake data**                            | `frontend/web/src/lib/api.ts`, `frontend/web/src/lib/api.test.ts`                                                                          | I read `api.ts`; I saw `4/4` unit tests pass using mocked `fetch`. It is **not** wired to real UI screens yet.                                                                                        |
| Docker setup                               | Multi-stage non-root Node 20 container for `backend` plus local PostgreSQL 16 + API `docker-compose.yml`                                     | **Working (Postgres verified; API container not booted standalone)**  | `docker-compose.yml`, `backend/Dockerfile`                                                                                                 | I read both files; I ran Docker `safepath-postgres` for all local DB tests. I did **not** build or boot the `api` service image via `docker compose up api`.                                          |
| GitHub Actions CI                          | Runs formatting, lint, typecheck, unit tests, build, guard scripts, audit, gitleaks, and Playwright smoke test on PR/push to `main`          | **Partial (config verified locally, not run on GitHub Actions here)** | `.github/workflows/ci.yml`                                                                                                                 | I read `.github/workflows/ci.yml`; all local steps pass except `ci.yml` does **not** run `pnpm test:api-golden` and runs stubbed guard scripts. I did not watch a live GitHub Actions runner execute. |
| Guard scripts (`palette`, `disguise`)      | Intended to block forbidden colours and sensitive GBV words in the web entry bundle                                                          | **Stub only**                                                         | `scripts/check-palette.ts`, `scripts/check-disguise-bundle.ts`                                                                             | I read both files; each literally prints `TODO (owner: Sosi / Elsa)` and calls `process.exit(0)`. (I inspected `frontend/web/dist` manually instead.)                                                 |
| Documentation                              | Architecture, API contracts, setup guide, backend handoff, review checklist, HTTP examples, threat model                                     | **Mixed (backend docs complete; teammate docs still TODO)**           | `docs/` (`API.md`, `SETUP.md`, `BACKEND_HANDOFF.md`, `BACKEND_REVIEW_CHECKLIST.md`, `api.http`, `KNOWN_LIMITATIONS.md`, `THREAT_MODEL.md`) | I read those docs; backend docs match code closely (with minor example ID/docs typos noted in Section 11), while `docs/THREAT_MODEL.md` is still `TODO`.                                              |
| Web & Portal frontend apps                 | `frontend/web` renders `Calc Plus` stub; `frontend/portal` renders `Institution Portal (SYNTHETIC DEMO)` stub                                | **Stub only**                                                         | `frontend/web/src/`, `frontend/portal/src/App.tsx`, `frontend/web/src/lib/quickExit.ts`                                                    | I read `frontend/web/src/main.tsx`, `boot.ts`, `app/index.tsx`, `quickExit.ts`, and `frontend/portal/src/App.tsx`. Real UI workflows are not built yet.                                               |

---

## 3. How the Whole System Fits Together

```mermaid
flowchart LR
  subgraph Shared["packages/shared (@safe-path/shared)"]
    S1["Zod Schemas, Routes,\nConstants & Synthetic Fixtures"]
  end

  subgraph Web["frontend/web (Calc Plus PWA)"]
    W1["CalcRoot Entry Shell\n(renders 'Calc Plus' only)"]
    W2["Lazy Chunk src/app\n(STUB - not wired)"]
    W3["src/lib/api.ts\n(Typed fetch + fixture fallback)"]
  end

  subgraph Portal["frontend/portal (Institution UI)"]
    P1["PortalApp Shell\n(SYNTHETIC DEMO placeholder,\nno API calls wired yet)"]
  end

  subgraph API["backend (@safe-path/api - Fastify v5)"]
    A1["Public Routes:\n/health, /services, /passports,\n/receipts, /ai, /ussd, /sms, /alerts"]
    A2["Staff Routes:\n/auth/*, /staff/* (intake, referrals,\ncapacity, gaps, audit, SSE)"]
    A3["Background Worker:\nexpireStalePassports() every 60s"]
  end

  subgraph DB["PostgreSQL 16 + Drizzle ORM"]
    D1["8 tables: services, staff_users,\nsessions, passports, passport_events,\nreferrals, audit_log, alerts"]
  end

  Shared -->|"types & schemas"| Web
  Shared -->|"types & schemas"| Portal
  Shared -->|"validation & constants"| API
  W3 -.->|"READY BUT UNCONNECTED\n(HTTP JSON, credentials: omit)"| A1
  P1 -.->|"NOT CONNECTED YET\n(needs credentials: include + CSRF)"| A2
  A1 --> D1
  A2 --> D1
  A3 --> D1
```

**Plain-language explanation (verified by reading `backend/src/app.ts`, `frontend/web/src/main.tsx`, `frontend/web/src/lib/api.ts`, `frontend/portal/src/App.tsx`):**

- **`packages/shared`** is the shared dictionary. Both the backend and frontends import route URLs (`/api/v1/...`), allowed enum values (like staff roles and passport statuses), and Zod validation rules from here so frontend and backend cannot disagree on field names.
- **`backend`** is a Fastify HTTP server mounted under `/api/v1`. Every request passes through Helmet security headers, CORS origin checking, global rate limiting, Zod input/output validation, and a central safe error handler before hitting a module's database logic in Drizzle ORM.
- **`frontend/web`** currently boots `CalcRoot`, which renders `<main>Calc Plus</main>` and lazy-loads `src/app/index.tsx` only if the URL hash is `#__boot`. Even though `frontend/web/src/lib/api.ts` exists and works in unit tests, **nothing in `CalcRoot` or `src/app/index.tsx` imports `api.ts` yet**, and the client WebCrypto encryption module (`frontend/web/src/lib/crypto/`) is still an empty `.gitkeep` folder.
- **`frontend/portal`** currently renders static text `"Institution Portal (SYNTHETIC DEMO)"` and makes **zero** network requests to `/api/v1/auth/*` or `/api/v1/staff/*` yet.
- **External services (SMS, USSD, AI, police/responders):** **None are connected.** `ussd` and `sms` return hardcoded synthetic strings; `alerts` only notifies connected SSE browsers in memory; and `ai` returns a `"disabled"` message while `AI_ENABLED=false`.

---

## 4. The Passport Flow, Step by Step

A **passport** is a short-lived digital handoff ticket that carries encrypted information from a survivor to one chosen support service for up to `24` hours (`PASSPORT_TTL_HOURS = 24`).

1. **Step 1 — Survivor creates a passport**
   - **Who:** Survivor's browser (`frontend/web` — currently simulated via API tests/`api.http` until Elsa builds WebCrypto).
   - **API route:** `POST /api/v1/passports`
   - **Data sent:** `{ ciphertext, iv, scopes, routing, codeWord?, consent: true }`. `ciphertext` must be valid base64 decoding to `<= 32,768` bytes (`44,000` chars max), `iv` must decode to `12` bytes, `routing` must match an existing `services.id`, and `consent` must literally be `true`.
   - **What the server stores:** A new `passports` row with a randomly generated 6-character unambiguous `code` (`crypto.randomInt` over `23456789ABCDEFGHJKMNPQRSTUVWXYZ` — excluding `0, O, 1, I, L`), `ciphertext`, `iv`, `scopes`, `routing`, `status: 'issued'`, SHA-256 hash of a freshly generated 32-byte `revokeToken`, optional Argon2id hash of `codeWord`, and `expires_at` (`now + 24h`), plus an `'issued'` row in `passport_events`. Returns `{ id, code, expiresAt, revokeToken }` **once** (`201`).
   - **What the server does NOT see:** Plaintext survivor content, plaintext `revokeToken` (after returning it once), or any AES decryption key.
   - **Files:** `backend/src/modules/passports/routes.ts`, `service.ts`, `backend/src/lib/codes.ts`, `backend/src/lib/crypto.ts`.

2. **Step 2 — Receiving institution redeems the passport**
   - **Who:** Authenticated + MFA-verified staff (`nurse`, `shelter_coordinator`, `legal_officer`, `counsellor`, or `admin`).
   - **API route:** `POST /api/v1/staff/passports/redeem` (with session cookie, allowlisted `Origin`, and `x-safepath-csrf: 1`).
   - **Data sent:** `{ code: "2A3B4C" }`.
   - **What the server does & stores:** Verifies the staff member's `serviceId === passport.routing` (unless `admin`), checks that it isn't revoked or expired (if expired, wipes `ciphertext` & `iv` to `NULL` and returns `410 GONE`), updates status `'issued' -> 'redeemed'`, logs `'redeemed'` in `passport_events` and `'passport.redeemed'` in `audit_log`, publishes `'passport.updated'` on the SSE stream bus, and returns `{ id, status: 'redeemed', ciphertext, iv, scopes, routing, createdAt, expiresAt }`. Later, staff can update status (`accepted`, `referred`, `closed`) via `PATCH /api/v1/staff/passports/:id/status` or refer to another service via `POST /api/v1/staff/referrals`.
   - **What the server does NOT see:** Still no plaintext or decryption key — the server only hands the `ciphertext` and `iv` back to the receiving staff browser.
   - **Files:** `backend/src/modules/intake/routes.ts`, `intake/service.ts`, `backend/src/modules/passports/stateMachine.ts`, `referrals/service.ts`.

3. **Step 3 — Survivor checks passport status**
   - **Who:** Survivor using the 6-char `code` plus either `revokeToken` OR optional `codeWord`.
   - **API route:** `POST /api/v1/passports/status`
   - **Data sent:** `{ code, revokeToken }` or `{ code, codeWord }`.
   - **What the server checks & stores:** Always runs constant-time comparison (`constantTimeEqualHex` for token hashes, or `verifySecretArgon2id` with a dummy hash when absent/missing) so wrong code, wrong token/codeWord, revoked, and expired return the same `401` body. If valid and expired, wipes `ciphertext`/`iv` to `NULL` and logs `'expired'`; otherwise logs `'status_checked'` in `passport_events` and returns `{ status, expiresAt, updatedAt }`.
   - **What the server does NOT see:** Neither `ciphertext` nor `iv` is returned on status checks, and no plaintext `codeWord` is stored.
   - **Files:** `backend/src/modules/passports/routes.ts`, `passports/service.ts`.

4. **Step 4 — Survivor revokes (or background worker expires) the passport**
   - **Who:** Survivor (`DELETE /api/v1/passports/:id` with `{ revokeToken }`) OR automatic `startPassportExpiryWorker` every 60s / `scripts/expire-passports.ts`.
   - **What the server stores:** Sets `status = 'revoked'` (or `'expired'`), overwrites `ciphertext = NULL` and `iv = NULL` in Postgres inside a transaction, and writes `'revoked'` (or `'expired'`) to `passport_events`. Returning `{ id, status: 'revoked', revokedAt }`.
   - **What the server does NOT see:** Plaintext or key; after wipe, the server doesn't even hold the ciphertext anymore.
   - **Files:** `backend/src/modules/passports/routes.ts`, `passports/service.ts`, `passports/expiry.ts`.

**What is still missing for real end-to-end browser encryption (NOT built yet):**

- **Client-side AES-256-GCM encryption & decryption:** `frontend/web/src/lib/crypto/` is empty (owned by **Elsa**), and `frontend/portal` has no client-side decryption screen yet (**Sosi / Jemmy**).
- **Out-of-band key handoff:** Currently, the backend assumes the browser creates a 256-bit key, encrypts before calling `POST /api/v1/passports`, and passes that key via QR code or URL `#` fragment (which browsers don't send in HTTP requests). Neither `frontend/web/src/lib/qr.ts` (owned by **Elsa / Sosi**) nor the passport creation/redeem UI exists yet.

---

## 5. Every API Route

All 24 routes are mounted under `/api/v1` (verified by reading `backend/src/app.ts` and `packages/shared/src/constants.ts`):

| Method + path                              | Who can call it                                                                | What it does                                                                                      | Real / Simulated / Stub          | How it is protected                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health`                       | Public                                                                         | Returns `{ "status": "ok" }`                                                                      | **Real**                         | Global rate limit (`100/min`), Zod output schema                                                           |
| `GET /api/v1/services`                     | Public                                                                         | Lists paginated synthetic services with filters (`type`, `region`, `language`, `capacity_status`) | **Real DB (Synthetic data)**     | Zod query/response schemas, global rate limit (`100/min`), ETag                                            |
| `GET /api/v1/services/:id`                 | Public                                                                         | Returns one synthetic service by ID or `404`                                                      | **Real DB (Synthetic data)**     | Zod param/response schemas, global rate limit (`100/min`), ETag                                            |
| `POST /api/v1/passports`                   | Public                                                                         | Creates encrypted passport row + 6-char code + one-time `revokeToken`                             | **Real DB**                      | Zod size/base64/12-byte IV/consent checks, `64 KiB` bodyLimit, `10/min/IP`                                 |
| `POST /api/v1/passports/status`            | Public                                                                         | Checks passport status with `code` + (`revokeToken` or `codeWord`)                                | **Real DB**                      | Zod check, `16 KiB` bodyLimit, `10/min/IP` + `10/min/code`, constant-time verify, uniform `401`            |
| `DELETE /api/v1/passports/:id`             | Public (with `revokeToken`)                                                    | Revokes passport & wipes `ciphertext` + `iv` to `NULL`                                            | **Real DB**                      | UUID param + token Zod check, `16 KiB` bodyLimit, `10/min/IP`, constant-time verify, state machine         |
| `POST /api/v1/ai/classify`                 | Public                                                                         | Safely returns disabled message when `AI_ENABLED=false`                                           | **Stub (Route shell)**           | Zod validation, `20/min/IP` rate limit; zero outbound calls unless `AI_ENABLED=true` & provider injected   |
| `POST /api/v1/receipts/sign`               | Public                                                                         | Ed25519 signs a 64-char SHA-256 hex digest (`503` if key env blank)                               | **Real (Needs dev key)**         | Strict 64-hex Zod validation, `15/min/IP` rate limit, stores nothing in DB                                 |
| `GET /api/v1/receipts/public-key`          | Public                                                                         | Returns Ed25519 SPKI PEM public key & `keyId` (`503` if key env blank)                            | **Real (Needs dev key)**         | Zod response schema, global rate limit (`100/min`)                                                         |
| `POST /api/v1/ussd`                        | Public                                                                         | Returns fake CON/END USSD text menu                                                               | **Simulated**                    | Zod validation, `30/min/IP` rate limit, stores nothing                                                     |
| `POST /api/v1/sms/inbound`                 | Public                                                                         | Maps keyword (`HELP`, `CARE`, `SHELTER`, `LEGAL`) to fake reply                                   | **Simulated**                    | Zod validation (no phone field), `30/min/IP` rate limit, stores nothing                                    |
| `POST /api/v1/alerts`                      | Public                                                                         | Saves coarse alert (`kind`, `regionCoarse`) & pushes to SSE responders                            | **Simulated**                    | Zod validation (coarse region only), `10/min/IP` rate limit, no auto-dispatch                              |
| `POST /api/v1/auth/login`                  | Public (Staff creds)                                                           | Checks Argon2id password, sets pre-MFA `sp_staff_session` cookie                                  | **Real DB (Synthetic accounts)** | Zod check, allowlisted `Origin` + `x-safepath-csrf: 1`, `10/min/IP`, lockout (`423`) after 5 fails         |
| `POST /api/v1/auth/mfa`                    | Staff (pre-MFA cookie)                                                         | Verifies 6-digit TOTP and rotates session cookie to `mfa_verified=true`                           | **Real DB (Synthetic accounts)** | Pre-MFA session cookie + CSRF guard, `10/min/IP`, AES-GCM decrypted secret check                           |
| `POST /api/v1/auth/logout`                 | Staff (any active session)                                                     | Deletes session row from DB and clears cookie                                                     | **Real DB**                      | Session cookie + CSRF guard (`Origin` + `x-safepath-csrf: 1`), global rate limit                           |
| `GET /api/v1/auth/me`                      | Staff (any active session)                                                     | Returns current staff `id`, `serviceId`, `role`, `email`, `mfaVerified`                           | **Real DB**                      | Session cookie validation + 30m idle / 4h expiry check, global rate limit                                  |
| `POST /api/v1/staff/passports/redeem`      | Staff (`nurse`, `shelter_coordinator`, `legal_officer`, `counsellor`, `admin`) | Fetches ciphertext/iv once and transitions passport `'issued' -> 'redeemed'`                      | **Real DB**                      | MFA-verified session + CSRF + `passport:redeem` + service-ownership check + `20/min/staff` & `10/min/code` |
| `GET /api/v1/staff/intake`                 | Staff (clinical/support + `admin`)                                             | Returns metadata-only passport queue (excludes `ciphertext`, `iv`, `code`)                        | **Real DB**                      | MFA-verified session + `intake:read` + scoped to `staff.serviceId` (except `admin`)                        |
| `PATCH /api/v1/staff/passports/:id/status` | Staff (clinical/support + `admin`)                                             | Updates passport status (`accepted`, `referred`, `closed`)                                        | **Real DB**                      | MFA-verified session + CSRF + `passport:status:update` + service scope + state machine (`409`)             |
| `POST /api/v1/staff/referrals`             | Staff (clinical/support + `admin`)                                             | Refers passport to another service, sets `routing = toServiceId`, emits SSE                       | **Real DB**                      | MFA-verified session + CSRF + `referral:create` + service scope + target service exists + differs          |
| `PATCH /api/v1/staff/service/capacity`     | Staff (clinical/support + `admin`)                                             | Updates owning staff member's `services.capacity_status`                                          | **Real DB**                      | MFA-verified session + CSRF + `capacity:update` + updates only `staff.serviceId`                           |
| `GET /api/v1/staff/gaps`                   | Staff (`responder`, `admin`)                                                   | Returns region x serviceType passport counts (`count: null` if `< 5`)                             | **Real DB**                      | MFA-verified session + `gaps:read` + `applyKAnonymity(..., 5)`                                             |
| `GET /api/v1/staff/audit`                  | Staff (`admin` only)                                                           | Lists paginated `audit_log` event rows                                                            | **Real DB**                      | MFA-verified session + `audit:read` (`admin` only), `audit_log` has zero payload columns                   |
| `GET /api/v1/staff/stream`                 | Staff (any MFA-verified role)                                                  | Opens SSE stream pushing filtered real-time events                                                | **Real (In-memory bus)**         | MFA-verified session; `alert.created` sent only to `responder`/`admin`, others scoped by `serviceId`       |

---

## 6. The Database

Verified by reading `backend/src/db/schema.ts` and `backend/src/db/migrations/0000_init_schema.sql`:

| Table             | What it stores (plain words)                                                                                                                                                                                  | What it deliberately does NOT store                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `services`        | Synthetic support organisations (`id`, `type`, multi-lang `names` JSON, `region`/`zone`/`woreda`/`landmark`, fake `phone_public`, `hours`, `languages`, `capacity_status`, `synthetic` flag).                 | Real provider directory entries (`verified_by` is `NULL`, `synthetic = true`).                                |
| `staff_users`     | Staff `id` (UUID), `service_id`, `role` (`CHECK` enum), `email`, Argon2id `password_hash`, AES-256-GCM encrypted `totp_secret_enc`, `failed_attempts`, `locked_until`.                                        | Plaintext passwords or plaintext TOTP secrets.                                                                |
| `sessions`        | SHA-256 `token_hash` (PK), `staff_id`, `mfa_verified` boolean, `last_active_at`, `expires_at`, `created_at`.                                                                                                  | Raw cookie session token strings.                                                                             |
| `passports`       | `id`, random 6-char `code`, client-encrypted `ciphertext`, 12-byte base64 `iv`, `scopes`, target `routing` service ID, `status`, optional Argon2id `code_word_hash`, SHA-256 `revoke_token_hash`, timestamps. | Decryption keys, plaintext survivor info, survivor names/phones/IPs, or plaintext `codeWord` / `revokeToken`. |
| `passport_events` | Consent/lifecycle timeline (`passport_id`, `service_id`, `event` type like `issued`/`redeemed`/`revoked`/`expired`, `at`).                                                                                    | Request bodies, payloads, IPs, or decryption keys.                                                            |
| `referrals`       | Warm handoff links (`passport_id`, `from_service_id`, `to_service_id`, `status`, timestamps; DB `CHECK` prevents self-referral).                                                                              | Notes, messages, diagnoses, or survivor contact details.                                                      |
| `audit_log`       | Staff event metadata (`actor_staff_id`, `action` string, `object_type`, `object_id`, `at`).                                                                                                                   | Request headers, bodies, IPs, ciphertext, passwords, or TOTP codes.                                           |
| `alerts`          | Simulated alerts (`kind`: `'duress'\|'sos'\|'checkin'`, `region_coarse`, `status`, `created_at`).                                                                                                             | Phone numbers, GPS coordinates, street addresses, names, or messages.                                         |

**How passports expire and get wiped (`backend/src/modules/passports/expiry.ts`, `service.ts`, `intake/service.ts`):**

- On creation, `expires_at` is set to `created_at + 24 hours` (`CHECK (expires_at > created_at)`).
- Every `60,000 ms`, `startPassportExpiryWorker(db)` (started by `backend/src/server.ts`) updates any non-terminal passport (`issued`, `redeemed`, `accepted`, `referred`) whose `expires_at <= now` to `status = 'expired'`, **`ciphertext = NULL`**, **`iv = NULL`**, and records `'expired'` in `passport_events`.
- On-demand lazy enforcement also wipes expired rows inside `checkPassportStatus` (`POST /passports/status`) and `redeemPassport` (`POST /staff/passports/redeem`), and `scripts/expire-passports.ts` lets you trigger a sweep manually from the CLI.

---

## 7. Security and Privacy Features That Actually Exist

| Control                                   | What it protects against (1 sentence)                                                                                                                                   | Where in code                                                                                               | Proved by test                                                                                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Log redaction**                         | Prevents sensitive headers, cookies, bodies, IPs, ciphertext, IVs, passwords, tokens, and codes from ever writing into server logs.                                     | `backend/src/plugins/logger.ts` (`LOGGER_REDACT_PATHS`)                                                     | `passports.test.ts`, `securityAudit.test.ts` (real requests + forced `500` error log capture)                                                   |
| **Password & codeWord hashing**           | Stops database dumps from revealing staff passwords or optional passport codeWords using memory-hard Argon2id (`64 MiB`, `t=3`, `p=4`).                                 | `backend/src/lib/crypto.ts`, `modules/staffAuth/service.ts`, `modules/passports/service.ts`                 | `staffAuth.test.ts`, `passports.test.ts`, `securityAudit.test.ts`                                                                               |
| **Multi-factor auth (TOTP)**              | Blocks stolen staff passwords alone from accessing `/staff/*` routes by requiring a 6-digit authenticator code and rotating the session cookie.                         | `backend/src/modules/staffAuth/` (`routes.ts`, `service.ts`)                                                | `staffAuth.test.ts`, `securityAudit.test.ts`, `goldenPath.test.ts`                                                                              |
| **Hardened session cookies**              | Prevents JavaScript (`httpOnly`) and cross-site navigation (`SameSite=Strict`) from stealing sessions, while storing only SHA-256 hashes in DB with 30-min idle expiry. | `backend/src/plugins/auth.ts` (`setStaffSessionCookie`, `createStaffGuard`)                                 | `staffAuth.test.ts`, `securityAudit.test.ts`                                                                                                    |
| **CSRF protection**                       | Blocks forged browser requests from untrusted sites by requiring both an allowlisted `Origin` and `x-safepath-csrf: 1` on staff/auth mutations.                         | `backend/src/plugins/auth.ts` (`createCsrfGuard`, `requireCsrf`)                                            | `staffAuth.test.ts`, `securityAudit.test.ts`                                                                                                    |
| **Role-based access & service scoping**   | Ensures responders cannot read intake, clinicians cannot read admin audit logs, and one facility cannot touch another facility's passports or capacity.                 | `backend/src/modules/staffAuth/rbac.ts`, `intake/service.ts`, `referrals/service.ts`, `capacity/service.ts` | `staffAuth.test.ts`, `securityAudit.test.ts` (all routes x all 6 roles + unauth + pre-MFA), `capacity.test.ts`, `audit.test.ts`, `gaps.test.ts` |
| **Rate limiting & account lockouts**      | Slows brute-force guessing on passports (`10/min/IP` + `10/min/code`), staff logins (`10/min/IP` + exponential lockout after 5 fails), and API floods (`100/min`).      | `backend/src/plugins/rateLimit.ts`, `passports/routes.ts`, `intake/routes.ts`, `staffAuth/routes.ts`        | `passports.test.ts`, `staffAuth.test.ts`, `securityAudit.test.ts`                                                                               |
| **Safe headers, CORS & error scrubbing**  | Hides stack traces behind uniform `{ error: { code, message } }`, disables framing/scripts via Helmet CSP (`default-src 'none'`), and restricts CORS origins.           | `backend/src/plugins/helmet.ts`, `cors.ts`, `errors.ts`                                                     | `health.test.ts`, `securityAudit.test.ts`                                                                                                       |
| **Encrypted TOTP secrets at rest**        | Protects stored MFA seeds if the Postgres database leaks alone, using AES-256-GCM with fresh 96-bit IVs keyed by `APP_ENCRYPTION_KEY`.                                  | `backend/src/lib/crypto.ts` (`encryptAes256Gcm`), `staffAuth/service.ts`                                    | `staffAuth.test.ts` (`encrypts TOTP secrets with random 96-bit IVs at rest`)                                                                    |
| **k-Anonymity suppression**               | Stops attackers from inferring individual survivors in small districts on the gaps report by hiding any `(region, serviceType)` count below `5`.                        | `backend/src/lib/kAnon.ts`, `backend/src/modules/gaps/service.ts`                                           | `gaps.test.ts`, `securityAudit.test.ts` (includes filtered `?region=` query check)                                                              |
| **Data-minimised tables & key isolation** | Ensures a compromised API server or Postgres backup holds zero plaintext survivor messages, no phone numbers, and zero passport decryption keys.                        | `backend/src/db/schema.ts`, `packages/shared/src/schemas/passport.ts`                                       | `securityAudit.test.ts` (Drizzle schema introspection + receipts/SMS/USSD DB check)                                                             |

**What is NOT protected or NOT proven yet (be direct about these):**

- **Network / proxy metadata:** Node/Fastify or any future reverse proxy (Nginx, Cloudflare, load balancer) still sees client IP addresses at the TCP/TLS socket layer even though Pino does not log them. This is **not** an anonymity network (like Tor).
- **Client-side safety doesn't exist yet:** WebCrypto encryption, Calc Plus disguise routing, quick exit, auto-lock, and history protection are stubs. Even once built, web apps cannot erase browser history/OS caches or defeat spyware on the device (noted in `docs/KNOWN_LIMITATIONS.md`).
- **Passport endpoints trust clients:** Nothing stops an attacker who obtains the out-of-band key + 6-char code, and there is no proof-of-work or CAPTCHA on `POST /passports`.
- **In-memory limiters & SSE bus:** `CodeRateLimiter`, `StaffCodeLimiter`, `@fastify/rate-limit`, and `StaffStreamBus` live in Node memory. Restarting the API clears counters, and running `> 1` API instance splits rate limits and misses SSE events across workers.
- **No brute-force lockout on `/auth/mfa` beyond IP rate limit (`10/min`):** Staff login locks after 5 wrong password attempts, whereas MFA validation relies on the `10/min/IP` rate limit and 10-min pre-MFA session TTL (`backend/src/modules/staffAuth/routes.ts` & `service.ts` — no TOTP attempt counter in DB).
- **Secrets management in `.env.example`:** The local default `APP_ENCRYPTION_KEY` is all-zeros (`AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=`) and `RECEIPT_PRIVATE_KEY` is empty (so `/receipts/*` fails with `503` unless you run `gen-receipt-keys.ts`).

---

## 8. The Tests

I ran `pnpm test`, `pnpm test:api-golden`, and `pnpm e2e` locally against Docker PostgreSQL (`127.0.0.1:5434/safepath_test`, and also ran backend Vitest + `test:api-golden` inside a `node:20` Docker container) and verified **every count below directly**:

- **Total automated tests:** **`55` Vitest unit/integration tests across `23` test files** + **`1` Playwright E2E smoke test** + **`1` standalone CLI golden-path script (`pnpm test:api-golden`)**:
  - `backend`: **`42` tests across `16` files**:
    - **Need Postgres (`11` files, using `pgTestDb.ts` -> `setupTestDb()`):** `alerts.test.ts` (1), `audit.test.ts` (1), `capacity.test.ts` (1), `gaps.test.ts` (2), `intake.test.ts` (3), `passports.test.ts` (9), `referrals.test.ts` (1), `services.test.ts` (3), `staffAuth.test.ts` (6), `goldenPath.test.ts` (1), `securityAudit.test.ts` (5).
    - **Pure in-memory / Fastify `inject()` (`5` files, no DB needed):** `health.test.ts` (3), `receipts.test.ts` (2), `ai.test.ts` (2), `sms.test.ts` (1), `ussd.test.ts` (1).
  - `frontend/web`: `5` tests across `2` files (`api.test.ts` 4, `web.test.tsx` 1).
  - `packages/shared`: `4` tests in `shared.test.ts`.
  - `packages/content`, `packages/nlp`, `packages/ui`, `frontend/portal`: `1` placeholder test each (`4` total).
  - `e2e/smoke.spec.ts`: `1` Playwright browser check (checks `Calc Plus` page `<title>`).
  - `scripts/test-api-golden.ts` (`pnpm test:api-golden`): standalone end-to-end API flow using Postgres (`safepath_test`).

**What is NOT tested at all yet:**

- Real browser UI workflows (calculator entry, unlock gesture, WebCrypto encrypt/decrypt, quick exit, portal login/intake screens) — `e2e/golden-path/`, `e2e/safety/`, and `e2e/a11y/` only have `.gitkeep`.
- Real TCP socket HTTP behavior (TLS, reverse proxy headers, SSE reconnect under real network drops) for most suites — Vitest backend tests use Fastify's in-memory `app.inject()` (except `intake.test.ts`/`securityAudit.test.ts` which bind ephemeral localhost ports for SSE `fetch` streaming).
- `docker compose up api` full container runtime startup (`backend/Dockerfile`).
- Non-backend workspace unit suites (`frontend/*`, `packages/*`) were run on Node `v24.14.1` locally, whereas `backend` (`42/42`) and `test:api-golden` were verified inside a `node:20` container (`v20.20.2`).

**Exact commands to run them (PowerShell with Postgres running):**

```powershell
$env:TEST_DATABASE_URL = "postgresql://safepath_dev:safepath_dev_local_only@127.0.0.1:5432/safepath_test"
# (Use :5434 instead of :5432 if you bound Docker Postgres to 5434)

pnpm test                  # Runs all 55 Vitest tests across 7 workspaces
pnpm --filter @safe-path/api test   # Runs only the 42 backend tests
pnpm test:api-golden       # Runs the standalone golden-path backend script
pnpm e2e                   # Runs the 1 Playwright smoke test
```

---

## 9. Folder Map for a Beginner

```text
calc/ (root package name: "safe-path")
├─ package.json / pnpm-workspace.yaml   # Monorepo scripts, pinned deps, workspace globs (Jemmy)
├─ docker-compose.yml                   # Local Postgres 16 + API container setup (Jemmy)
├─ .env.example / .gitleaks.toml        # Placeholder env vars & secret-scan allowlist (Jemmy)
├─ lefthook.yml                         # Pre-commit (prettier+eslint) & pre-push (gitleaks+typecheck) hooks (Jemmy)
├─ .github/workflows/ci.yml             # GitHub Actions CI checks (Jemmy)
├─ backend/                             # Fastify v5 API server + Drizzle ORM backend (Jemmy)
│  ├─ Dockerfile                        # Multi-stage Node 20 container image for the API (Jemmy)
│  ├─ drizzle.config.ts                 # Drizzle Kit config pointing at PostgreSQL & migrations (Jemmy)
│  └─ src/
│     ├─ app.ts / server.ts / env.ts    # App factory, HTTP listener + worker bootstrap, Zod env loader (Jemmy)
│     ├─ db/schema.ts & migrations/     # 8-table schema & SQL migration 0000_init_schema.sql (Jemmy)
│     ├─ db/seed/index.ts               # Synthetic services & staff credentials seeder (Jemmy)
│     ├─ lib/                           # Crypto, CSPRNG codes, kAnon helper, streamBus, LLM & SMS stubs (Jemmy; llm/* for Sosena)
│     ├─ plugins/                       # Auth/CSRF guards, CORS, Helmet CSP, Pino redaction, rate limit, safe errors (Jemmy)
│     ├─ modules/                       # Feature modules: health, services, passports, staffAuth, intake, referrals, capacity, gaps, audit, receipts, alerts, sms, ussd, ai (Jemmy; ai/* shell for Sosena)
│     └─ test/                          # PG test DB helper, golden-path integration test, security audit suite (Jemmy)
├─ packages/
│  ├─ shared/                           # Shared Zod schemas, enums, routes, constants, fixtures (Jemmy)
│  ├─ content/                          # Support cards, helplines, locales (en/am/om/ti) — placeholders (Sosena)
│  ├─ nlp/                              # Text normalization, classification, redaction — stubbed (Sosena)
│  └─ ui/                               # Design tokens, Tailwind preset, shared UI components — stubbed (Sosi)
├─ frontend/
│  ├─ web/                              # Survivor-facing Calc Plus PWA shell (Elsa & Sosi; Jemmy wrote src/lib/api.ts)
│  │  └─ src/lib/api.ts                 # Typed backend API client with synthetic fixture fallback (Jemmy)
│  └─ portal/                           # Institution portal React shell — placeholder only (Sosi & Jemmy)
├─ scripts/                             # CLI scripts: seed, expire-passports, gen-receipt-keys, test-api-golden, check stubs (Jemmy; check-* owned by Sosi/Elsa)
├─ e2e/                                 # Playwright tests: smoke.spec.ts works; golden-path/, safety/, a11y/ empty (Elsa)
└─ docs/                                # Architecture, API contracts, setup, handoff, checklist, KNOWN_LIMITATIONS, THREAT_MODEL (All)
```

---

## 10. How to Run and Demo It Myself (Windows)

### Step A — Setup & Run Locally (PowerShell)

1. **Use Node 20 LTS** (matching `.nvmrc` = `20`; note host Node 24 works with a pnpm engine warning, or use `nvm` / Docker):
   ```powershell
   corepack enable
   ```
   _(On this Windows machine, `corepack enable` without Admin throws `EPERM` on `C:\Program Files\nodejs`; you can enable Corepack into a temp folder: `$s="$env:TEMP\pnpm-bin"; mkdir $s -Force; corepack enable --install-directory $s; $env:PATH="$s;$env:PATH"`.)_
2. **Create `.env` from `.env.example`:**
   ```powershell
   Copy-Item .env.example .env
   ```
   If port `5432` is already used by another Postgres on your Windows machine, edit `.env` to set `POSTGRES_PORT=5434` and change `:5432` to `:5434` in `DATABASE_URL` and `TEST_DATABASE_URL`.
3. **(Optional) Generate an Ed25519 receipt key** if demoing `/api/v1/receipts/*` (otherwise those 2 routes return `503`):
   ```powershell
   pnpm exec tsx scripts/gen-receipt-keys.ts
   ```
   Paste the `RECEIPT_PRIVATE_KEY=...` line into `.env`.
4. **Start Postgres, create test DB, migrate, seed, and start API:**
   ```powershell
   pnpm install --frozen-lockfile
   docker compose up -d postgres
   docker exec safepath-postgres createdb -U safepath_dev safepath_test
   pnpm --filter @safe-path/api exec drizzle-kit migrate
   pnpm seed
   pnpm dev:api
   ```
5. **Where the staff logins are printed:** `pnpm seed` prints the 6 generated passwords and TOTP secrets **to your terminal stdout once** when those synthetic staff rows (`admin@synthetic.local`, `nurse@synthetic.local`, `shelter@synthetic.local`, `legal@synthetic.local`, `counsellor@synthetic.local`, `responder@synthetic.local`) are first inserted (`scripts/seed.ts`). Re-running `pnpm seed` will **not** reprint old passwords; if you forgot them, either reset the dev DB volume or create a new test script/row.

### Step B — 7-Call Demo Script Using `docs/api.http`

Using the VS Code REST Client extension on [docs/api.http](file:///c:/Users/pc/calc/docs/api.http) against `http://127.0.0.1:3001/api/v1`:

1. **`GET {{baseUrl}}/health`** -> Expect `200 { "status": "ok" }`.
2. **`GET {{baseUrl}}/services?region=Synthetic%20Region%20A&page=1&limit=20`** -> Expect `200` with synthetic services (`svc-synth-001`, etc., `synthetic: true`, `verified_by: null`) plus an `ETag` header.
3. **`POST {{baseUrl}}/passports`** (`# @name createPassport`) -> Sends dummy base64 `ciphertext` + 12-byte `iv` + `routing: "svc-synth-001"` + `consent: true`. Expect `201 { id, code, expiresAt, revokeToken }`.
4. **`POST {{baseUrl}}/passports/status`** -> Sends `{ code, codeWord: "river-cedar-stone" }` (or `revokeToken`). Expect `200 { status: "issued", expiresAt, updatedAt }`. Try tampering with `codeWord` to show it returns uniform `401 Unauthorized`.
5. **`POST {{baseUrl}}/auth/login` + `POST {{baseUrl}}/auth/mfa`** (with `Origin: http://localhost:5174` and `x-safepath-csrf: 1`, using the seeded password + TOTP code generated from the printed `totpSecret` — note `nurse@synthetic.local` cannot read audit logs while `admin@synthetic.local` can) -> Login sets pre-MFA cookie (`200 { mfaRequired: true }`), MFA verifies TOTP and rotates cookie (`200 { authenticated: true }`).
6. **`POST {{baseUrl}}/staff/passports/redeem`** (as `admin` or `svc-synth-001` staff, with CSRF header + cookie) -> Sends `{ code }`, transitions passport to `redeemed`, and returns the stored `ciphertext` + `iv`.
7. **`DELETE {{baseUrl}}/passports/{{passportId}}`** -> Sends `{ revokeToken }`. Expect `200 { id, status: "revoked", revokedAt }`, and confirm ciphertext & IV are wiped to `NULL` in Postgres (`redeem` afterwards returns `410 GONE`).

---

## 11. What Is Incomplete, Risky, or Surprising

Being completely blunt based on files read and checks run:

1. **Stubs & simulations that look like routes in a list:**
   - `POST /api/v1/ai/classify` returns a hardcoded disabled response when `AI_ENABLED=false`, and `backend/src/lib/llm/anthropic.ts` is literally `export {};` with zero Anthropic SDK installed.
   - `POST /api/v1/ussd`, `/sms/inbound`, and `/alerts` are strictly synthetic simulations (`simulated: true`).
   - `scripts/check-palette.ts` and `scripts/check-disguise-bundle.ts` exit `0` unconditionally with `TODO (owner: Sosi / Elsa)` — meaning **CI runs those two guards and reports green even though neither guard checks anything yet!**
   - `frontend/web` (`Calc Plus`) and `frontend/portal` are minimal shells; `docs/THREAT_MODEL.md` is just `Owner: Elsa / TODO`.
2. **CI gap (`ci.yml`):** `.github/workflows/ci.yml` runs `pnpm test` and `pnpm e2e`, but does **not** run `pnpm test:api-golden`.
3. **Config differences on this machine:**
   - `.nvmrc` and `engines.node` specify Node `^20.0.0`, while this Windows machine runs Node `v24.14.1` (triggering pnpm unsupported-engine warnings).
   - Host port `5432` is already occupied by another process on Windows (`safepath-postgres` had to bind `5434` locally via `.env` override).
   - `corepack enable` needs admin rights or an explicit `--install-directory` shim on Windows (`EPERM` writing to `C:\Program Files\nodejs\`).
4. **Docs wording & inaccuracies found via `git grep`:**
   - `docs/BACKEND_HANDOFF.md`, `docs/BACKEND_REVIEW_CHECKLIST.md`, and `docs/api.http` use the phrase **"zero-knowledge"** for passports, and `docs/api.http` says **"tamper-evident receipt proof"**. "Zero-knowledge" is slightly strong: while the server genuinely never receives decryption keys or plaintext payloads, it _does_ know which service a passport is routed to, consent scope categories, event timestamps, and (if a proxy doesn't strip them) network IPs/timings. Be careful not to pitch it to judges as mathematical ZKP or anonymous networking.
   - **Mismatch in `docs/BACKEND_REVIEW_CHECKLIST.md` (Section 5):** It claims receipt signing "uses an ephemeral dev keypair unless `RECEIPT_PRIVATE_KEY` is configured via env", whereas `backend/src/modules/receipts/service.ts` actually **throws `ReceiptKeyUnavailableError` -> HTTP `503`** when `RECEIPT_PRIVATE_KEY` is blank!
   - **Mismatch in `docs/API.md` (lines 67 & 113):** Example JSON uses `"svc-synthetic-001"`, whereas `backend/src/db/seed/index.ts` actually seeds `"svc-synth-001"` through `"svc-synth-012"`.
   - **Formatting glitch in `docs/ARCHITECTURE.md` (line 21):** `${hash}|${signedAt}` split a Markdown table row across two columns.
5. **What a security reviewer should double-check:**
   - **Admin cross-service bypass:** In `intake/service.ts` and `referrals/service.ts`, `staff.role === 'admin'` bypasses `row.routing !== staff.serviceId` checks and can read/redeem/refer passports across _any_ service (`docs/BACKEND_REVIEW_CHECKLIST.md` should confirm whether `admin` is intended to see cross-service ciphertexts or only audit logs).
   - **TOTP brute-force window:** `staffUsers` tracks `failed_attempts` and `locked_until` for password logins, but `verifyStaffMfa` does not increment a DB counter — it relies solely on the `10/min/IP` rate limit and the 10-minute `PRE_MFA_TTL_MS` lifetime.
   - **Single-process limits:** `@fastify/rate-limit`, `CodeRateLimiter`, `StaffCodeLimiter`, and `StaffStreamBus` are in-memory JS `Map`/`Set` structures — fine for a single-node hackathon demo, not safe if horizontally scaled behind a load balancer without Redis.

---

## 12. 12 Likely Questions Judges or Elsa Might Ask (With Honest Answers)

1. **"If someone confiscates or hacks the backend database tomorrow, what survivor data is exposed?"**  
   They would get `passports` rows containing AES-GCM `ciphertext`, 12-byte `iv`, target service ID (`routing`), broad consent scopes, status, and timestamps — **never** the decryption key, plaintext names, phone numbers, or case notes. Any revoked or expired passport already has `ciphertext` and `iv` overwritten with `NULL`.
2. **"Why do you call it 'zero-knowledge'—does the server really know zero things?"**  
   No, good catch — I should describe it as "zero plaintext and zero decryption keys on the server." The server still sees routing metadata (which service ID), timestamps, consent scopes, and at the network layer whatever IP reaches the socket before Pino strips it from logs.
3. **"Can a survivor's secret key leak in HTTP logs or browser history?"**  
   When Elsa finishes the client WebCrypto module, the key travels inside a QR code or URL `#` fragment, because browsers do not send `#` fragments to servers in HTTP requests. We cannot stop an attacker with spyware or full physical phone access from reading a screenshot or clipboard.
4. **"What happens if a survivor loses their 6-character code or `revokeToken`?"**  
   If they set an optional `codeWord`, they still need the 6-character `code` + `codeWord` to check status (`revokeToken` is required to delete/revoke). If they lose the QR/fragment key, the institution cannot decrypt the passport and the server cannot recover it — after 24 hours the expiry worker wipes the ciphertext automatically.
5. **"How do you prevent an attacker from guessing 6-character passport codes (`2A3B4C`)?"**  
   Our 32-character alphabet gives $32^6 \approx 1.07 \times 10^9$ combinations, status checks require an additional `revokeToken` or `codeWord`, `POST /passports/status` enforces `10 requests/min/IP` plus `10/min/code` and returns the exact same `401` across wrong codes, wrong tokens, revoked, and expired rows, and unredeemed codes expire after 24 hours.
6. **"Can a responder or admin read encrypted survivor case details?"**  
   `responder` cannot access `/staff/intake` or `/staff/passports/redeem` at all (`403 Forbidden`), and only sees k-anonymized counts (`>= 5`) and coarse alerts. Currently in `intake/service.ts`, `admin` _can_ redeem/update across services if `admin` holds a session, though `admin` still lacks the client-side out-of-band decryption key.
7. **"How does k-anonymity work, and can someone bypass it with a `?region=` filter?"**  
   `GET /api/v1/staff/gaps` groups all passports by `(region, serviceType)` first, then suppresses (`count: null, suppressed: true`) any cell below `K_ANON_MIN = 5`. We tested `?region=` filtering in `securityAudit.test.ts` to verify filtering by region does not reveal raw small-cell counts.
8. **"What happens if `AI_ENABLED` is turned on by accident or someone pastes their name into `/ai/classify`?"**  
   Right now `.env.example` sets `AI_ENABLED=false`, `@anthropic-ai/sdk` isn't even installed, and `anthropic.ts` is an empty stub — so zero external LLM calls can happen in this repo as built. Both `AI_ENABLED=true` and `smartAssistOptIn=true` and an injected provider are required in code before `ai/service.ts` calls a provider.
9. **"Are your SMS, USSD, and SOS alerts really reaching telecoms or police?"**  
   No. All three endpoints are explicitly marked `simulated: true`. SMS/USSD return static placeholder text without storing phone numbers, and `/alerts` writes only `{ kind, regionCoarse }` to Postgres and pushes it over SSE to opted-in responder browsers with a notice saying no automatic dispatch occurs.
10. **"How do you stop a rogue teammate from accidentally running synthetic fake accounts in production?"**  
    `seedDatabase` and `scripts/seed.ts` both call `assertSafeSeedEnvironment()`, which checks `NODE_ENV === 'production'` and throws immediately before touching the database. It is covered by an automated test in `securityAudit.test.ts`.
11. **"What stops someone from submitting a CSRF attack to approve a referral in a staff member's browser?"**  
    Three layers: `SameSite=Strict` on the `sp_staff_session` cookie, strict `Origin` header matching against `CORS_ORIGINS`, and requiring the custom `x-safepath-csrf: 1` header on every `POST`/`PATCH`/`DELETE` under `/auth/*` and `/staff/*`.
12. **"What happens if `frontend/web` tries to reach the backend when the phone is offline?"**  
    `frontend/web/src/lib/api.ts` sets a 5-second timeout and automatically falls back to synthetic route fixtures in `@safe-path/shared` on network errors or 5xx responses (though 4xx client errors like `401` are surfaced explicitly as `ApiClientError`), and that client code isn't even bundled into the Calc Plus entry chunk yet.

---

## 13. Glossary (Plain-Language Definitions)

1. **Monorepo:** One Git repository holding multiple linked apps and libraries (`backend`, `frontend/web`, `frontend/portal`, `packages/shared`, etc.) managed together with pnpm workspaces.
2. **Migration (`0000_init_schema.sql`):** A version-controlled SQL file that creates or updates database tables consistently on every developer's computer and in CI.
3. **ORM (Drizzle ORM):** A TypeScript library that lets you define Postgres tables and write type-checked SQL queries in TypeScript instead of hand-writing raw SQL strings everywhere.
4. **Zod schema:** A TypeScript runtime validator (for example `PassportCreateRequestSchema`) that checks incoming JSON shapes and automatically rejects bad types or oversized payloads with `400`.
5. **RBAC (Role-Based Access Control):** Rules mapping what each user role (e.g., `nurse`, `responder`, `admin`) is permitted to call on the API.
6. **CSRF (Cross-Site Request Forgery):** An attack where a malicious website tricks your already-logged-in browser into sending an unwanted action to our API; blocked by `SameSite=Strict`, `Origin` checks, and `x-safepath-csrf: 1`.
7. **CSP (Content Security Policy):** An HTTP response header (`Content-Security-Policy` via Helmet) telling browsers not to load external scripts or embed API responses in iframes.
8. **k-Anonymity (`K_ANON_MIN = 5`):** A statistical privacy rule that hides any count smaller than `5` so nobody can deduce an individual case inside a small region or category.
9. **Argon2id:** A modern, memory-hard password hashing algorithm designed to stay slow against brute-force attacks even on GPUs.
10. **TOTP (Time-based One-Time Password):** The rotating 6-digit 30-second code generated by an authenticator app (handled via `otplib`).
11. **Ed25519:** A fast public-key digital signature algorithm used here so `/receipts/sign` can prove a SHA-256 hash was signed at a specific timestamp without storing the user's file.
12. **SSE (Server-Sent Events):** A one-way HTTP streaming connection (`text/event-stream`) allowing the backend to push live notifications (`passport.updated`, `referral.created`, `alert.created`) to logged-in staff portals.

---

## 14. Where I Should Read the Code First (~1 Hour Reading Order)

1. [packages/shared/src/constants.ts](file:///c:/Users/pc/calc/packages/shared/src/constants.ts) — All 24 route paths, passport size/TTL limits, `K_ANON_MIN`, CSRF header, and cookie name.
2. [backend/src/db/schema.ts](file:///c:/Users/pc/calc/backend/src/db/schema.ts) — All 8 Postgres tables, foreign keys, `CHECK` constraints, and comments on what is _not_ stored.
3. [backend/src/env.ts](file:///c:/Users/pc/calc/backend/src/env.ts) — Required environment variables and strict Zod startup checks.
4. [backend/src/app.ts](file:///c:/Users/pc/calc/backend/src/app.ts) — How plugins (`helmet`, `cors`, `rateLimit`, `cookie`, `errors`, `logger`) and all route modules plug together.
5. [backend/src/plugins/logger.ts](file:///c:/Users/pc/calc/backend/src/plugins/logger.ts) & [backend/src/plugins/errors.ts](file:///c:/Users/pc/calc/backend/src/plugins/errors.ts) — How Pino censors sensitive fields and why error stack traces never leak.
6. [backend/src/plugins/auth.ts](file:///c:/Users/pc/calc/backend/src/plugins/auth.ts) — How CSRF, `sp_staff_session` cookie lookup, 30-min idle expiry, MFA gating, and RBAC guards actually execute before every staff route.
7. [backend/src/lib/crypto.ts](file:///c:/Users/pc/calc/backend/src/lib/crypto.ts) — Exact Argon2id, SHA-256, `timingSafeEqual`, and AES-256-GCM implementations.
8. [backend/src/modules/passports/service.ts](file:///c:/Users/pc/calc/backend/src/modules/passports/service.ts) & [expiry.ts](file:///c:/Users/pc/calc/backend/src/modules/passports/expiry.ts) — Passport creation, constant-time status checking, revocation, and automatic ciphertext wiping.
9. [backend/src/modules/intake/service.ts](file:///c:/Users/pc/calc/backend/src/modules/intake/service.ts) — Service-scoped redemption, metadata-only intake queue, and status state machine checks.
10. [backend/src/test/securityAudit.test.ts](file:///c:/Users/pc/calc/backend/src/test/securityAudit.test.ts) — End-to-end proof tests showing how logs, enumeration, RBAC, k-anonymity, error envelopes, and disabled AI are actually tested.
