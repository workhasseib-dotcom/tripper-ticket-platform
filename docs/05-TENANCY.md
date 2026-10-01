# 05 — Tenancy Model

Status: PROPOSED (ADR-0021). Tenant isolation is a **database-enforced invariant**. Application
code is a second layer, not the only one.

## 1. Model: shared database, shared schema, row-level isolation — with a silo option

| Option | Isolation | Cost / ops | Verdict |
|---|---|---|---|
| Database per tenant | Strongest | Migrations × N, connection pools × N, cross-tenant platform ops hard | Reserved as **silo tier** for a large tenant that contractually needs it (same code, own database) |
| Schema per tenant | Medium | Catalog bloat, migration fan-out, RLS still needed for shared tables | Rejected |
| **Shared schema + `tenant_id` + PostgreSQL RLS (FORCE)** | Strong when done properly | One migration path, one pool per role | **Recommended default** |

The code never assumes "shared": the tenant context is always explicit, so a tenant can be moved
to a silo database later without code changes (routing by tenant → connection string).

## 2. How the boundary is enforced (layers)

1. **Identity → tenant context.** A session belongs to exactly one `(user, tenant, membership,
   surface)`. Switching tenant = new session context. API clients (integrations) are bound to
   one tenant.
2. **Transaction-scoped context.** Every database transaction begins with
   `SET LOCAL app.tenant_id = …`, `app.membership_id`, `app.actor_type`, `app.request_id`
   (set by the infrastructure layer from the authenticated session — never from request
   input). Connection pooling therefore uses transaction-level `SET LOCAL`, never session
   `SET`.
3. **Row-level security, ENABLED and FORCED** on every tenant table; policies compare
   `tenant_id = sys.current_tenant_id()` (= `NULLIF(current_setting('app.tenant_id', true), '')::uuid`)
   for `USING` and `WITH CHECK`. Missing context ⇒ no rows and no writes (fail closed).
4. **Composite foreign keys** `(tenant_id, parent_id) → parent(tenant_id, id)`: even a bug in
   the application cannot link records across tenants.
5. **Database roles without privilege to escape**: the migration owner role is `NOLOGIN` and
   not used at runtime; runtime roles (`app_api`, `app_worker`, `app_field`, `app_portal`,
   `app_reporting`) are not owners, have **no BYPASSRLS**, own no objects, and receive only the
   grants they need (privilege map pinned by tests).
6. **Background jobs carry the tenant.** Every job/outbox event has `tenant_id`; the worker
   sets the context per job; a job without a tenant fails closed. The few paths that must work
   **before** a tenant is known or **across** tenants are listed and constrained in §2a.
7. **Caches, queues, search, vectors and files are tenant-keyed.** Redis cache keys are prefixed
   with the tenant id; queue names are per consumer and every job's data carries the tenant id; pgvector and full-text indexes live in RLS tables; object
   storage keys are `tenants/<tenant_id>/…` **and** every file access is checked against
   `doc.file` (RLS) before a signed URL is issued.
8. **AI is tenant-bound.** Every AI run has one tenant; context assembly uses the same queries
   as the UI (RLS applies); knowledge retrieval is RLS-filtered; prompts never contain another
   tenant's data; provider-side caching/training settings follow the tenant data policy
   (`09` §7).

## 2a. Pre-tenant and cross-tenant paths (the only exceptions, each narrow and tested)

No runtime role has BYPASSRLS. The paths below are implemented as **SECURITY DEFINER functions
owned by a dedicated, NOLOGIN resolver role** (or, for the relay, a dedicated policy; for
consumer idempotency, a non-tenant technical table), each
returning the minimum data, each with a pinned `search_path`, each covered by tests:

