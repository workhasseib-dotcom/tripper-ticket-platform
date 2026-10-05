# OWNER QUESTIONS REGISTER

Living register under OWNER-OPERATING-CONTRACT-v1 §1. Each question is closed only by an owner answer, which must be one of
APPROVED · DEFER · DECIDE_FOR_ME. Nothing here is decided by the controller or a lane. Last updated 2026-10-05T00:10Z.

## OPEN OWNER QUESTIONS: 27

Entries 0 and 1–19 are written out in full. Entries 20–26 group older Travel OS and post-go-live packs: their sub-questions and
recommendations are held in the referenced packs and stay open until answered there.

### 0. Production gate (critical path)

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| 27 | GO for the Phase 3 retry with V3.3 eaa933fd (PHASE3-RETRY-GOPACK-v1) | Lane E REVIEW_GO 23:59:48Z, CLASS 1 = 0. BUILDER's exact retry write list and PG-1 handling (verify vs re-run) are not published yet. | GO conditional on BUILDER publishing control/phase3-retry-inputs-v1 with PG-1 = verify of d19a79de; slot 02:30–03:45 UTC (after the 01:40Z daily backup), alternative 04:00–05:15 UTC. | ☐ APPROVED (slot: ____ ) ☐ DEFER ☐ DECIDE_FOR_ME |

### A. Public transfer pricing — THE_AllPrices_v2 (blocks automatic public pricing)

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| 1 | Rounding of SOURCE × 1.05 | Lane F applied `ceil` to the whole EUR (e.g. 12.38 → 13). No owner decision on rounding is recorded. | Approve ceil to whole EUR: clean public prices and never below the ×1.05 floor; difference ≤ €0.99 per transfer. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 2 | Meaning of the workbook price column, given that every live price changes | All 44 live rate rows change; e.g. HRG → Hurghada sedan is €26 live and €13 in v2. A drop that large can mean the column is a net/supplier cost or a different unit, not the selling base. | Confirm the column is the selling base before any v2 price is shown publicly. Under §6, if it is supplier cost it must be stored as SUPPLIER COST with its own selling rule. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 3 | INTER_ZONE: apply +5% to the sum or to each component? | Owner rule: El Gouna → Sahl Hasheesh = HRG→El Gouna + HRG→Sahl Hasheesh. The results differ only by rounding. | Sum the source components, then apply ×1.05 and round once (no double rounding). | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 4 | Do the owner's two INTER_ZONE rules also apply in reverse (Sahl Hasheesh → El Gouna, Cairo → Sahl Hasheesh)? | Currently forward = APPROVED, reverse = REQUEST_ONLY (36 routes). | Approve reverse: same private vehicle and road, consistent with the BASE↔ZONE symmetry rule. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 5 | 36 conflicts: owner sum rule vs an explicit workbook row for the same route | For both rule pairs the workbook already has its own explicit price, which differs from the sum in every class. | The explicit workbook row wins where it exists (more specific, operationally priced); the sum rule applies only where the workbook has no row. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 6 | Mapping of the 25 workbook zones that do not match the hotel-zone map (GEO-MEMBERSHIP-v1) | 9 of 34 workbook zones map. For the other 25, hotels cannot be placed in a zone automatically, so those routes stay REQUEST_ONLY. | Lane F proposes a zone-to-zone mapping (data only) for owner approval; REQUEST_ONLY until approved. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 7 | Same-zone prices for 33 zones | Only Hurghada has a same-zone price in the workbook. | REQUEST_ONLY at launch for the 33; the owner supplies prices later. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 8 | Jaz Aquaviva appears in 2 workbook zones | The existing hold is PENDING_COMMERCIAL_APPROVAL (MAKADI_BAY). | Keep the hold; the owner names the single zone. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 9 | Lane F pricing-v2 questions Q3–Q7 | Raised in `lane-f/pricing-v2/PRICING-V2-README.md` on the owner machine; the text is not mirrored here yet. | Lane F mirrors the exact text, then each is entered here. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 10 | OD-GEO-5 (fallback for 7 live hotels under the old 264-row matrix) | The old matrix is no longer the pricing source (OWNER-TRANSFER-PRICING-v1). | Close as SUPERSEDED. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |

