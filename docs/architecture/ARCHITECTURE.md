# Architecture

Status: **PROPOSED — pending Architecture Gate** (DEFINITION-OF-DONE §4).

## 1. Style

**Modular monolith.** One deployable web app, one worker, one PostgreSQL database, strict
module boundaries enforced by lint rules and package exports. Modules can be extracted
later if a real scaling or ownership reason appears; not before (DEC-004).

```
            ┌──────────────── apps/web (Next.js, App Router) ────────────────┐
 Browser ──►│ UI (Server Components)   /api/v1/* (route handlers)             │
            │        │                        │                              │
            │        └──────► application services (packages/*) ◄────────────┘
            └───────────────────────────────┬────────────────────────────────┘
                                            │ SQL (pooled, RLS session vars)
                                   ┌────────▼────────┐        ┌──────────────┐
                                   │  PostgreSQL 16  │◄──────►│ apps/worker  │
                                   │  (source of     │ outbox │ pg-boss jobs │
                                   │   truth)        │ + jobs │ relays, cron │
                                   └────────┬────────┘        └──────┬───────┘
                                            │                        │
                                   ┌────────▼────────┐        ┌──────▼───────┐
                                   │ Private object  │        │ Integrations │
                                   │ storage (S3 API)│        │ (adapters)   │
                                   └─────────────────┘        └──────────────┘
```

## 2. Technology choices

| Concern | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict) everywhere | One language, shared types, owner requirement |
| Web | Next.js (App Router), React Server Components | Owner requirement; server-side data access keeps secrets off the client |
| API | Versioned REST under `/api/v1`, JSON, Zod-validated | Stable contract for future operators/partners; OpenAPI generated from Zod |
| DB | PostgreSQL 16 | Owner requirement; RLS, JSONB, strong constraints |
| DB access | Drizzle ORM for typed queries + hand-written forward-only SQL migrations | SQL stays reviewable; RLS/policies/triggers expressed natively |
| Jobs | pg-boss (Postgres-backed queue) | No extra infrastructure for MVP; transactional enqueue |
| Events | Transactional outbox table → worker relay | Reliable events; later feeds a stream/warehouse |
| Files | S3-compatible private bucket (MinIO locally) with short-lived signed URLs | Private by default |
| Auth | First-party: Argon2id passwords, DB-backed sessions, TOTP MFA | Full control of RBAC + entity scoping; no third-party session store |
| Validation | Zod at every boundary (HTTP, jobs, imports, AI output) | Single schema source |
| Monorepo | pnpm workspaces + Turborepo | Fast, strict dependency graph |
| Tests | Vitest (unit/integration against real Postgres via Testcontainers), Playwright (E2E) | Real DB behavior, not mocks |
| Observability | Structured JSON logs (pino) with redaction, OpenTelemetry traces, health endpoints, error tracking | Failure observability requirement |
| i18n | ICU messages; EN + AR (RTL) at MVP 1; more languages per market config | Market-driven languages (owner decision OD-08) |

Hosting and region (OD-01, accepted): **EU, Frankfurt region**, provider-neutral
(standard PostgreSQL, S3-compatible storage, OCI containers, no proprietary lock-in in
domain code). No production personal data leaves the approved EU region — this includes
backups, logs, traces, error tracking and future messaging processors.

## 3. Repository layout

```
apps/
  web/                 Next.js app: UI + /api/v1 route handlers (thin)
  worker/              pg-boss workers, outbox relay, scheduled jobs
packages/
  core/                money, ids (UUIDv7), clock, errors, result, outbox, idempotency,
                       reference data, audit writer, state-machine helper
  db/                  Drizzle schema, connection, RLS session helper, migration runner
  auth/  crm/  marketing/  content/  campaigns/  attribution/  hotels/  contracting/
  rfq/  partners/  affiliates/  corporate/  bookings/  finance/  documents/
  analytics/  ai/  integrations/
  ui/                  design-system components built on brand tokens
  config/              eslint, tsconfig, boundary rules
db/
  migrations/          NNNN_description.sql (forward-only)
  seeds/               reference data only (no customer data)
brand/                 supplied logos (read-only) + tokens
docs/
```

Each domain package:

```
packages/<module>/src/
  public/        exported service interface + DTO schemas (the only importable surface)
  domain/        entities, value objects, state machines, invariants (pure)
  application/   use cases (transactions, permission checks, audit, outbox)
  infra/         repositories (Drizzle), adapters
  events/        event schemas (versioned)
  __tests__/
```

## 4. Request lifecycle

1. Middleware: request ID, rate limit, session lookup, CSRF check (state-changing
   methods), security headers.
2. Route handler / server action parses input with Zod → calls an application service.
3. Application service: resolve actor (user + active business entity + permissions) →
   authorize (`can(actor, 'rfq.offer.verify', 'write', resource)`) → open transaction → `SET LOCAL
   app.business_entity_id`, `app.user_id` → domain logic → write rows + status history +
   audit event + outbox event → commit.
