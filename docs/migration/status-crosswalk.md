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

Derived statuses are never imported as values: the import records the facts (segment outcomes, cancellations,
payments) and Travel OS computes booking and item status. A source status is therefore mapped to **facts**.

## Crosswalk (per source)

| Source | Field | Source value (exact) | Count | Canonical fact(s) | Verified by owner |
|---|---|---|---|---|---|
| — | — | none yet | — | — | — |
