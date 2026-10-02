# P14 progress — seven measures (PROVISIONAL)

All figures are **PROVISIONAL** until the real source inventory is confirmed by the owner. Documents and
templates do not count as progress; each measure counts real items.

| Measure | Counts | Done / total | % | Status |
|---|---|---|---|---|
| Discovery completion | sources confirmed (exists, owner, class, count, date range, export method) | 0 / 12 candidates | 0 % | PROVISIONAL |
| Mapping completion | source fields with a verified mapping row | 0 / unknown | 0 % | PROVISIONAL — total unknown until field dictionaries exist |
| Export readiness | stage-1 export requests approved by the owner | 0 / 12 | 0 % | PROVISIONAL |
| Dry-run readiness | prerequisites met: P2–P6 tables, staging environment, approved redacted data, mapping verified | 0 / 4 | 0 % | blocked by P2–P6 |
| Dry-run execution | dry runs executed | 0 / 2 | 0 % | not started |
| Reconciliation | reconciliation checks passed (R1–R11) on the last dry run | 0 / 11 | 0 % | not started |
| Final migration readiness | modules signed off by the owner | 0 / unknown | 0 % | not started |

**P14 overall: 0 % (PROVISIONAL).** The discovery framework (rules, templates, read-only WordPress script) is
written (not yet independently reviewed), which makes the next steps possible but is not counted as progress.

## Blockers

| # | Blocker | Needed from | Unblocks |
|---|---|---|---|
| B1 | Confirmation of which candidate sources exist, their owners and locations | owner | discovery completion |
| B2 | Access path for a read-only copy of the Google Sheets workbook (stage 1: tabs, headers, counts) | owner | S01 |
| B3 | Channel export formats (Intui, OnWayTransfers, FindTransfers, World Transfer, B2B partners) | owner / channel accounts | S02–S05, S07 |
| B4 | Someone with WordPress database access to run the SELECT-only script on a backup copy or with a SELECT-only user | owner / site administrator | S08 |
| B5 | Payment and accounting sources and the accountant's history requirement (OD-08) | owner / accountant | S09, S10 |
| B6 | Approved encrypted channel for exports | owner | all stage-2 samples |
| B7 | Contract gaps G1 (passport/permit metadata) and G2 (external-id uniqueness) approved | owner | mapping completion for those fields |