4. Response DTO (never raw rows; PII fields filtered by permission).

## 5. Tenant (business entity) isolation

- Every tenant table — **including child, join and history tables** — has
  `business_entity_id uuid NOT NULL` + composite indexes led by it (ERD §0 lists the few
  global exceptions).
- **Same-tenant FKs:** parents carry `UNIQUE (id, business_entity_id)`; child FKs are
  composite `(parent_id, business_entity_id)`, because PostgreSQL FK checks bypass RLS.
- Application layer always scopes by the actor's active entity.
- **Defense in depth:** PostgreSQL RLS (`ENABLE` + `FORCE`) on every tenant table:
  `USING / WITH CHECK (business_entity_id = current_setting('app.business_entity_id')::uuid)`.
  An unset setting matches nothing (fail closed).
- **Database roles:** `tt_owner` (migrations only), `tt_app` (web requests), `tt_worker`
  (jobs), `tt_reporting` (cross-entity read models, OWNER dashboards only). **None of the
  runtime roles has `BYPASSRLS`**, and no request or job path disables RLS.
- **Authentication before an entity is chosen:** middleware calls the SECURITY DEFINER
  function `resolve_session(token_hash)` (returns user, active entity, expiry,
  `mfa_verified_at`, `reauth_at`), and the entity switcher calls
  `list_memberships(token_hash)`. `session` and `membership` use
  the dual policy in ERD §0.2 (read own rows or current-entity rows; write current-entity
  rows only). Everything else runs after `SET LOCAL app.business_entity_id`.
- **Session and membership writes:** the app role may only revoke sessions
  (`UPDATE(revoked_at)`, NULL→time once) and change membership `status`; it can never read
  token or IP hashes, mint sessions (only `create_session` / `switch_entity`), re-point a
  session or membership, or lock these tables. New memberships start `INVITED`.
- **Definer functions** (the only pre-entity read paths) are owned by `tt_definer`, a
  NOLOGIN role with BYPASSRLS that is granted to no one and holds column-level SELECT only
  on the columns those functions read; each has a pinned `search_path`.
- **Pre-login path (`tt_auth`).** The auth module uses its own connection pool and login
  role `tt_auth` (NOBYPASSRLS, no table grants). Only `tt_auth` may execute:
  `auth_lookup(email)` (exact match on the normalised e-mail; returns id, status,
  password hash, MFA-enrolled), `verify_mfa_material(user_id)`,
  `redeem_auth_token(token_hash, purpose)` (single use, expiry), `record_login_attempt`,
  `rate_limit_take(key)`, `create_session(user, entity, token_hash, ttl, mfa_verified)`
  `switch_entity`, `record_reauth(token_hash)` (forward-only, server time) and
  `accept_invite(membership, user)` (the only INVITED→ACTIVE path, bound to the invitee;
  refused for a DISABLED/LOCKED account or an entity that is no longer ACTIVE).
  `create_session`/`switch_entity` **fail closed**: every argument is required (a NULL
  never grants a session), "MFA verified" is refused for a user without enrolled MFA, a
  privileged membership needs `mfa_verified = true`, the **real** expiry (`now() + ttl`,
  so month/day mixes cannot slip past an interval comparison) is in (now, now + 7 days], token hash
  exactly 64 lower-case hex. Privilege is derived inside the definer from `role_permission`,
  never from an app-writable flag. Memberships are created only by
  `invite_member(user_id)` (tt_app; INVITED, never privileged, current entity must be
  ACTIVE, inviter must be an ACTIVE member; the auth module resolves the invitee's e-mail
  to a user id via `auth_lookup` so the app never gets a cross-tenant directory); a
  membership status change needs a non-null actor who is an ACTIVE member and never the
  member themself; `record_reauth` works only on a session `resolve_session` accepts.
  `tt_app` has **no** privileges on credential tables and cannot mint sessions. A CI
  boundary rule allows only `packages/auth/infra` to import the `tt_auth` pool or read its
  DSN. *Batch 1 option (recommended):* derive `current_user_id()` inside the database
  from the session token via a definer, so four-eyes and MFA checks do not depend on an
  app-supplied setting. Other
  definers: `resolve_session(token_hash)` (tt_app; returns MFA/re-auth times),
  `list_memberships(token_hash)`, `resolve_public_code`, `write_pre_entity_audit`,
  `revoke_my_sessions`, `invite_member(user_id)`.
- **Audit namespace:** application code writes only `app.<module>.<verb>` actions
  (lower-case, `[a-z_]`); all other names are reserved for the fixed list of
  database-emitted events, so look-alikes (case, spaces, zero-width characters) are refused.
- **Accepted residual:** `touch_booking` / `UPDATE(cash_seq)` let app code bump the cash
  sequence of bookings in its own entity; this only serializes or aborts that entity's
  own cash writes (fails safe) and is not a tenant-escape or money path. The app can also
  *set* `cash_seq` to any value (e.g. through `INSERT … ON CONFLICT DO UPDATE`): only the row
  write matters, so Batch 1 must never read `cash_seq` as a trusted version or counter.
