# Status crosswalk

Source status values → canonical state machines (`../contracts/common/state-machines.v1.yaml`). A source value
not listed here is **rejected/quarantined, never inferred**. Source values are filled only from real data
(distinct values in the field dictionary).

## Canonical targets

| Canonical machine | Kind | Values |
|---|---|---|
| booking | derived (computed from items) | PENDING, CONFIRMED, IN_SERVICE, COMPLETED, CANCELLED, REJECTED |
| booking_item | derived | REQUESTED, ON_REQUEST, CONFIRMED, IN_SERVICE, COMPLETED, NO_SHOW, FAILED, CANCELLED, DECLINED |
| service_segment | derived | SCHEDULED, READY, IN_PROGRESS, DONE, NO_SHOW, FAILED, CANCELLED |
| payment | commanded | PENDING, AUTHORIZED, CAPTURED, SETTLED, FAILED, CANCELLED |
| refund | commanded | REQUESTED, APPROVED, PROCESSING, COMPLETED, REJECTED, FAILED, CANCELLED |
| lead | commanded | NEW, CONTACTED, QUALIFIED, CONVERTED, DISQUALIFIED |
| inquiry | commanded | OPEN, QUOTING, QUOTED, WON, LOST, EXPIRED |

Every record keeps **`SOURCE_STATUS_RAW`** (the exact source value) beside the crosswalk result; source statuses
are never forced directly into canonical enums. Unknown values go to **quarantine / review**, never a guess.

Derived statuses are never imported as values: the import records the facts (segment outcomes, cancellations,
payments) and Travel OS computes booking and item status. A source status is therefore mapped to **facts**.

Fill-in template: [`crosswalks/status-crosswalk.template.csv`](crosswalks/status-crosswalk.template.csv) (requirements:
[`crosswalks/requirement-crosswalk.template.csv`](crosswalks/requirement-crosswalk.template.csv)).

## Crosswalk (per source)

| Source | Field | Source value (exact) | Count | Canonical fact(s) | Verified by owner |
|---|---|---|---|---|---|
| — | — | none yet | — | — | — |
