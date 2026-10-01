# 19 — Test Strategy

Status: PROPOSED. Tests are part of the definition of done; security and money tests are
**release gates**, not optional suites.

## 1. Layers

| Layer | What | Where it runs |
|---|---|---|
| Unit | Domain aggregates, state machines (every allowed and forbidden transition), pricing engine, rules engine, adapters' `parse`/`normalize` (pure) | Every PR |
| Database (adversarial) | Tenant isolation for every table × runtime role; FORCE RLS; policy set pinned; composite FKs (catalog check); grants/ownership/role attributes pinned; append-only triggers; money guards (balanced entries, unique reversal, refund cap under concurrency); outbox atomicity | Every PR (ephemeral PostgreSQL) |
| Contract | Provider adapters against recorded anonymized fixtures; event schemas (producer and consumer); OpenAPI (breaking-change detection) | Every PR; sandbox contracts nightly |
| Integration | API + DB + worker + Redis + object storage (Testcontainers) for each vertical slice | Every PR |
| Authorization | Route × role matrix generated from the action registry; IDOR; field masks; external surfaces | Every PR |
| End-to-end | Playwright: console, field PWA (incl. offline replay), portal; critical journeys per slice | Merge to main + release |
| Concurrency | Two-session tests for double execution, refund caps, duplicate webhooks, simultaneous assignment | Every PR (DB layer) |
| AI evaluation | Golden datasets (intake, classification, upsell, briefs), grounding violations = 0, prompt-injection suite, regression gate per model/prompt version | On AI changes + nightly |
| Performance | Board with N thousand jobs/day, webhook bursts, outbox lag under load | Before release of each slice |
| Resilience | Provider outage / timeout / rate-limit simulation, retries, idempotent replay, dead-letter recovery | Before release |
| Migration | Dry runs of Tenant Zero data mapping with reconciliation reports (`20`) | Migration project |
| Mutation testing | For money, authorization and rules modules: sample mutants must be killed (a surviving mutant with an effect is a missing test) | Per release for those modules |

## 2. Test data

Synthetic seed data per tenant (at least two tenants in every test database so isolation is
always exercised). Anonymized Tenant Zero samples only for AI evals and adapter fixtures, with
PII removed; never raw production data in non-production environments.

## 3. Gates

- A PR cannot merge with: failing tests, a new table without RLS/FORCE/tenant FK, a new action
  without authorization matrix rows, a new column without data classification, an event schema
  breaking change without a version bump.
- A release cannot ship with: any cross-tenant finding, any money-guard failure, AI grounding
  violations on the golden set, open critical security findings.
- Independent review (separate reviewer from the author) for security- and money-critical
  changes before each gate (`21-ROADMAP.md`).
