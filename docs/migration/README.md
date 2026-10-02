# Travel Hub → Travel OS migration rehearsal (P14) — discovery layer

Status: **discovery in progress — all percentages PROVISIONAL until the real source inventory is confirmed.**
Owner decisions: 2026-10-02 ("بروفة النقل من Travel Hub", then "P14 MIGRATION DISCOVERY — OWNER DECISIONS").
Strategy and general rules: `../20-MIGRATION.md`.

## Scope

- **Travel OS target:** the operational and commercial history of Travel Hub Egypt (Tenant Zero).
- **WordPress / WooCommerce is NOT a Travel OS target**, and nothing is installed on, modified in, written to
  or changed in its database. It **is** inventoried **read-only** as a possible historical source
  (`READ_ONLY_LEGACY_SOURCE`), because some bookings, inquiries, orders or payment references may exist only
  there. First pass: counts, schema and redacted samples only — no personal data export
  ([`wordpress-readonly-discovery.sql`](wordpress-readonly-discovery.sql)).
- **Passport numbers are not migrated** — metadata only ([`pii-classification.md`](pii-classification.md) §3).
- Travel Hub Production is never written to; no production credentials are shared with this project.

## Discovery layer (complete before dry runs)

| Deliverable | File | State |
|---|---|---|
| Source inventory | [`source-inventory.md`](source-inventory.md), [`inventory/`](inventory/) (frozen schema v1) | 8 business-known; **0 of 12 technically confirmed** |
| Coverage matrix | [`coverage-matrix.md`](coverage-matrix.md) | all rows UNKNOWN until owner input |
| Field dictionary | [`field-dictionary.md`](field-dictionary.md) | expected fields listed as hypotheses; nothing verified |
| Source-to-canonical mapping | [`mapping-spec.md`](mapping-spec.md) | canonical targets fixed; source rows pending samples |
| Status crosswalk | [`status-crosswalk.md`](status-crosswalk.md) | canonical side fixed; source values pending |
| Currency rules | [`currency-rules.md`](currency-rules.md) | rules fixed |
| Timezone rules | [`timezone-rules.md`](timezone-rules.md) | rules fixed; per-source zone UNKNOWN |
| Identity / dedup rules | [`identity-dedup-rules.md`](identity-dedup-rules.md) | rules fixed |
| PII classification + passport policy | [`pii-classification.md`](pii-classification.md) | rules fixed |
| Data quality rules | [`data-quality-rules.md`](data-quality-rules.md) | rules fixed |
| Reconciliation spec | [`reconciliation-spec.md`](reconciliation-spec.md) | spec fixed |
| Export requests | [`export-requests.md`](export-requests.md) | drafted per source; none approved or sent |
| Migration risk register | [`migration-risk-register.md`](migration-risk-register.md) | initial |
| Stage-1 requests | [`stage1-request-S01.md`](stage1-request-S01.md), [`stage1-request-S08.md`](stage1-request-S08.md) | prepared; not yet approved/sent |
| Crosswalk templates | [`crosswalks/`](crosswalks/) (status, currency, requirement) | templates ready |
| Synthetic migration harness | [`synthetic-harness.md`](synthetic-harness.md), `packages/migration-kit` | pipeline proof passing (26 tests) |
| Progress (tracks A–I) | [`progress.md`](progress.md) | framework complete; data readiness 0 % — PROVISIONAL |

Writing a rule or a template is not progress on the migration itself: progress counts confirmed sources,
verified mappings, approved exports and executed runs ([`progress.md`](progress.md)).

## Non-negotiable rules

1. Read-only exports only, each approved by the owner; no write access to any source.
2. **DATA_RESIDENCY = GERMANY / EU** (OD-24 approved 2026-10-02: default architecture; every external processor
   handling protected customer data is verified individually — none is assumed EU-resident). Safeguards in force: encrypted transfer, approved storage only, no personal
   data in Git, redacted discovery samples, least-privilege access, provenance for every imported record.
3. Original currency preserved; a missing currency is rejected/quarantined, never guessed.
4. An unknown status is rejected/quarantined, never inferred.
5. Duplicate candidates go to a review queue, never an automatic merge.
6. Every imported record keeps its source system, source identifier and import batch (provenance).
7. Timestamps are interpreted in the **source's** time zone, never assumed to be Cairo.
8. Imports go through the Intake/Import pipeline (`../10-INTEGRATIONS.md` §5), never direct SQL into core tables.
9. The source stays authoritative until the owner signs off a module; every import batch is reversible.
