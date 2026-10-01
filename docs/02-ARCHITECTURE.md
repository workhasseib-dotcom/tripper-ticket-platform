# 02 — Container / Service Architecture

Status: PROPOSED. C4 level 2. Technology choices are recommendations with trade-offs; each
is an ADR in `ADR/`. The core stack (OD-05) was approved by the owner on 2026-10-01: ADR-0002,
0003, 0004, 0005, 0006, 0007, 0010, 0012 and Next.js (ADR-0011). The other rows of §4 remain
proposed with the architecture package.

## 1. Architectural style

**Modular monolith, event-driven internally, deployed as a few containers.**

- One TypeScript codebase, one PostgreSQL database (per environment), strict module
  boundaries enforced by package structure and lint rules (no cross-module table access;
  modules talk through public application services and domain events).
- Separate **deployables** from the same codebase: `api` (HTTP), `worker` (jobs, outbox relay,
  integrations, AI runs), and the web front ends. They scale independently.
- Microservices are **not** recommended at this stage: the domain is still being discovered,
  the team is small, and distributed transactions would undermine financial correctness.
  Module boundaries are drawn so a module can be extracted later if load or team size
  justifies it (ADR-0001).

Challenge to the mission's `/apps/ai` (approved by the owner, OD-21(b), 2026-10-01): a separately deployed AI service is not recommended
for Phase 0–11. The AI Brain must act **only** through the same authorization and action
layer as humans; running it inside `api`/`worker` as the `ai` module keeps one enforcement
point. A dedicated `ai` deployable (or a Python service for document intelligence) is a
later extraction with its own ADR when there is a measured reason (ADR-0009).

## 2. Containers

```mermaid
flowchart TB
  subgraph Clients
    CON[Staff console<br/>Next.js · app.&lt;domain&gt;]
    FLD[Field PWA<br/>Next.js · field.&lt;domain&gt;]
    POR[Customer + supplier portal<br/>Next.js · portal.&lt;domain&gt;]
    EXT[External systems<br/>webhooks · API clients]
  end

  subgraph Edge
    WAF[CDN / WAF / TLS · rate limits]
  end

  subgraph Runtime
    API[api — REST + OpenAPI, webhooks, SSE<br/>NestJS on Fastify]
    WRK[worker — outbox relay, jobs, sync,<br/>schedulers, AI runs, documents]
  end

  subgraph Data
    PG[(PostgreSQL 16+<br/>RLS · pgvector · pg_trgm)]
    RDS[(Redis<br/>queues · cache · rate limits)]
    S3[(Object storage<br/>private buckets)]
    KMS[KMS / secrets manager]
  end

  subgraph Observability
    OTEL[OpenTelemetry collector → logs · metrics · traces · errors]
  end

  CON --> WAF
  FLD --> WAF
  POR --> WAF
  EXT --> WAF
  WAF --> API
  API --> PG
  API --> RDS
  API --> S3
  API --> KMS
  WRK --> PG
  WRK --> RDS
  WRK --> S3
  WRK --> KMS
  WRK --> LLMs[AI providers]
  WRK --> 3P[Connectors: messaging, payments,<br/>flights, maps, FX, sources]
  API -. traces .-> OTEL
  WRK -. traces .-> OTEL
```

| Container | Responsibility | Scales by |
|---|---|---|
| `web` (staff console) | Operations Control Center, bookings, CRM, finance, settings, AI command bar | Stateless; CDN |
| `field` (PWA) | Driver/rep/guide job execution, offline-tolerant queue of state changes | Stateless; separate origin and cookie scope |
| `portal` | Customer "My Trip" (magic link), supplier portal | Stateless; separate origin |
| `api` | Authentication, authorization, application services (typed commands/queries), webhook ingress, SSE for live updates, OpenAPI | Horizontal |
| `worker` | Outbox relay, event consumers, sync jobs, schedulers (e.g. "departure tomorrow"), document rendering, AI runs, message dispatch | Horizontal per queue |
| PostgreSQL | System of record, RLS tenant boundary, outbox, audit, pgvector knowledge, full-text search | Vertical + read replica for reporting |
| Redis | Job queues (BullMQ), rate-limit counters, short-lived cache, pub/sub for live updates | Managed |
| Object storage | Files and generated documents | Managed |

Why three front-end origins: external actors (drivers, suppliers, travellers) never share a
session cookie, origin or bundle with the staff console. A compromised field session cannot
reach staff endpoints, and staff-only code is never shipped to external devices (ADR-0011).

## 3. Internal structure of `api` / `worker`

```
HTTP / webhook / job  ──►  Interface layer (controllers, webhook handlers, job handlers)
                             │  authn → tenant context → request validation (zod/OpenAPI)
                             ▼
                          Application layer: typed COMMANDS and QUERIES per module
                             │  authorization (policy engine) · rules engine checks ·
                             │  idempotency · transaction boundary
                             ▼
                          Domain layer: aggregates, state machines, invariants (pure TS)
                             ▼
                          Infrastructure: repositories (SQL), outbox, connectors, AI gateway
```

