# P14 progress (owner model, 2026-10-02)

P14 overall stays **PROVISIONAL** until scope and weights are frozen. Two things are reported separately:
**documentation / framework status** (what exists to work with) and **data migration readiness** (what has
been done with real data). Documents never count as migration progress; finished framework work is still
shown as finished.

## Documentation / framework status

| Track | Status | Evidence |
|---|---|---|
| A. Discovery framework | **complete (baseline fa21523 + this revision)** | `README.md` and the files it lists; inventory schema frozen (v1) |
| E. Synthetic pipeline readiness | **pipeline proof built and passing** — not real-data readiness | `packages/migration-kit`, 26 tests on fabricated fixtures (`synthetic-harness.md`) |

## Data migration readiness (real data)

| Track | Counts | Done / total | % | Status |
|---|---|---|---|---|
| B. Source confirmation | sources technically confirmed (7 confirmation fields each) | 0 / 12 (8 business-known) | 0 % | PROVISIONAL |
| C. Field mapping | source fields with a verified mapping row | 0 / unknown | 0 % | PROVISIONAL — waits for real exports |
| D. Export readiness | stage-1 requests approved by the owner | 0 / 12 (S01, S08 prepared) | 0 % | PROVISIONAL |
| F. Real dry-run readiness | P2–P6 tables, staging environment, approved redacted data, verified mapping | 0 / 4 | 0 % | blocked by P2–P6 |
| G. Real dry-run execution | dry runs executed | 0 / 2 | 0 % | not started |
| H. Reconciliation | checks R1–R11 passed on the last real dry run | 0 / 11 | 0 % | not started (math proven on synthetic data) |
| I. Final migration readiness | modules signed off by the owner | 0 / unknown | 0 % | not started |

**P14 data migration readiness: 0 % (PROVISIONAL).**

## Blockers

| # | Blocker | Needed from | Unblocks |
|---|---|---|---|
| B1 | Technical confirmation of the business-known sources (location, owner, count, date range, export mechanism, entity ownership, quality) | owner | B |
| B2 | S01 stage-1 request approved and sent (`stage1-request-S01.md`) | owner | B, C, D for S01 |
| B3 | Channel export formats (Intui, OnWayTransfers, FindTransfers, World Transfer) and B2B partner formats | owner / channel accounts | S02–S05, S07 |
| B4 | A site administrator to run the SELECT-only script on a backup copy or with a SELECT-only user (`stage1-request-S08.md`) | owner | S08 |
| B5 | Payment and accounting sources inspected; accountant's history requirement (OD-08) | owner / accountant | S09, S10 |
| B6 | Approved encrypted channel and approved storage for exports | owner | all stage-2 samples |
| B7 | Owner decision OD-24 DATA_RESIDENCY_REGION | owner | stage-2 samples and real dry runs |
| B8 | P2–P6 canonical tables (incl. the G1 requirement structure and G2 identity) | P2–P6 delivery | F, G |
