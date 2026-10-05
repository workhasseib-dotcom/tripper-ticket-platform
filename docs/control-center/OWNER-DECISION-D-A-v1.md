# OWNER-DECISION-D-A-v1 — unresolved region on a live-priced booking (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "PB107 REVIEW INGEST + NEXT-GATE PLAN", control-plane decision record D-A (chat, received 2026-10-05, before 2026-10-05T23:53:09Z) |
| Status | AUTHORITATIVE · OWNER_DECIDED. A change means a new record (v2). |
| Supersedes | the controller classification of Lane C item D-A in OVERNIGHT-RECORDS-v1 §R2 ("a residual location with no verified region … → REQUEST_ONLY"). That text stays unchanged as history; this record governs. |
| Production | No Production change from this record. |

## Rule (recorded as given)
For an otherwise valid booking that is:
- **≥ 4 h** before pickup,
- **live-priced**,
- **capacity-valid**,
- with **valid contact / customer data**,

if the live location has **no resolved region**:
- **customer_status = AUTO_CONFIRMED**
- **ops_status = PENDING_PERMIT**
- the reason / audit entry explicitly records **UNRESOLVED_REGION_PERMIT_FALLBACK**.

Do **NOT** downgrade to REQUEST_ONLY solely because the region is unresolved.

## Controller notes (implementation, not owner text)
- The rule applies only when all four conditions hold. A booking that fails any of them follows its existing rule
  (e.g. < 4 h → REQUEST_ONLY; no live price → no automatic price, OD-GEO).
- PENDING_PERMIT continues into the T10 workflow (OWNER-DECISION-T10-PERMIT-v1): PERMIT_AT_RISK / PERMIT_REFUSED, customer stays
  confirmed, no automatic cancellation. That is why T10 must be live before this fallback can reach customers (PB107 blocker 2).
- Implemented in the booking-status successor (G1), not in frozen 47055a4d.
