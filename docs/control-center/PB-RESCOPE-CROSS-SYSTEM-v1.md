# PB-RESCOPE-CROSS-SYSTEM-v1 — minimum correct cross-system delta (controller re-scope; NO CODE)

Prepared 2026-10-05T02:25Z under OWNER-DECISIONS-S1-S4-S5-v1 (70e86dbf…). It supersedes the draft PB-SCOPE-1.0A-1.0B-v1:
**1.0A is REJECTED** (owner). Inputs: Lane C PB-DELTA-REPORT (e452f7f0…, 02:07:24Z: D1–D10, stop items S1–S7) and contract v3
§14–§16 + T10. Production writes 0. W-PHASE3-2 is not affected.

**Evidence level.** The code lives on the owner machine. Module and anchor names below come from Lane C's report and earlier
verified lane evidence. The **exact file:line list is pending** from Lane C (LANE-C-RESCOPE-v1) and will be added as
section 2b. Nothing here is implemented.

## 0. Why Lane C's "bounded plugin-only design" is not accepted as is
Lane C proposed a companion dual-status record + audit table inside the public plugin, with no T1 / T2 / contract / booking
engine / operations change. That conflicts with:
- owner S1: T1's `PERMIT_ROUTE_REQUIRES_SECURE_CHECKOUT` hard rejection must be **replaced** (TransferIntakeValidation:74,
  Step15-pinned), not routed around;
- owner S4: no per-request T2 listener bypass;
- owner item 8: no duplicate booking/status source of truth (a plugin-local companion status would be a second truth beside
  the Booking / Operations records);
- owner S5: the booster belongs to the canonical engine.

## 1. Target behaviour (owner, unchanged)
1 AUTO_CONFIRMED customer booking when lead ≥ 4 h + approved price + valid capacity + eligible route (< 4 h → REQUEST_ONLY /
OPS_CONFIRMATION) · 2 OPS_STATUS PENDING_PERMIT · 3 OPS_STATUS PENDING_SECURITY_APPROVAL (+ T10: PERMIT_AT_RISK /
PERMIT_REFUSED → CONFIRMED_FOR_OPERATION / READY) · 4 proper T1 → T2 → checkout propagation · 5 no listener bypass ·
6 Arrival booster FREE preserved · 7 non-Arrival booster EUR 2 in the canonical engine with quote / re-price / book parity ·
8 one source of truth per status.

## 2. Modules that must change (module level; exact files pending Lane C)
| # | Module | Change | Source of the finding |
|---|---|---|---|
| M1 | **Booking engine — DB schema** | `customer_booking_status` + `ops_status` + permit/security requirement flags on the Booking record (the single source of truth); migration up/down | owner item 8; Lane C D1 |
| M2 | **Contracts** (currently 1.0.7) | new version (1.0.8): carry `customer_booking_status`, `ops_status`, requirement flags, booster line; backward compatible for existing channels | Lane C S3 |
| M3 | **T1 intake validation** | replace the `PERMIT_ROUTE_REQUIRES_SECURE_CHECKOUT` hard rejection (TransferIntakeValidation:74): accept a permit route when the 4 h / price / capacity / eligibility rules pass, and derive the requirement flags | owner S1; Lane C S1 |
| M4 | **T2 listener / cart bridge** | carry the AUTO_CONFIRMED booking + requirement flags into checkout; no per-request bypass; T2 stays behind its existing ON/OFF gate | owner S4; Lane C S4 |
| M5 | **Canonical pricing engine** | non-Arrival booster EUR 2 per seat as an engine line (Arrival = free, preserved); quote = re-price = book parity; resolve booster vs `child_seats` naming | owner S5; Lane C S5 |
| M6 | **Operations projection / state** | ops job carries `ops_status` from the Booking (projection, not a copy); NOT DISPATCHABLE while a permit is outstanding or refused (existing deny-capable eligibility filters) | T10; Lane C D7 |
| M7 | **Ops actions / UI + audit/contact log** | Ops transitions (PENDING_* → CONFIRMED_FOR_OPERATION, PERMIT_AT_RISK, PERMIT_REFUSED), reschedule, free cancel; append-only audit + contact log | T10; Lane C D10 |
| M8 | **Reschedule path** | an amend caller that updates the same Booking and the order Pickup meta; no new booking, same price | T10; Lane C S6 |
| M9 | **Woo cancellation behaviour** | no automatic cancellation without Ops for these bookings (align the Woo auto-cancel / hold behaviour) | T10; owner list G3 |
| M10 | **Public Transfer plugin (8fb22f70 successor)** | submit-time 4 h lead (Africa/Cairo instants), customer view shows only `customer_booking_status`, permit requirement from the single permit source (M11), no status truth of its own | v3 §16; Lane C D4/D6 |
| M11 | **Permit source of truth** | ONE source for "leaves the Red Sea operating zone": the GEO zone data (Lane F region), propagated to the nodes, which lack region today; location meta is not a second source | Lane C S2 (agent-answerable) |

