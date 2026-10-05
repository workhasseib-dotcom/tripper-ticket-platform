# PB-DELTA-DUAL-STATUS-v1-A1 — addendum D10 (owner T10, permit delay / refusal)

Adds to PB-DELTA-DUAL-STATUS-v1 (aa1b81a7…); the base document is not modified. Basis: OWNER-DECISION-T10-PERMIT-v1 with
contract v3 §16. Frozen 8fb22f70 is not modified. Production writes 0.

| # | Change | Requirement |
|---|---|---|
| D10a | `ops_status` values extended | add `PERMIT_AT_RISK` and `PERMIT_REFUSED` to D3. Allowed transitions: PENDING_PERMIT → PERMIT_AT_RISK → CONFIRMED_FOR_OPERATION or PERMIT_REFUSED; PENDING_PERMIT → PERMIT_REFUSED. Set by Ops (manual), never by an automatic cancel. |
| D10b | Customer status unchanged | `customer_booking_status` stays AUTO_CONFIRMED in every D10 state; the customer never sees PERMIT_AT_RISK / PERMIT_REFUSED. Any customer change (reschedule, cancellation) happens only through an explicit Ops action. |
| D10c | Ops resolution actions | Ops can record (1) a rescheduled pickup once the permit is valid, or (2) free cancellation (COD: no charge collected; no payment capture path exists). A reschedule updates the same booking: no new booking, same agreed selling price. Free cancellation = Ops action, never automatic. |
| D10d | Movement guard | The Ops job for a booking with an outstanding or refused permit requirement is marked NOT DISPATCHABLE (a flag on the Ops job / handoff). The vehicle must not move without the permit. |
| D10e | Audit trail | Every `ops_status` change, every customer contact (channel, time, outcome; no message body PII beyond what Ops already stores) and the final resolution are logged with actor + UTC timestamp, append-only. |
| D10f | Tests | PENDING_PERMIT → PERMIT_AT_RISK (customer status still AUTO_CONFIRMED); → PERMIT_REFUSED (no auto-cancel, NOT DISPATCHABLE, audit rows); reschedule → same booking id + same total; free cancel → Ops action only, no charge; no transition creates an order. |

Out of scope (unchanged): everything in the base delta's scope-out list. PB-DELTA-REPORT from Lane C must cover D1–D10.
