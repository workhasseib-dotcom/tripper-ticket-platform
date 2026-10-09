# 24 — Repository Structure

Status: ACCEPTED (ADR-0002); P0 skeleton built 2026-10-01 (see "P0 skeleton as built" below).
Private repository (OD-20); never in a public repository.

```
travel-os/
├── apps/
│   ├── web/            # staff console (Next.js) — app.<domain>
│   ├── field/          # driver / rep / guide PWA (Next.js) — field.<domain>
│   ├── portal/         # customer "My Trip" + supplier portal (Next.js) — portal.<domain>
│   ├── api/            # HTTP API, webhooks, SSE (NestJS on Fastify) — composes modules
│   └── worker/         # outbox relay, consumers, schedulers, sync, documents, AI runs
├── modules/            # bounded contexts (framework-free domain + application + infra per module)
│   ├── tenancy/  identity/  audit/  rules/
│   ├── customer/ catalog/  supply/  sales/  quote/  booking/  operations/
│   ├── service-types/ (transfer/ tour/ stay/ package/)
│   ├── commerce/ finance/ fx/  communication/  documents/
│   ├── integration-hub/ (adapters/<provider>/)  intake/  workflow/
│   ├── ai/ (gateway/ context/ agents/ actions/ knowledge/ evals/)
│   └── reporting/  search/
├── packages/
│   ├── domain-kernel/  # ids (UUIDv7), Money, time (local + zone), Result, state-machine helper
│   ├── contracts/      # OpenAPI, event JSON Schemas, action registry schemas, adapter interface
│   ├── database/       # SQL migrations, RLS helpers, roles/grants, data-classification registry, test harness
│   ├── auth/           # policy engine, permissions, scopes, field masks
│   ├── events/         # outbox, relay, consumer framework, envelope
│   ├── ui/             # design system (tenant-themable), command palette, data grid
│   ├── i18n/           # locales (en, ar, de, ru), RTL support, formatting
│   ├── observability/  # OTel setup, logger with redaction
│   └── testing/        # factories, two-tenant fixtures, adversarial DB test helpers
├── infra/              # OpenTofu/Terraform, container definitions, local docker-compose
├── docs/               # this architecture set, ADR/, contracts/, runbooks/
├── CURRENT_STATE.md  DECISIONS.md  OPEN_QUESTIONS.md  GLOSSARY.md  CLAUDE.md  README.md
└── .github/ (or CI equivalent) workflows
```

Rules:
- `modules/<x>` exports a public API (application services, query services, event types);
  importing another module's internals fails lint (dependency-cruiser / eslint boundaries).
- Domain code in modules has no dependency on NestJS, Next.js or the database driver.
- `apps/*` only compose modules; no business logic in apps.
- Adapters live under `integration-hub/adapters/<provider>/` with their fixtures and contract
  tests; removing a folder removes the connector.

## P0 skeleton as built (2026-10-01)

| Path | Contents in P0 |
|---|---|
| root | pnpm 10 workspace + Turborepo 2; TypeScript 6.0.3 strict (`tsconfig.base.json`); ESLint flat config with `eslint-plugin-boundaries` (packages → packages only; modules never import apps; apps never import other apps; across elements only the public entry) and `no-restricted-imports` (no relative paths into another package/module, nothing from apps); Prettier |
| `packages/domain-kernel` | Money (integer minor units, strict `*_minor` JSON parsing incl. prototype-key refusal, half-away-from-zero conversion, largest-remainder allocation), UUIDv7, local travel time → instant (DST gap/overlap rules tested on Africa/Cairo), state-machine guard, Result |
| `packages/contracts` | TypeScript view **generated** from `docs/contracts` (state machines, actions, permissions, events, queries); CI fails when stale. YAML parsed as 1.1, identical to the Python validator (checked) |
| `packages/database` | `bootstrap/` cluster roles (no passwords) and database creation; forward-only SQL migrations (`0001_schemas`, `0002_foundation`: `sys.table_class`, `sys.current_tenant_id()`, `sys.require_tenant_id()`, `sys.uuidv7()`, `sys.forbid_mutation()`); runner (advisory lock, sha256 checksums, one transaction per file as `tos_owner` with row security off so unfiltered backfills fail loudly, refuses edited/unknown migrations and transaction/role statements, verifies it still holds its transaction and role, runs the catalog conformance checks **inside** each migration's transaction so a non-conforming migration never commits); catalog conformance checks (roles, memberships, ownership, partitions, exact policy expressions, classification, relation kinds, column types through domains/arrays, status CHECKs, definer functions, privileges); `assertRuntimeRole`; `withTenant` (transaction-local context); adversarial DB tests |
| `packages/connectors` | P14-J connector lab: common connector interface (inbound, distribution), tri-state capability model, partner policy (data, sourced rules), credential binding + scope, read-only by operation effect, reconciliation strategy selection, production-readiness checks, integration gateway (signatures, replay window, idempotency, modes, partner and tenant isolation, audit), mock adapters `intui` (hypothetical), `onway`, generic marketplace — synthetic fixtures |
| `packages/intake` | UOI-1 universal order intake (cross-cutting workstream): canonical intake boundary (IntakeItem envelope), deterministic extraction with evidence spans, provider/service recognition, validation, confidence, duplicate/conflict, review policy (`23` §10), canonical booking draft (approved schema), e-mail/WhatsApp admission, persistence boundary, closed pax grammar, AI port (off) — Text Intake baseline: CSV / XLSX / PDF / attachments / partner events HOLD — synthetic fixtures only |
| `packages/migration-kit` | P14 migration pipeline proof (synthetic fixtures only): normalization, quarantine, identity, round trips, requirement metadata, reconciliation, PII-free stage-1 profiler |
| `packages/observability` | pino logger with key redaction and a safe error serializer (no attached objects) |
| `apps/api` | NestJS 12 on Fastify 5: 1 MiB body limit, strict JSON parser (`400 non_integer_minor_units`), RFC 9457 problems with the full closed code list, server-generated UUIDv7 request ids, request logs without query strings, security headers incl. HSTS, start-up refusal unless connected as `app_api`, `/health/live` and `/health/ready` (internal) |
| `apps/worker` | process lifecycle (stays up until SIGTERM/SIGINT, ordered start, reverse stop, grace period); no consumers until P1 |
| `apps/web`, `apps/field`, `apps/portal` | Next.js 16 shells: per-request CSP nonce (`proxy.ts`), HSTS, frame DENY, no `x-powered-by`; no screens yet |
| `modules/` | empty until P1 (README) |
| `scripts/` | `db-local.sh` (private PostgreSQL 16 cluster on 127.0.0.1:5544, generated credentials in git-ignored `.local/`), `verify.sh` (all CI checks locally) |
| `infra/` | optional docker-compose (127.0.0.1 only); hosted infrastructure waits for the provider/region confirmation |
| `.github/workflows/ci.yml` | checks, contracts validation, database (migrate from zero twice + conformance + adversarial tests), gitleaks (pinned, checksum-verified), dependency audit; actions pinned to SHAs, read-only token |

Database schema `sys` is technical (ledger and helpers) and is the only schema exempt from table
registration. OpenAPI-derived TypeScript types are deferred until the first endpoints (P1); the
generator then chosen must support TypeScript 6.

