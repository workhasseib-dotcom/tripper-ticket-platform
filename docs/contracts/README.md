# Contracts v1

Status: **DRAFT v1, revision 4 — complete for owner review (2026-10-01).** Revisions 2–4 apply three
rounds of independent reviews (money, security/tenancy, consistency). Round 1: all three FAIL
(3 blockers, 32 major). Round 2: consistency PASS; security 1 major, money 3 major. Round 3:
consistency PASS; security 1 major, money 2 major (all in non-base-currency and channel-identity
edge cases) — all addressed in revision 4. Started on the owner's go-ahead
("موافق، ابدأ P0 Contracts"). Nothing here is product code; after approval the files move into
`packages/contracts` in the P0 skeleton and are enforced by contract tests (`19`).

## Scope

| Covered in full (MVP, transfer-first) | Covered as framework / outline | Not in v1 (contract at its phase gate) |
|---|---|---|
| P1 tenancy, identity, sessions, roles/scopes, audit · P2 customer, catalog-lite, supply, booking · P3 integration hub, intake, imports · P4 operations, field app · P5 communication, documents, My Trip, automation policies · P6 payments, cash, ledger, settlements, periods | P7 AI approval inbox and kill switches · P10 availability holds, reservation amendments, company fee rules · P13 partner booking requests | P8 CRM (leads, inquiries, opportunities, tasks) · P9 tours/departures · P10 quote and package APIs · P11 AI assistants · P12 reporting · P15 self-service portal booking, tenant onboarding · platform administration · outbound webhook subscriptions API |

## Files

| Path | Contract | Normative source |
|---|---|---|
| `CONVENTIONS.md` | Surfaces, tenant context, commands vs reads, idempotency, concurrency, errors, money, time, pagination, masks, SSE, webhooks, versioning | — |
| `common/state-machines.v1.yaml` | Every status value and commanded edge | `23` (checked equal) |
| `actions/registry.v1.yaml` | 198 typed actions (169 HTTP commands + 29 internal system/ingress actions): permission, scope, risk class, four-eyes, step-up, concurrency, preconditions, events, reversibility, AI/automation eligibility | `02` §3, `09` |
| `actions/permissions.v1.yaml` | Permission keys, field masks, proposed default role templates | `06` |
| `api/queries.v1.yaml` | 95 read operations, 9 pre-tenant auth operations, webhook ingress | `06`, `12`, `15` |
| `api/openapi.v1.yaml` | **Generated** OpenAPI 3.1 (274 operations) | built by `tools/build.py` |
| `schemas/*.v1.yaml` | Request/response JSON Schemas (2020-12) | `03`, `04` |
| `events/envelope.schema.json` | Event envelope v1 | `07` §2 |
| `events/catalog.v1.yaml` | 204 event types with minimal payloads (machine codes, no free text) | `07` §3 (checked equal) |
| `events/payloads.v1.json` | **Generated** payload JSON Schemas | built by `tools/build.py` |
| `adapters/provider-adapter.v1.ts` | ProviderAdapter interface (strict TypeScript, compiles) | `10` §3 |
| `adapters/canonical-booking-draft.schema.json` | What adapters and intake produce | `10`, `08` §4 |
| `adapters/connector-contract-template.md` | What discovery must establish before any adapter | `10` §2 |
| `finance/posting-rules.v1.md` | Ledger posting rules: recognition per unit, charges, customer position, execution costs, FX (book base, realized result), refunds, credit notes, payment status, guards, invariants | `14` (details), OD-08/OD-23 |
| `finance/chart-of-accounts.template.v1.yaml` | Default chart template | `14` §2 |
| `finance/posting-vectors.v1.yaml` · `finance/status-vectors.v1.yaml` | 20 journal scenarios (incl. foreign-currency bookings, payables, holds) · 16 payment-status and 7 guard cases | posting rules |
| `database/conventions.v1.md` | Roles, RLS template, composite FKs, column rules, append-only guards, migrations | `04` §1, `05` |
| `connectors/` | One approved contract per provider — none yet (discovery pending, OD-02/OD-16/OD-17) | `10` §2 |

## How to check

```bash
pip install jsonschema pyyaml openapi-spec-validator   # contract tooling only
python docs/contracts/tools/build.py                    # regenerate openapi + payloads after editing sources
python docs/contracts/tools/validate.py                 # 14 sections, all must PASS
```

`validate.py` checks: money vectors (balance per currency and base, reversal mirrors, customer
position invariant, recognition equals the reference `T`, order independence), generated files
up to date, OpenAPI 3.1 validity, state machines equal `23`, schemas (no `number` type, every
`*_minor` integer with the lexical money rule, ISO currencies, no `tenant_id` field), registry
rules (CRITICAL never AI-proposable; money and cancellations never automatable; four-eyes never
automatable; permission surface = operation surface; POST-only commands; known events,
schemas, compensating actions), permissions and role templates (field/portal/partner roles only
hold their surface's keys; no unused keys), events equal `07` and carry no personal-data
fields, every event has a producing action, masks resolve to real fields, step-up follows the
permission key, approval/automation/secret-output rules, and the money lexical rule. Two mutation
suites (39 + 45 mutants, including every surviving mutant the reviewers reported) prove the checks
fail when the contracts are broken.

## Change rules

- Sources are edited; `api/openapi.v1.yaml` and `events/payloads.v1.json` are regenerated, never
  edited by hand.
- A new status value goes into `23` first, then `common/state-machines.v1.yaml`.
- A new event goes into `07` §3 and `events/catalog.v1.yaml` together.
- After owner approval, any change is a PR with a note in `DECISIONS.md`; breaking changes need
  a new version (`CONVENTIONS.md` §14).

## Architect proposals inside v1 that need a decision

Listed in `OPEN_QUESTIONS.md` (OQ-CON-1 … OQ-CON-9) and, for accounting points, under OD-08.
