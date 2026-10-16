# Database contract v1 (conventions for every migration)

Status: **DRAFT v1 (revision 2, after independent reviews) — for owner review.** Physical DDL is written in P1 as reviewed SQL migrations
(ADR-0005); this file fixes the rules those migrations must follow and the proofs that gate them.
It refines `04` §1 and `05`.

## 1. Roles (pinned by tests, `05` §2 rule 5)

| Role | LOGIN | Owns objects | BYPASSRLS | Used by | Privileges |
|---|---|---|---|---|---|
| `tos_owner` | no | all schemas, tables, functions | no | migrations only (assumed by the migration runner) | DDL |
| `app_api` | yes | nothing | no | `api` console surface | per-table DML grants; no DDL; no TRUNCATE; no REFERENCES |
| `app_auth` | yes | nothing | no | authentication (M1-B): sessions, credentials, MFA | EXECUTE on the proof-bound `iam.auth_*` definer functions only; no table grants; `app_api` has none of them. Separation is at the database-role level: a process that holds both connections (the M1-B API) is inside the authentication trust boundary — see OQ-M1B-10 |
| `app_ingress` | yes | nothing | no | partner API and webhook ingress | INSERT on intake, webhook inbox and external records; SELECT only on what those paths need |
| `app_worker` | yes | nothing | no | `worker` consumers, schedulers per tenant | per-table DML grants |
| `app_field` | yes | nothing | no | field-surface requests | SELECT on field views only; writes (`ops.job_event`, cash collection and hand-over) only through definer functions |
| `app_portal` | yes | nothing | no | portal-surface requests | SELECT on portal views only; INSERT on `comm.message` (inbound) |
| `app_reporting` | yes | nothing | no | read models, exports | SELECT on reporting views |
| `app_relay` | yes | nothing | no | outbox relay | SELECT, UPDATE(`published_at`, `attempts`) on `outbox.event` only (`05` §2a) |
| `tos_resolver` | no | the §2a definer functions (owns no tables) | no | — | minimum SELECT needed by each resolver; `tos_owner` may SET ROLE to it (no INHERIT) to hand functions over |
| `tos_migrator` | yes | nothing | no | the migration runner's login | no privileges of its own; SET ROLE `tos_owner` (no INHERIT) per migration transaction |

Proof obligations: privilege map, ownership, role attributes and default privileges are pinned by
equality tests (no runtime owner, no BYPASSRLS, no extra grant). Runtime roles have no CREATE or
TEMPORARY on the database; large objects are not used (their creation functions are revoked from
PUBLIC, and any large object fails conformance).

## 2. Every tenant table

```sql
CREATE TABLE booking.booking_item (
  tenant_id   uuid NOT NULL,
  id          uuid NOT NULL DEFAULT uuidv7(),          -- server-side generator, P1
  booking_id  uuid NOT NULL,
  ...,
  row_version integer NOT NULL DEFAULT 1,               -- ETag / If-Match (CONVENTIONS §5)
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, booking_id) REFERENCES booking.booking (tenant_id, id)
);
ALTER TABLE booking.booking_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking.booking_item FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON booking.booking_item
  USING (tenant_id = sys.current_tenant_id())
  WITH CHECK (tenant_id = sys.current_tenant_id());
```

- Missing context → no rows, no writes. Policies read the context through
  `sys.current_tenant_id()` = `NULLIF(current_setting('app.tenant_id', true), '')::uuid` (migration
  0002, inlinable SQL) so that an empty value left on a pooled connection also yields NULL (not a
  cast error). `uuidv7()` in the example is `sys.uuidv7()` until PostgreSQL 18.
- Every table outside `sys` is registered in `sys.table_class` (`tenant` / `global` / `technical`);
  the catalog conformance checks (`packages/database/src/conformance.ts`, run after every migration
  and in CI) apply the tenant rules to every `tenant` table.
- **Definer functions** (resolvers `05` §2a, field writes): owned by the NOLOGIN `tos_resolver` (never by
  `tos_owner`, which owns the tables), `SECURITY
  DEFINER` with `SET search_path = pg_catalog, <schema>`, re-check tenant context and the
  principal's assignment (field: the job's assignment to the membership; cash: collected by the
  principal) inside the function, return only documented columns; the exact set is pinned by
  tests.
- Every FK between tenant tables is composite with `tenant_id` first (catalog check).
- Tenant tables reference global reference tables only with plain FKs (`05` §8).
- Field/portal pools add assignment- or ownership-based policies and read through views exposing
  the minimum columns (`05` §4).
- Policy set per table is pinned by equality: every permissive policy is exactly
  `(tenant_id = sys.current_tenant_id())` (USING and/or WITH CHECK) or is listed with its exact
  expressions in `ALLOWED_POLICIES` (`packages/database/src/conformance.ts`, reviewed with the
  migration). Restrictive policies may be added (they only narrow). Partitions are checked like their
  parent: RLS ENABLE + FORCE and the policies are per partition.
- Any table with a `tenant_id` column is classified `tenant`. Materialized views and foreign tables
  are not used; views are `WITH (security_invoker = true)`.

