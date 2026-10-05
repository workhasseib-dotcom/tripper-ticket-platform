# OWNER-DECISIONS-S1-S4-S5-v1 — Public Booking stop items (immutable)

Authority: OWNER DIRECT (chat, received 2026-10-05T02:20Z). Applies to Lane C PB-DELTA-REPORT (e452f7f0…) stop items. Required
reading with OWNER-OPERATING-CONTRACT-v3 (30c22668…) and OWNER-DECISION-T10-PERMIT-v1 (d9687a26…). Production writes 0.

- **S1 — REJECTED.** Permit-required transfers MUST NOT be downgraded to REQUEST_ONLY only because they require a permit. For
  an otherwise valid transfer (approved price · valid capacity · eligible route · lead ≥ 4 h): CUSTOMER_BOOKING_STATUS =
  AUTO_CONFIRMED; if a permit is required, OPS_STATUS = PENDING_PERMIT. The current T1 hard rejection
  `PERMIT_ROUTE_REQUIRES_SECURE_CHECKOUT` must be replaced through a properly reviewed / gated implementation. No workaround
  by routing permit bookings to REQUEST_ONLY.
- **S4 — REJECTED.** Do NOT disable or bypass the frozen T2 listener per request. No runtime listener-switch workaround.
  Design the proper T1 / T2 / Public Booking path that carries the AUTO_CONFIRMED booking into checkout while preserving the
  internal permit/security state. If that needs a new T1/T2 candidate: scope it explicitly, isolate it, test it, review it
  and gate it normally.
- **S5 — OWNER CORRECTION.** The booster seat is already available and correct for ARRIVAL transfers: preserve it, ARRIVAL
  BOOSTER = FREE (NOT a launch gap). Non-Arrival: BOOSTER = EUR 2 PER SEAT, implemented in the **canonical pricing engine**
  with quote / re-price / book parity. Never as a public-plugin-only surcharge. Never route Arrival booster bookings to
  REQUEST_ONLY.
- **Controller action ordered:** reject the earlier proposed 1.0A scope (which excluded permit/security routes from instant
  booking); re-scope the minimum correct cross-system delta for (1) AUTO_CONFIRMED ≥ 4 h, (2) PENDING_PERMIT, (3)
  PENDING_SECURITY_APPROVAL, (4) proper T1/T2 propagation, (5) no per-request listener bypass, (6) Arrival booster preserved,
  (7) non-Arrival booster EUR 2 in canonical pricing, (8) no duplicate booking/status source of truth. No code yet.
