# Travel Hub → Travel OS migration rehearsal (P14)

Status: **discovery started 2026-10-02** (owner: "بروفة النقل من Travel Hub — بدون wordpress").
Strategy and rules: `../20-MIGRATION.md`. Nothing here touches Travel Hub Production: no access to its
servers or databases is requested, nothing is installed on it, and nothing is migrated before owner
sign-off per module.

## Scope

| In scope | Out of scope |
|---|---|
| Operational and commercial data of Travel Hub Egypt (Tenant Zero) held outside WordPress: bookings, customers and travellers, suppliers, drivers and vehicles, rates, payments and cash, operations records — wherever they live today (sheets, files, other tools) | **WordPress** (owner decision 2026-10-02): no data is exported from it, no plugin or webhook is installed on it, and its pages, posts, media, users and plugins are not migrated. The website keeps running unchanged |

Consequence to confirm with the owner (`OPEN_QUESTIONS.md`, OD-16): if some bookings or customer records
exist **only** inside WordPress (booking forms, WooCommerce orders, contact-form entries), they will not
reach Travel OS history unless they also exist in another source.

## Steps and where each one stands

| # | Step | Can start | Output | State |
|---|---|---|---|---|
| 1 | Discovery (read-only) | now | [`source-inventory.md`](source-inventory.md) filled per source; sample exports (anonymized) | **waiting for owner input** — which sources exist |
| 2 | Mapping specification | after 1, per source | [`mapping-spec.md`](mapping-spec.md) rows per source field | template ready |
| 3 | Export requests | after 1 | [`export-request.md`](export-request.md) sent per source, approved by the owner | template ready |
| 4 | Dry run #1 (staging, anonymized) | after P2–P6 tables exist | import report: counts, rejects, duplicates, reconciliation | not started |
| 5 | Fix + dry run #2 | after 4 | zero unexplained differences ([`reconciliation.md`](reconciliation.md)) | not started |
| 6 | Owner sign-off per module | after 5 | go / no-go | not started |
| 7 | Production import window | after 6 | freeze source module → import → reconcile → sign-off | not started |

Steps 1–3 run in parallel with P1–P6: discovery findings feed the design of the first slices (real field
lists, real volumes, real data quality) instead of waiting for P14.

## Rules (from `20` §5, repeated because they gate every step)

- Read-only exports only, each approved by the owner; no production credentials are shared with this project.
- Personal data stays in the EU region and moves only through encrypted channels; samples used for design are
  anonymized; nothing with personal data is committed to the repository.
- Every imported record keeps its source key (`ExternalRecord`: source, source id, batch) so an import batch can
  be reversed and every Travel OS record traces back to its origin.
- Imports go through the Intake/Import pipeline (`10` §5) — never direct SQL into core tables.
- The source stays authoritative until the owner signs off a module.