## 3. Columns

| Kind | Rule |
|---|---|
| Money | `<name>_minor bigint NOT NULL` with a currency column: either its own `<name>_currency char(3)` or one shared column declared for a group (e.g. an item's `currency` for sell/markup/discount/commission and `cost_currency` for cost); `CHECK (… ~ '^[A-Z]{3}$')`; never `numeric`, never float |
| FX rate | `numeric(20,10)` with `CHECK (rate > 0)` |
| Status | `text NOT NULL CHECK (status IN (...))` listing exactly `common/state-machines.v1.yaml` values (generated check, compared in CI) |
| Travel time | `local_date date`, `local_time time`, `tz text` (validated against `pg_timezone_names` by trigger), derived `starts_at timestamptz` recomputed on tzdata change |
| Identifiers | `uuid` UUIDv7; human references from per-tenant sequences |
| JSONB | only raw payloads, evidence, configuration and type-specific detail validated by a versioned schema |
| Classification | every column registered in the data dictionary (`16` §6); CI fails on an unclassified column |

## 4. Append-only and guarded tables

| Table | Guard |
|---|---|
| `fin.journal_entry`, `fin.journal_line` | no UPDATE/DELETE (trigger + grants); deferred constraint trigger: each entry balances per currency and in base (posting-rules L1/L2); `reverses_entry_id` UNIQUE; mirror check on reversal (L3); `posting_key` UNIQUE per tenant (K1); refuse a `CLOSED` period (L4) |
| `fin.recognition_unit` | one row per unit; `generation` strictly increasing; `current_entry_id` points to the unit's non-reversed recognition entry (R1, K1) |
| customer position | deferred constraint trigger per transaction: for every touched (booking, currency) `D ≥ 0`, `R ≥ 0`, `min(D, R) = 0` (posting-rules CP) |
| `pay.payment` | no UPDATE of amount/currency/method after `CAPTURED`; `reverses_payment_id` UNIQUE; `(tenant_id, method, provider, provider_txn_id)` UNIQUE |
| `pay.refund` | cap trigger under a row lock on the payment (`13` §5); status transitions guarded |
| `booking.service_charge`, `booking.booking_change`, `ops.job_event`, `audit.audit_event`, `audit.platform_event`, `ai.ai_run`, `ai.ai_approval`, `integ.external_record_version`, `integ.webhook_inbox` raw bodies, `doc.file_access_log`, `fin.credit_note` | INSERT only |
| `ai.ai_action`, `wf.approval_request` | only status/decision columns change, through guarded transitions; payload and requester never change |
| `comm.message` | body, recipient and template fields immutable once `QUEUED` |
| status columns of money/audit-critical aggregates | transition guard trigger reading the edge list (commanded machines) |

## 5. Outbox and idempotency

- `outbox.event` row written in the same transaction as the change and the audit row;
  `tenant_id NOT NULL`; relay as in `07` §1 rule 2.
- `idempotency_key (tenant_id, scope, principal_id, action, key)` UNIQUE, with `request_hash`,
  `response_ref`, `expires_at` (≥ 24 h; ≥ 30 days for money actions).
- `outbox.inbox_dedup (consumer, event_id)` UNIQUE (non-tenant technical table).
- **Source identity of imported or synchronized bookings** (owner, 2026-10-02, G2): `UNIQUE (tenant_id,
  source_system_or_channel, external_booking_id)` — per tenant, never global; held by the external-record
  table for record type `booking`. Name, phone, e-mail, route, date or amount never form identity.
- **Pre-tenant identities are globally unique** (they decide the tenant before any context
  exists, `05` §2a): `comm.channel_account (channel, provider, provider_account_id)`, inbound e-mail
  addresses (platform-generated) and `integ.integration.public_endpoint_id` each carry a UNIQUE
  index across all tenants (for channel accounts a partial index over verified identities, so an
  unverified claim cannot block the real owner); resolvers return nothing on ambiguity; covered by the adversarial suite.

## 6. Migrations

- SQL files, forward-only, reviewed; expand/contract for breaking changes (ADR-0019).
- Every migration that adds a tenant table must add: RLS ENABLE + FORCE, the tenant policy,
  composite FKs, grants for the runtime roles, data-dictionary entries, and adversarial tests
  (`19` §3) — CI refuses the migration otherwise.
- New columns from contracts v1 to include in the first booking/finance migrations:
  `booking_item.fulfilment_mode`, `booking_item.company_fee_rule_snapshot`,
  `service_segment.price_share_minor`, `service_segment.cost_share_minor`,
  `service_segment.cancellation_charge_id`, `service_segment.outcome_charge_id`,
  `booking.service_charge` (table), `ops.assignment.agreed_cost_minor`,
  `ops.assignment.late_cancel_cost_minor`, `ops.assignment.rate_basis`, `pay.refund.reason_kind`,
  `fin.journal_entry.posting_key`, `fin.recognition_unit` (table), `fin.journal_line.unit_id`,
  `fin.credit_note`, `fin.reconciliation_run`, `field_device`, `quote.availability_hold` (table),
  `wf.approval_request` (table) — see `04` §3.
