# PB-DELTA-DUAL-STATUS-v1 — bounded delta for contract v3 §16 (requirements level)

Prepared by the controller 2026-10-05T01:30Z. Basis: OWNER-OPERATING-CONTRACT-v3 §16 (30c22668…), plus §14–§15. Target:
Public Transfer Booking candidate 8fb22f70 (Lane E REVIEW_GO engineering 00:00:17Z), which stays FROZEN as the baseline. This is
a requirements-level delta; Lane C turns it into a file:line delta report BEFORE writing code. Production writes 0.

## Scope — in
| # | Change | Requirement |
|---|---|---|
| D1 | Two status fields on the booking record | `customer_booking_status` and `ops_status`, stored separately; no single field carries both. |
| D2 | `customer_booking_status` values for v1 | `AUTO_CONFIRMED` · `REQUEST_ONLY` (OPS_CONFIRMATION path). Lane C lists any other existing value (e.g. cancelled) and keeps it unchanged. |
| D3 | `ops_status` values | `PENDING_PERMIT` · `PENDING_SECURITY_APPROVAL` · `CONFIRMED_FOR_OPERATION` (= READY). With no permit/security requirement, the initial value is `CONFIRMED_FOR_OPERATION`. When both requirements apply, each is tracked separately (requirement flags); `ops_status` becomes CONFIRMED_FOR_OPERATION only when all are complete. |
| D4 | 4-hour cut-off | lead = PICKUP_TIME − BOOKING_TIME, computed on absolute instants (pickup entered in local Egypt time → converted with the IANA zone Africa/Cairo, DST-aware). BOOKING_TIME = the booking submission instant, re-evaluated at submit, not at quote time. lead ≥ 4 h (exactly 4 h passes) + eligible + capacity OK + price exists → `AUTO_CONFIRMED`. lead < 4 h → `REQUEST_ONLY / OPS_CONFIRMATION`: no instant booking, no automatic rejection. |
| D5 | Requirement derivation (sets `ops_status` only) | Leaving the Red Sea operating zone → permit requirement → `PENDING_PERMIT`. H1 restricted case 2 Adults + 2 Children → security requirement → `PENDING_SECURITY_APPROVAL`. Zone membership comes from the Lane F zone data (in/out of the Red Sea operating zone) and is never hard-coded. |
| D6 | Customer surfaces | Confirmation page, emails and any customer API show only `customer_booking_status`. `ops_status` and permit/security wording never appear to the customer. |
| D7 | Ops surfaces / handoff | The T1 → T2 handoff and the Ops job carry `ops_status` + requirement flags. Ops can move PENDING_* → CONFIRMED_FOR_OPERATION. That change never creates a second booking and never changes the price or the order total. |
| D8 | Superseded behaviour | Any existing code or data that puts PENDING_PERMIT / PENDING_SECURITY_APPROVAL into a customer-facing status is removed or remapped (conformance gap → fixed in this delta). |
| D9 | Tests | Lead 4 h 00 m → AUTO; 3 h 59 m → REQUEST_ONLY; DST boundary (Africa/Cairo); in-zone → AUTO + CONFIRMED_FOR_OPERATION; leaving zone → AUTO + PENDING_PERMIT; H1 2A + 2C → AUTO + PENDING_SECURITY_APPROVAL (+ permit flag); Ops status change → same booking id, same total, no new order; customer view never shows ops_status; re-evaluation at submit (quote ≥ 4 h, submit < 4 h → REQUEST_ONLY). |

## Scope — out (must NOT change)
Signed offer · re-price before booking · PRICE_CHANGED protection · capacity checks · T1/T2 handoff contract (fields are added
only) · price authority (APPROVED cell + engine) · COD only · default OFF / SHADOW / ON modes · geo membership code · Phase 3/4
candidates · Production. No booking-flow rebuild.

## Related requirements carried into the same commercial integration (contract v3 §14–§15)
Booster seat (arrival FREE / other EUR 2 per booster); over-capacity → REQUEST_ONLY / OPS_QUOTE (no multi-vehicle); inter-zone
reverse explicit-rule-only; the Jaz hold. Pricing data (Lane F r2) is integrated only after its Lane E review.

## Workflow
1 Lane C ACKs v3 and reports the file:line delta (files touched, ADDED vs MODIFIED, data/migration needs, test list) as
`PB-DELTA-REPORT` → 2 controller checks it is bounded (only D1–D9 + listed carry-ins; scope-out untouched) → 3 Lane C implements
on a new commit on transfer/public-booking-v1 (8fb22f70 unchanged as the parent) → 4 Lane E review → 5 gate with the pricing
data and Phase 3/4 → owner GO. No Production change at any step before the owner GO.
