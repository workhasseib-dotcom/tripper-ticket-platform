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

Hosting provider and region: **owner decision OD-01** (data residency matters for EU/UK
and GCC customers).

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
   authorize (`can(actor, 'rfq.offer.verify', resource)`) → open transaction → `SET LOCAL
   app.business_entity_id`, `app.user_id` → domain logic → write rows + status history +
   audit event + outbox event → commit.
4. Response DTO (never raw rows; PII fields filtered by permission).

## 5. Tenant (business entity) isolation

- Every business table: `business_entity_id uuid NOT NULL` + FK + composite indexes led
  by `business_entity_id`.
- Application layer always scopes by the actor's active entity.
- **Defense in depth:** PostgreSQL RLS policies on every business table:
  `USING (business_entity_id = current_setting('app.business_entity_id')::uuid)`.
  The app connects as a non-owner role without `BYPASSRLS`. Migrations run as a separate
  owner role.
- Cross-entity reporting (OWNER across entities) uses an explicit, audited reporting role
  and read models — never by disabling RLS in request code.

## 6. Data conventions

- IDs: UUIDv7 (time-ordered). Human references via per-entity sequences
  (`RFQ-2026-000123`, `Q-…`, `BK-…`).
- Time: `timestamptz` in UTC; stay dates (check-in/out) as `date` with property timezone
  recorded on the hotel.
- Money: `amount_minor bigint` + `currency char(3)` column pairs; `CHECK` currency in the
  `currency` reference table. See FINANCE-MODEL.
- Status: `text` + `CHECK` constraint listing allowed values + `<entity>_status_history`
  table. Transitions validated by the domain state machine.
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