## 3. Frozen candidates that need successors
| Frozen | Successor needed? | Why |
|---|---|---|
| Public Booking **8fb22f70** | **YES** | M10; it stays the baseline parent |
| Transfer runtime on Production (baseline **b1111b55**: T1, T2 listener, booking engine, operations, pricing engine) | **YES — a new runtime candidate** | M1, M3–M9 touch Step15-pinned runtime files |
| Contracts **1.0.7** | **YES — 1.0.8** | M2 |
| Step15 Phase 3 tooling **eaa933fd** (V3.3) | **NO** — runs tonight as reviewed | the new runtime candidate is deployed later in its own gated window, with a new manifest re-baseline (PG-style) |
| Phase 4 **a6562049** | **NO** for its own scope — Lane E check required | it activates the existing T2. Lane C/E must confirm whether the T2 successor (M4) changes any file in a6562049's 13-file PAYLOAD. If yes → Phase 4 is re-based or sequenced after it (STOP item). |

## 4. Migration / contracts impact
- DB migration (M1): add columns or a related table on the Booking; default for existing rows (incl. order #457, untouched in
  value: `customer_booking_status` = its existing confirmed state, `ops_status` = CONFIRMED_FOR_OPERATION, no requirement);
  reversible; run on a clone first; Production only in a gated window with a backup + restore proof.
- Contracts 1.0.8: additive fields. Existing channel paths (OnWay email extractor, Intui, FindTransfers, Kiwitaxi) must keep
  working unchanged; contract tests for every consumer.
- Step15 manifest: the runtime candidate changes pinned files → a reviewed manifest delta / re-baseline inside its window
  (never auto-accepted).

## 5. Minimum test / review plan
1. Unit tests per module M1–M11. Contract tests 1.0.7 → 1.0.8 for every consumer. Migration up/down on a clone.
2. End-to-end on a full local stack:
   - in-zone ≥ 4 h → AUTO_CONFIRMED + READY;
   - permit route ≥ 4 h → AUTO_CONFIRMED + PENDING_PERMIT (T1 accepts; T2 → checkout → one order + one Booking);
   - H1 2A + 2C → AUTO_CONFIRMED + PENDING_SECURITY_APPROVAL;
   - < 4 h → REQUEST_ONLY;
   - Arrival booster free;
   - non-Arrival booster EUR 2 with quote = re-price = book;
   - PRICE_CHANGED and replay protection unchanged;
   - T10 transitions, NOT DISPATCHABLE and the audit trail;
   - reschedule = same booking and price;
   - no Woo auto-cancel;
   - customer never sees an ops status;
   - T2 OFF → inquiry path unchanged.
3. Regression: Step15 harness + Phase 4 rehearsal against the new runtime; the existing channel paths.
4. Lane E review per candidate (runtime, contracts, public plugin), then the pricing-data review (Lane F r2) and the booster.
5. Owner gate → Production window (backup + restore proof, manifest re-baseline, maintenance discipline as in Step15) →
   observation → Production acceptance.

## 6. Revised estimate to Production (controller, PROVISIONAL — tightened when Lane C returns exact files)
Lane C estimated ~3.5 engineering days for its plugin-only design. The cross-system scope above adds the runtime, contracts,
migration, ops UI and reschedule work, plus a separate review and a separate Production window:
- implementation ≈ 5–7 engineering days (parallel lanes ≈ 3–4 calendar days);
- tests + clone ≈ 1–2 days; Lane E reviews ≈ 1–2 days; owner gate + Production window + observation ≈ 1 day.

**Public Booking to Production ≈ 7–10 calendar days after Phase 3 PASS and Phase 4**, assuming no new owner scope and the
pricing r2 review in parallel. Not a commitment.

## 7. Remaining genuine owner questions (see register)
- **C1 Comfort at launch.** The contract defines 5 classes, but the selling base (THE_AllPrices_v2) and the live vehicles have
  only 4 (H/I/J/K → 79/80/81/82; no Comfort / H1 vehicle). Comfort cannot be priced without inventing a price.
- **C2 Passport / permit data.** The permit needs passenger identity data; the public flow collects none (Lane C S7). Where
  and when is it collected?

Agent-answerable (not owner): S2 permit source (→ GEO zone data, M11) · S3 contract / Step15 reach (→ successors, §3) · S6
reschedule (→ M8) · S7 capacities (owner-decided values, data change in a gated window) · G3 Woo auto-cancel (→ M9) · the
Phase 4 / T2 overlap check (§3).
