# 24 — Repository Structure

Status: PROPOSED (ADR-0002). Created only after owner approval of the architecture (Phase 0
skeleton). Private repository (OD-20); never in a public repository.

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
