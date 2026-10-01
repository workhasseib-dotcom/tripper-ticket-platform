# Architecture Decision Records

Status: **PROPOSED** — awaiting owner architecture review, except: ADR-0009, ADR-0026 and the service-type part of ADR-0024, **ACCEPTED** by the owner on
2026-10-01 (OD-21); ADR-0002, 0003, 0004, 0005, 0006, 0007, 0010, 0012 and the Next.js technology in ADR-0011, **ACCEPTED** on 2026-10-01 (OD-05, stack); they are expanded to full form in the P0 contracts phase. Accepted ADRs change only through a new ADR that supersedes them. These are **summary ADRs** pointing to the detailed rationale in the referenced document; each is expanded to full form (context, options with trade-offs, consequences) when the owner accepts it.

| ADR | Title | Doc |
|---|---|---|
| [ADR-0001](ADR-0001.md) | Modular monolith with separate deployables | 02 §1 |
| [ADR-0002](ADR-0002.md) | TypeScript monorepo (pnpm + Turborepo) | 24 |
| [ADR-0003](ADR-0003.md) | NestJS on the Fastify adapter for the API | 02 §4 |
| [ADR-0004](ADR-0004.md) | PostgreSQL 16+ as the single source of truth | 02, 04 |
| [ADR-0005](ADR-0005.md) | Drizzle for typed queries + hand-written SQL migrations | 04 §1 |
| [ADR-0006](ADR-0006.md) | Transactional outbox for all domain events | 07 §1 |
| [ADR-0007](ADR-0007.md) | BullMQ for job execution; human waits as DB state machines; Temporal deferred | 02 §4, 07 |
| [ADR-0008](ADR-0008.md) | UUIDv7 identifiers + per-tenant human references | 02 §5 |
| [ADR-0009](ADR-0009.md) | AI Brain as a module inside api/worker behind an AI Gateway; no separate AI service yet | 08, 02 §1 |
| [ADR-0010](ADR-0010.md) | pgvector in the main database for tenant knowledge | 08 §11 |
| [ADR-0011](ADR-0011.md) | Three front-end origins: console, field, portal | 02 §2 |
| [ADR-0012](ADR-0012.md) | Search on PostgreSQL full-text + trigram first | 25 §3 |
| [ADR-0013](ADR-0013.md) | Server-Sent Events for live updates | 02 §4 |
| [ADR-0014](ADR-0014.md) | No scraping or undocumented provider interfaces without explicit owner approval | 10 §2, 11 §3 |
| [ADR-0015](ADR-0015.md) | Private S3-compatible object storage with signed URLs and per-access checks | 25 §5 |
| [ADR-0016](ADR-0016.md) | Deterministic document generation (template version + snapshot → PDF) | 25 §4 |
| [ADR-0017](ADR-0017.md) | Secrets manager + KMS envelope encryption, per-tenant data keys | 16 §4 |
| [ADR-0018](ADR-0018.md) | OpenTelemetry for traces/metrics/logs | 17 |
| [ADR-0019](ADR-0019.md) | Containers + IaC + CI/CD with expand/contract migrations | 18 |
| [ADR-0020](ADR-0020.md) | Travel times stored as UTC instant + local date/time + IANA zone | 02 §5 |
| [ADR-0021](ADR-0021.md) | Shared schema multi-tenancy with RLS ENABLE+FORCE, composite tenant FKs, silo option | 05 |
| [ADR-0022](ADR-0022.md) | Authorization = RBAC + scopes (GLOBAL/BRANCH/TEAM/ASSIGNED/OWN) + attribute policies, enforced at API and DB | 06 |
| [ADR-0023](ADR-0023.md) | Double-entry, append-only ledger as financial truth | 14 |
| [ADR-0024](ADR-0024.md) | Canonical booking (Booking → Item → Segment) + ExternalRecord + ProviderAdapter; service types as plug-ins | 03 §1, 10 |
| [ADR-0025](ADR-0025.md) | Field ownership per integration (provider / travel_os / shared + conflict review) | 10 §7, 11 §4 |
| [ADR-0026](ADR-0026.md) | AI writes only via typed actions with risk classes and human approval for HIGH risk | 09 |
| [ADR-0027](ADR-0027.md) | Deterministic rules engine for operational requirements | 12 §2 |
| [ADR-0028](ADR-0028.md) | Event envelope + versioned JSON Schemas | 07 §2 |
| [ADR-0029](ADR-0029.md) | Server-side revocable sessions per surface; MFA for privileged roles; magic links | 16 §2 |
| [ADR-0030](ADR-0030.md) | Internationalization as data (EN/AR/DE/RU initial, RTL) | 15 §4 |