### B. Booking launch — payment and capacity (contract §3–§4 applied)

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| 11 | OD-4: payment for 1.0 | COD is the only live method. PayPal failed on staging (COMPLIANCE_VIOLATION) and capture was never proven. | COD only for 1.0, with the COD reconfirmation policy values supplied by the owner; PayPal later as its own gate. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 12 | Which live vehicle is which contract class? | Live vehicles 79/80/81/82 (pax 3/8/16/35; workbook classes H/I/J/K) are not labelled H1 / Hiace / Coaster / Coach in any verified source. | The owner confirms the mapping; capacity checks are then set to the contract (coach 40, not 35). | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 13 | H1 "inside city" vs "outside city / intercity": which routes are which? | §4 depends on it (6 pax vs 2A + 1C). | Inside city = SAME_ZONE, and BASE_ZONE where the zone belongs to that anchor's city; everything else (other anchors, INTER_ZONE) = intercity. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 14 | Do infants (0–4) count toward H1 capacity? | §3 says age affects capacity; §4 states H1 limits as adults/children/pax. | Count every infant as one seat (safety and child-seat need); an infant never pushes a booking over the limit silently. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 15 | CONFIRMED / PENDING SECURITY APPROVAL (H1 intercity, 2A + 2C): who obtains approval, and what happens if it is refused? | The booking is accepted; operational status is held. | Ops obtains the approval; on refusal, upgrade to Hiace at no extra charge to the customer (margin absorbs it), else cancel with full refund. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 16 | Child seats: free or fee, availability per vehicle, types | The child-seat fee meta is absent on all 4 live vehicles (seats currently free). | Free for 1.0; the customer must declare the seat need, and Ops confirms availability. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 17 | Party larger than the largest allowed vehicle: split across vehicles automatically? | No split rule exists. | REQUEST_ONLY / WhatsApp for 1.0; no automatic multi-vehicle pricing. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 18 | Ops confirmation step for public COD bookings | Today a COD booking becomes a confirmable booking + Ops job with no explicit Ops confirmation. | Auto-confirm within contract capacity; held statuses (§4) and REQUEST_ONLY routes require Ops confirmation. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| 19 | H1 safeguard (`phase4.sh` refuses a pre-existing `.maintenance`) recorded as BACKLOG "(owner)" by Lane B | The controller had accepted it as part of the Phase 4 delta; the owner source of the backlog decision is not recorded here. | Keep it in Phase 4 (small, fail-closed); if the owner prefers backlog, record it. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |

### C. Grouped older owner items (details and recommendations in the referenced packs)

| # | Item | Reference |
|---|---|---|
| 20 | Post-go-live security: Hajj owner ZIP secret review; Hajj residual dev files; revocation certificate on offline media (UNVERIFIED); off-host backup D-08 (NOT_BOUND); shared account isolation C6 | dashboard `core.owner_decision_required`; DECISIONS POST-GOLIVE-SEC |
| 21 | OD-5 R5P-1 301 + N-1/N-2 sign-off (R5P-1 PARKED) | dashboard `core` |
| 22 | Travel OS OS-0: repo A/B, domain, P0 infra | dashboard `os0` |
| 23 | Travel OS OS-1: OD-06, OD-19, OQ-OPS-1 | dashboard `os1` |
| 24 | Travel OS OS-2: KI-1..KI-7 defaults, OQ-P2-0..14, OD-13 | dashboard `os2` |
| 25 | Travel OS OS-3: addenda A1–A12, N-4, OQ-INT-2, OD-13, Intui OD-25A/C + sandbox request | dashboard `os3` |
| 26 | Travel OS OS-4: OQ-OPS-2, OD-12, OD-11, CR-P4-01..32, OQ-P4-1..9, KI-1..KI-12, G-36 | dashboard `os4` |

## Closed

| # | Question | Owner answer | When |
|---|---|---|---|
| — | 264-row Red Sea pack as the public pricing source (OQ-GEO-16) | Superseded by OWNER-TRANSFER-PRICING-v1 (THE_AllPrices_v2 candidate) | 2026-10-04T22:49Z |
| — | OD-7 age bands and base capacities | Answered by OWNER-OPERATING-CONTRACT-v1 §3–§4 (residuals = #12–#18) | 2026-10-05T00:05Z |
| — | TKT-PAY-RECOVER-1 link to Phase 3 | Not an owner question: the read-only triage found no link (P2 backlog) | 2026-10-04T23:33Z |
