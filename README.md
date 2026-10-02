# Travel OS + AI Brain (working name)

The operating system for modern travel companies: multi-tenant, API-first, PostgreSQL as the
source of truth, an Integration Hub for every booking source, operations, CRM, communications,
commerce, finance, reporting — and a governed AI Brain that reads, reasons and proposes.

**Status: Phase 0 — architecture and contracts v1 approved; monorepo skeleton (no product features yet).**

## Developer quick start

Requirements: Node 22 (`.nvmrc`), pnpm 10 (`corepack enable`), PostgreSQL 16 binaries, Python 3.11+ for the
contract tools (`pip install -r docs/contracts/tools/requirements.txt`).

```bash
pnpm install
scripts/db-local.sh up        # private local PostgreSQL 16 on 127.0.0.1:5544; credentials in .local/ (git-ignored)
pnpm db:migrate               # forward-only migrations as tos_migrator → tos_owner, then catalog conformance
pnpm verify                   # everything CI runs: format, lint, typecheck, tests, build, contracts, database
```

Layout: `apps/` (api, worker, web, field, portal) compose `modules/` (bounded contexts, from P1) and
`packages/` (domain-kernel, contracts, database, observability) — see
[24 Repository structure](docs/24-REPOSITORY-STRUCTURE.md). Contracts in `docs/contracts/` are the source of
truth; `packages/contracts` is generated from them (`pnpm contracts:build`).

| Start here | |
|---|---|
| Current state | [CURRENT_STATE.md](CURRENT_STATE.md) |
| Owner decisions and open questions | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) |
| Decisions | [DECISIONS.md](DECISIONS.md) · [docs/ADR](docs/ADR/README.md) |
| Glossary | [GLOSSARY.md](GLOSSARY.md) |

## Architecture set
| # | Document |
|---|---|
| 00 | [Product vision and definition](docs/00-PRODUCT-VISION.md) |
| 01 | [System context](docs/01-SYSTEM-CONTEXT.md) |
| 02 | [Container / service architecture](docs/02-ARCHITECTURE.md) |
| 03 | [Bounded context map and domain model](docs/03-DOMAIN-MODEL.md) |
| 04 | [ERD v1](docs/04-ERD.md) |
| 05 | [Tenancy model](docs/05-TENANCY.md) |
| 06 | [Authorization model](docs/06-AUTHORIZATION.md) |
| 07 | [Event architecture and catalogue](docs/07-EVENTS.md) |
| 08 | [AI Brain architecture](docs/08-AI-BRAIN.md) |
| 09 | [AI action / approval model](docs/09-AI-GOVERNANCE.md) |
| 10 | [Integration architecture](docs/10-INTEGRATIONS.md) |
| 11 | [TripperTicket adapter boundary](docs/11-TRIPPERTICKET.md) |
| 12 | [Operations architecture](docs/12-OPERATIONS.md) |
| 13 | [Commerce: catalog, pricing, quotes, packages, payments](docs/13-COMMERCE.md) |
| 14 | [Finance architecture](docs/14-FINANCE.md) |
| 15 | [Communication architecture](docs/15-COMMUNICATIONS.md) |
| 16 | [Security model](docs/16-SECURITY.md) |
| 17 | [Observability model](docs/17-OBSERVABILITY.md) |
| 18 | [Deployment architecture](docs/18-DEPLOYMENT.md) |
| 19 | [Test strategy](docs/19-TESTING.md) |
| 20 | [Migration strategy from Travel Hub](docs/20-MIGRATION.md) |
| 21 | [Phase plan](docs/21-ROADMAP.md) |
| 22 | [Risk register](docs/22-RISK-REGISTER.md) |
| 23 | [State machines](docs/23-STATE-MACHINES.md) |
| 24 | [Repository structure](docs/24-REPOSITORY-STRUCTURE.md) |
| 25 | [Experience, search, documents, files, customization](docs/25-EXPERIENCE-SEARCH-DOCUMENTS.md) |
| — | [Contracts v1 (approved)](docs/contracts/README.md) |
| — | [Migration rehearsal — discovery layer (P14)](docs/migration/README.md) |
| — | [Partner API & connectivity discovery (P14-J)](docs/integrations/README.md) |