- **One transaction per command**: state change + audit record + outbox events commit
  together (ADR-0006). Side effects (messages, connector calls, AI runs) happen only after
  commit, from the outbox.
- **Every command is a typed action** with: name, input schema, required permission and scope,
  risk class, idempotency key, audit template. Humans (UI), integrations (API) and the AI
  Brain all invoke the same actions — there is no AI-only write path (`09-AI-GOVERNANCE.md`).
- **Queries** go through the same authorization; list endpoints are tenant-scoped by RLS and
  scope-filtered by the policy engine.

## 4. Recommended stack (with the reason it was chosen)

| Concern | Recommendation | Why / trade-off | ADR |
|---|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | Shared types/contracts across api, worker, web; incremental builds | 0002 |
| Language | TypeScript (strict) everywhere | One language for domain, contracts, UI; Python only if a measured need (document OCR/ML) appears | 0002 |
| Web | Next.js (App Router) + React | Mature, SSR for portals, good PWA support; UI never holds business rules | 0011 |
| API framework | NestJS on the Fastify adapter | Explicit modules/DI/guards fit ~22 bounded contexts; OpenAPI generation; Fastify performance. Trade-off: decorator "magic" — mitigated by keeping domain code framework-free | 0003 |
| Database | PostgreSQL 16+ (managed) | RLS, transactional outbox, JSONB for raw payloads, pgvector, pg_trgm, mature tooling | 0004 |
| Data access | Drizzle ORM for typed queries + **hand-written SQL migrations** | SQL-first: RLS policies, triggers, grants and constraints are reviewed as SQL; transaction-scoped `SET LOCAL` for tenant context is straightforward. Prisma's RLS/session-variable story is weaker. | 0005 |
| Jobs | Transactional outbox in PostgreSQL + BullMQ (Redis) | Outbox makes enqueue atomic with data; BullMQ gives retries, backoff, per-connector rate limiting, priorities. Temporal deferred until workflows need long-running durable orchestration (revisit trigger in ADR) | 0006, 0007 |
| Long human waits | Modelled as **state machines in PostgreSQL** (approvals, confirmations), not as sleeping workflows | Survives deploys, queryable, auditable | 0007 |
| Search | PostgreSQL full-text + trigram (RLS applies automatically); dedicated engine only later with proven tenant filtering | Avoids a second copy of PII outside the tenant boundary | 0012 |
| Vector retrieval | pgvector in the same database, tenant-scoped by RLS | Knowledge retrieval inherits the tenant boundary; no separate vector SaaS holding tenant data | 0010 |
| Real-time | Server-Sent Events from `api`, fan-out via Redis pub/sub, sourced from outbox events; notices carry only ids (clients re-fetch through authorized queries, `07` §5) | Simpler than WebSockets for one-way live status; reconnect with last-event-id; no data bypasses authorization | 0013 |
| AI | Provider-agnostic AI Gateway module + typed tool/action layer | Swap providers per task; per-task model class, budget, latency, data policy | 0009 |
| Files | S3-compatible object storage, private, signed URLs, per-tenant prefixes + per-object access check | Standard; no public buckets | 0015 |
| Documents/PDF | Deterministic HTML templates → PDF renderer in `worker` (headless Chromium), template version pinned per document | Reproducible output; document hash stored | 0016 |
| Secrets | Cloud KMS / secrets manager; envelope encryption for sensitive columns | Rotation without redeploy | 0017 |
| Observability | OpenTelemetry SDK → collector → vendor-neutral backends | Traces across api → outbox → worker → connector | 0018 |
| Deployment | Containers, IaC (OpenTofu/Terraform), CI/CD with migration gate | Reproducible environments: local, dev, staging, prod | 0019 |

## 5. Cross-cutting architecture rules

1. A module owns its tables. Other modules read them only through the owner's query services
   or read models built from events (enforced by lint/dependency rules and DB grants per schema
   where practical).
2. No business rule lives in the UI. The UI calls typed actions and renders server-computed
   permissions and validation results.
3. No provider-specific column in core tables. Provider facts live in the Integration Hub
   (`external_record`) and are referenced, not merged.
4. Every table holding tenant data carries `tenant_id`, has RLS **enabled and forced**, and is
   referenced through composite `(tenant_id, id)` foreign keys (`05-TENANCY.md`).
5. All identifiers are UUIDv7 (time-ordered, index-friendly; they reveal creation time and are
   **not secrets** — authorization never relies on an id being hard to guess, `16` §2)
   (ADR-0008). Human-readable references (e.g. `TH-2026-004512`) are separate, per-tenant
   sequences.
6. Time is stored as `timestamptz` (UTC) plus, for travel events, the **local time and IANA
   zone** of the place (pickups, flights, check-ins are local facts) (ADR-0020).
7. Money is `amount_minor bigint` + `currency char(3)` everywhere; FX conversions store rate,
   source and timestamp (`14-FINANCE.md`).