| Path | Why it needs it | Mechanism |
|---|---|---|
| Webhook ingress | Tenant unknown until the integration is identified | `resolve_integration(public_endpoint_id) → (tenant_id, integration_id)`; then normal tenant context |
| Inbound WhatsApp / e-mail | Tenant unknown until the receiving number/address is identified | `resolve_channel(provider_account_id or inbound_address) → (tenant_id, channel_account_id)`; identities are unique across tenants, ownership proven before activation, inbound addresses platform-generated, nothing returned on ambiguity |
| Magic-link opening | Token arrives without a session | `resolve_magic_link(token_hash) → (tenant_id, purpose, subject)`; single purpose, expiry and use count enforced inside |
| Login (membership list) | User picks a tenant | `my_memberships(user_id)` returns only the authenticated user's own memberships |
| Outbox relay | Publishes all tenants' events | Role `app_relay`: SELECT/UPDATE(`published_at`, `attempts`) on `outbox.event` only, via a policy that applies to that role on that table only; no other grants |
| Schedulers (`time.*`), flight polling, expiries, retention | Work for every tenant | A dispatcher reads tenant ids filtered **per job type** (operational schedulers: `ACTIVE`; retention, expiry, export and deletion jobs: also `SUSPENDED` and `OFFBOARDING`) from a non-PII global `tenancy.tenant` view and enqueues **one job per tenant**; each job sets the tenant context and runs under normal RLS |
| FX reference rates | Global data, not tenant data | A platform job writes `fx.exchange_rate` (global table, no outbox event); tenants read rates when they need them; per-tenant reactions, if any, are dispatched per tenant like schedulers |
| Platform metrics / billing | Aggregates across tenants | Per-tenant jobs write non-PII aggregates into a `platform` schema; platform roles read only that schema |
| Consumer idempotency | Event ids are global | `outbox.inbox_dedup` is a non-tenant technical table (consumer + event id only), read/write by worker roles only |
| Pre-tenant audit | Login attempts, link resolutions, break-glass | `audit.platform_event` (non-tenant, append-only, platform security roles only) — tenant tables never hold NULL tenant ids |

## 3. Global (non-tenant) data

Only reference and identity data is global: `user_account` (one person can belong to several
tenants), currencies, shared reference locations (airports by IATA), FX reference rates,
provider definitions (not instances), and technical tables without business data
(`outbox.inbox_dedup`: consumer + event id, worker roles only). Global tables are read through narrowly scoped views or
security-definer functions so that a tenant cannot enumerate users of other tenants
(e.g. directory lookups only return users who are members of the caller's tenant).

## 4. Tenant inside tenant: branches, teams, external actors

- **Branch** and **Team** are not isolation boundaries; they are authorization **scopes**
  (`06-AUTHORIZATION.md`). Staff in Hurghada may be limited to Hurghada bookings, but
  management sees all branches of the same tenant.
- **External actors** (drivers, supplier users, portal customers) are members of the tenant
  with restricted membership kinds. Their database pools (`app_field`, `app_portal`) add
  **assignment-based RLS policies** on top of the tenant policy: a driver session can only
  select jobs where an assignment in status `OFFERED`, `ACCEPTED` or `ACTIVE` points to that
  person or supplier (`OFFERED` so that every assignee can respond), and only through views that
  expose the minimum columns (defence in depth, not UI filtering).

## 5. Platform operator access

- The vendor's platform admins have **no standing access** to tenant data.
- Support access is **break-glass**: time-boxed, reason required, tenant-visible audit entry,
  read-only by default, performed through an audited support role (no BYPASSRLS shortcut).
- Platform metrics (counts, health, billing) come from aggregate, non-PII views.

## 6. Tenant lifecycle

`PROVISIONING → ACTIVE ⇄ SUSPENDED → OFFBOARDING → CLOSED` (`23` §1).

Provisioning creates: tenant row, base currency, default chart of accounts, system roles copied
from templates, default rule sets, default message/document templates per language, branding
defaults, and an owner membership (invitation). Offboarding produces a full export (see
`16-SECURITY.md` §9) and executes deletion per retention policy, keeping legally required
financial records in a restricted archive.

## 7. Configuration, not forks

Per-tenant configuration (`tenant_setting`, rule sets, templates, roles, automation policies,
AI policies, branding, languages, currencies, integrations) is versioned data. There is no
per-tenant code branch, schema or deployment. Tenant-specific behaviour that cannot be
expressed as configuration is a product decision, implemented generically behind a feature
flag.

## 8. Proof obligations (tests that gate every release)

- For every tenant table × every runtime role: no rows of tenant B visible or writable with
  tenant A context; nothing visible without context; FORCE RLS on; policy set pinned by equality.
- Every foreign key between tenant tables is composite and includes `tenant_id` (catalog check).
- Every queue job, outbox event, cache key, search document and file path carries the tenant.
- AI retrieval and AI context assembly return nothing from another tenant (seeded cross-tenant
  canaries).
- Privilege map, ownership, role attributes and default privileges pinned (no runtime owner,
  no BYPASSRLS).
- Every §2a definer/resolver: exact set of definer functions pinned; each returns only its
  documented columns; channel identities and webhook endpoints cannot be registered by a second
  tenant; wrong/expired/reused tokens and unknown endpoints return nothing; the relay
  role can touch nothing but `outbox.event`; scheduler jobs without a tenant fail closed.
- Shared reference data (`catalog.reference_location`, currencies, FX reference rates) holds no
  tenant data; tenant tables never reference another tenant's rows (composite FKs) and reference
  global tables only through plain FKs to those reference tables.