- **Function privileges:** PostgreSQL grants EXECUTE on new functions to PUBLIC by
  default. Migrations revoke it (`REVOKE EXECUTE ON ALL FUNCTIONS … FROM PUBLIC` plus
  `ALTER DEFAULT PRIVILEGES FOR ROLE <owner> REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` —
  **without** `IN SCHEMA`, because a per-schema default can only add privileges) and
  grant each function to the runtime role that needs it. CI asserts no function is
  PUBLIC-executable, and that a function created later by the owner is not either.
- **SECURITY DEFINER set is closed:** the six pre-entity/auth functions owned by
  `tt_definer` plus `reconcile_refunds()`, `reconcile_executions()` and `cash_risks()`
  owned by the schema owner (no BYPASSRLS; FORCE RLS applies), executable by `tt_app` and
  `tt_worker` only. CI asserts ACL equality for every definer, so it fails on any other
  definer or any extra grant. *Batch 1:* move these three to
  a dedicated NOLOGIN, NOBYPASSRLS reconciliation owner holding SELECT on the money
  tables only (the schema owner can also read credential tables, so today their safety
  rests on their reviewed bodies; from G3 CI must pin every definer body by hash).
- **Actor checks honour every status:** "active member" means ACTIVE user, ACTIVE
  membership **and** ACTIVE entity. At the database layer a disabled user, a suspended
  member, a non-member or a member of a suspended entity can record no customer cash,
  post no ledger row, open/approve/execute no finance request and change no membership.
  Creating a booking or writing an `app.*` audit row is not re-checked in the database:
  it is unreachable without a live session (`resolve_session` refuses all four cases) and
  is covered by the G4 RBAC/API tests.
- **Audit rows:** the app may insert only (entity, actor, action, resource); the id comes
  from the shared sequence and `occurred_at` is always server time (trigger), so audit
  events can be neither backdated nor used to pre-empt ids; names are ≤ 100 characters.
- **Contexts without a user session:**
  - *Public endpoints* (`/t/<code>` redirect, public lead form): tracking-link and promo
    codes are **globally unique**; the lead form carries a public, per-entity form key.
    A narrow `SECURITY DEFINER` function (`resolve_public_code(code) → (id,
    business_entity_id)`) returns only the entity, then the handler `SET LOCAL`s it.
  - *Jobs:* each scheduled job enumerates active business entities (a global table) and
    processes one entity per transaction with `SET LOCAL app.business_entity_id`,
    `app.actor_type = 'system'`.
  - *Outbox relay:* reads `outbox_event` per entity the same way; subscribers receive the
    entity ID in the event envelope and open their own scoped transaction.
- Cross-entity reporting (users with `dashboard.executive.view` in more than one entity)
  uses `tt_reporting` on read models —
  never by disabling RLS in request code. Read-model RLS policy: row visible when its
  `business_entity_id` is in `current_setting('app.reporting_entities')`, which is set only
  from the requesting user's memberships holding `dashboard.executive.view`.
  `tt_reporting` is also the only path to pre-entity `audit_event` rows (ERD §0.2).

## 6. Data conventions

- IDs: UUIDv7 (time-ordered). Human references via per-entity sequences
  (`RFQ-2026-000123`, `Q-…`, `BK-…`).
- Time: `timestamptz` in UTC; stay dates (check-in/out) as `date` with property timezone
  recorded on the hotel.
- Money: `amount_minor bigint` + `currency char(3)` column pairs; `CHECK` currency in the
  `currency` reference table. See FINANCE-MODEL.
- Status: `text` + `CHECK` constraint listing allowed values + generic `status_history`
  table. Transitions validated by the domain state machine defined in
  [STATE-MACHINES.md](STATE-MACHINES.md).
- Soft delete only where business-justified (`archived_at`); hard deletes for erasure
  requests via a dedicated, audited privacy procedure.
- Extensible taxonomies (markets, personas, channels, hooks, angles) are tables, not enums.
- `created_at/by`, `updated_at/by`, `version` (optimistic locking) on mutable records.

## 7. Background jobs

pg-boss queues: `outbox.relay`, `followup.due`, `rfq.deadline.check`,
`contract.expiry.check`, `offer.expiry.check`, `analytics.snapshot.daily`,
`files.scan`, `ai.run` (MVP 3). Every job is idempotent (idempotency key), retried with
backoff, dead-lettered after N attempts, and visible in an ops screen.

## 8. Future analytics path

Operational tables + outbox events are the contract. Later: outbox → event stream →
warehouse, plus daily `analytics_snapshot` tables for history. No separate warehouse in
MVP 1 (DEC-008).

## 9. Integration surface

- `/api/v1` for internal UI and, later, partner/operator access with API keys scoped to
  a business entity and permissions.
- Inbound webhooks (`/api/v1/webhooks/<provider>`) verify signatures and are idempotent.
- Adapters live in `packages/integrations`; domain modules depend on adapter
  interfaces, never on vendor SDKs directly.
