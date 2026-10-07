# ORCHESTRATION-v2 — delegated authority · Track A split (A1 / A2 / A3) · frontend toolchain · re-dispatch

Recorded: 2026-10-07T14:25Z (UTC) · Travel OS · Authority: owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION".
Supersedes ORCHESTRATION-v1 §2 Track A (widened brief withdrawn). No Production.

## 1. Lane responses to the 14:16Z dispatch (reconciled, session records 14:18–14:21Z)
| Lane | Response | Resolution |
|---|---|---|
| Lane V (session_015t8Q4g…) — Track A | STOPPED: brief differed from DEP-CLASS-1 analysis in 3 points (widened Option C) | Correct stop. Brief withdrawn; replaced by **A1** (Option C exactly) |
| Lane F — Track B1 | STOPPED: wanted direct owner confirmation of trigger prices | Resolved by delegated authority; re-dispatched |
| Lane B — Track C | STOPPED: wanted owner confirmation + Lane E's full low findings + OD-PERMIT-INTERIM | Re-dispatched; Lane E asked to publish the 3 lows; freeze still waits OD-PERMIT-INTERIM |
| Lane C — notice | STOPPED: wanted confirmation of the relayed seat answers | Seat decisions LOCKED (owner addendum); Lane C given A3 read-only boundary analysis |

## 2. Delegated-authority protocol (owner rule)
TRAVEL_OS_DELEGATED_OWNER_AUTHORITY applies when Travel OS gives an exact control-plane assignment citing locked, actually-approved owner
decisions, inventing / expanding no business rule, inside an approved architecture, implying no Production authorization. Lanes then proceed
WRITE → FREEZE → INDEPENDENT REVIEW without a duplicate owner message. Delegable: implementation, reviewed successors, tests, deterministic
migrations, doc corrections, review assignments, gate preparation. Never delegable: new price, product rule, retention / legal rule, capacity,
unevidenced mapping, materially different architecture, Production GO, risk acceptance → STOP scope + OWNER DECISION REQUIRED.
Every assignment carries: AUTHORITY · OWNER_DECISION_REFS · ARCHITECTURE_REF · BASE SHA · ALLOWED SCOPE · PROTECTED SCOPE · PRODUCTION.

## 3. Track A split
| Track | Scope | Writer | Reviewer | Base | State |
|---|---|---|---|---|---|
| **A1 Vehicle category foundation** | Option C exactly (Lane V's analysis): sha-pinned provider / map, five-category owner vocabulary, booking-status ownership per Option C, T1 resolves via provider, conservative fallback; classifier body unchanged unless reviewed necessity; no seat / luggage UX / pricing / G3 / capacity UX | Lane V | Lane E | 5048bc0f → transfer/vehicle-domain-a1 | **DISPATCHED** (plan event first) |
| **A2 Capacity / composition** | Owner matrix incl. Comfort inside 3A+1C / outside 2A+1C; no security approval overrides capacity (2A+2C Comfort security path superseded); over capacity → larger vehicle / REQUEST_ONLY per reviewed architecture; permit / security separate | Lane V (serial after A1 — same T1 area) | Lane E | A1 head | WAITING A1 stable; freeze also needs OD-COMPOSITION |
| **A3 Luggage / upgrade** | Luggage capacities 3 / 4 / 8 / 16 / 40, hard constraint; boundary first: backend enforcement vs customer-facing priced upgrade (G4) | analysis: **Lane C (read-only)**; implementation later | Lane E (reviews the analysis) | 5048bc0f + 22f4e846 | **DISPATCHED** (read-only analysis) |
Security supersession recorded: vehicle capacity wins; PENDING_SECURITY_APPROVAL never makes 2A+2C valid on Sedan / Comfort outside the Red Sea.
Customer-facing priced upgrade recommendation that needs G4 → recorded as a **G4 dependency** (not forced into Track A).

## 4. Assignments now active
| Assignment | Writer / doer | Base | Allowed | Owner-decision refs |
|---|---|---|---|---|
| A1 | Lane V session_015t8Q4gWqULwzqf9ix5DwgD | 5048bc0f | Option C files only | directive 1412Z (Option C) · addendum 1425Z |
| B1 | Lane F session_015Cp81Q7SECucuNV8k4C5ev | 15c7ea19 | transfer-g3-rates/** | directive 1412Z (Marsa, Cairo, R3, legacy, restore) · addendum 1425Z · OWNER-LIVE-DELIVERY-LOCK |
| C (prepare) | Lane B session_01RQx7br4AdD3gfMbArAs7gK | 6af845e1 | docs 13–16 | directive 1412Z (effective before W-RUNTIME) · Lane E G5 review · addendum 1425Z |
| E-lows | Lane E session_01MtA7seYfc7VgHB2Mbr3Qsx | — | publish own findings | addendum 1425Z |
| A3 analysis | Lane C session_019Ezx5BGn7rUzTuvs9ykw2q | 5048bc0f / 22f4e846 | read-only | directive 1412Z (luggage) · addendum 1425Z |

## 5. Overlap check
A1 (booking-status provider + T1 call sites) ⟂ B1 (transfer-g3-rates/**) ⟂ C (docs/release/step15/13–16) ⟂ A3 analysis (read-only) ⟂ Lane E
(publishes findings). A2 and A3-implementation touch the same T1 area as A1 → strictly serial after A1. Seat add-ons → after A1 review.
G2 payload pins (T1 + booking-status rows change in A1) → Phase D only (Lane B, tools). A1's plan event is checked against this before it writes.

## 6. Frontend / UI / design toolchain (owner-approved; not on the current backend critical path)
shadcn/ui = component foundation (adapted to Travel Hub design system; accessibility kept; no competing framework without review) ·
Uiverse = interaction / micro-interaction reference (adapt, never paste blindly) · GetLayers = premium visual-direction reference (no cloning) ·
Three.js = optional immersive layer later only (not booking / Ops / CRM; performance / mobile / accessibility / maintainability review required) ·
Qwen3-Max = preferred implementation writer where the lane supports it (never self-approves) · Claude / Lane E = independent reviewer ·
Travel OS = controller. When frontend work starts: check current official / reference material, licence, dependency footprint, accessibility,
responsiveness, performance, maintainability, stack compatibility. Applies to the G4 successor / UX work; does not interrupt W-RUNTIME.

## 7. Owner decisions still open
OD-COMPOSITION (blocks A2 freeze only) · OD-PERMIT-INTERIM (blocks Track C freeze only).

## Appendix — dispatched texts

### A1
```
TRAVEL OS ASSIGNMENT — TRACK A1: VEHICLE CATEGORY FOUNDATION (DEP-CLASS-1, Option C). Supersedes and REPLACES the 14:16Z Track A brief (it widened Option C — you were right to stop).
AUTHORITY: TRAVEL_OS_DELEGATED_OWNER_AUTHORITY — owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION" (2026-10-07), recorded as dashboard event ctl-owner-addendum-delegated-authority-20261007T1425Z. Under that owner rule you do NOT need a second direct owner message in your chat for decisions already locked; do not ask the owner to repeat them. If the work would need a NEW price, product rule, retention / legal rule, capacity, unevidenced mapping, a materially different architecture, a Production GO or risk acceptance → STOP that scope and report (Travel OS raises OWNER DECISION REQUIRED).
PRODUCTION: NO.
OWNER_DECISION_REFS: ctl-owner-orchestration-directive-20261007T1412Z (Option C APPROVED; five-category vocabulary; no relabel; no Production meta rewrite) · ctl-owner-addendum-delegated-authority-20261007T1425Z (Track A split; Option C, not C-prime).
ARCHITECTURE_REF: OPTION C exactly as specified in YOUR DEP-CLASS-1 read-only analysis report (sha-pinned vehicle-category provider/map; booking-status ownership as described there; T1 resolves the category through that provider). Do not substitute a standalone module or any other architecture.
BASE SHA: 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 · repo D:/travelhub-platform/.git · new worktree D:/travelhub-platform-worktrees/transfer-vehicle-domain · branch transfer/vehicle-domain-a1.
ALLOWED SCOPE: only the files Option C requires — the booking-status-owned provider/map (owner vocabulary sedan · comfort · minivan · minibus · coach), the T1 category-resolution call site(s), conservative fallback (unknown / unmapped → fail closed / REQUEST_ONLY), their tests and docs. TransferIntakeValidation classifier body stays UNCHANGED unless an independently reviewable necessity is proven — then STOP and report before changing it.
PROTECTED SCOPE: capacity / composition rules (Track A2) · luggage and upgrade UX (Track A3) · seat add-ons · pricing / G3 rates (transfer-g3-rates/**) · travelhub-public-transfer/** (G4) · travel-hub-transfer-engine/** · travelhub-contracts/** (report impact only) · tools/release/step15/** (Phase D, Lane B) · travelhub-quotation · Production vehicle metadata · Production.
Rules: `_thte_class = comfort` is never the operational or security category; never relabel economy / business / vip.
FIRST: post one event "vehicle-a1-plan-<UTC>" with the exact file list (Travel OS checks overlaps). Then build. Tests: unit + T1 regression + G1 suites + e2e, PII scan, gitleaks. Report-only impact: G2 W-RUNTIME payload rows that change + new hashes; contracts impact.
OUTPUT: freeze → event "vehicle-a1-frozen-<UTC>" (sha, tree, diff stat vs 5048bc0f, protected-set proof, tests, impact) → STOP for Lane E. A2 (capacity / composition) and A3 (luggage) come later as separate successors.
```

### B1
```
TRAVEL OS ASSIGNMENT — TRACK B1: G3 SUCCESSOR S1 (re-issued with delegated authority — proceed now).
AUTHORITY: TRAVEL_OS_DELEGATED_OWNER_AUTHORITY — owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION" (2026-10-07), recorded as dashboard event ctl-owner-addendum-delegated-authority-20261007T1425Z. Under that owner rule you do NOT need a second direct owner message in your chat for decisions already locked; do not ask the owner to repeat them. If the work would need a NEW price, product rule, retention / legal rule, capacity, unevidenced mapping, a materially different architecture, a Production GO or risk acceptance → STOP that scope and report (Travel OS raises OWNER DECISION REQUIRED).
PRODUCTION: NO.
OWNER_DECISION_REFS: ctl-owner-orchestration-directive-20261007T1412Z (Marsa N / S final prices; Cairo 8 zones bidirectional; R3 approved; legacy deactivated in W-RATES; restore safety) · ctl-owner-addendum-delegated-authority-20261007T1425Z (owner: Travel OS may direct the reviewed G3 successor; do not reopen frozen G3) · OWNER-LIVE-DELIVERY-LOCK.
ARCHITECTURE_REF: existing G3 importer / W-RATES design reviewed by Lane E (pricing-e-review-g3-20261007T135426Z).
BASE SHA: 15c7ea1927899115215c5d5f0cfd126b2dcf935e (frozen, immutable) → new branch transfer/g3-rates-r3-s1.
ALLOWED SCOPE: transfer-g3-rates/** only.
PROTECTED SCOPE: everything else; no capacity / luggage / vehicle-category definitions (Tracks A1–A3 / B2).
WORK — exactly as in the 14:16Z Track B1 message you already hold (the price table there is the owner's, verbatim): Marsa North / South distinct with the owner's 12 price rows; CAI prices for all 8 Cairo zones in BOTH directions; any unlisted pair (e.g. Marsa North <-> South) and unresolved mappings stay REQUEST_ONLY — never invent a mapping; Comfort = owner's Comfort column; North / South split via a reviewed W-RATES step, no invented post IDs; 16 legacy rows deactivated in a controlled, reversible W-RATES step (nothing removed now); restore structurally refuses to delete any transfer reference used by a booking, order, Ops job or other active dependency (fail closed, no unsafe default); Lane E's 4 low findings.
OUTPUT: freeze → event "pricing-g3-s1-frozen-<UTC>" (sha, tree, diff 15c7ea19..HEAD, disposition counts, protected proof, G2 23/23, tests) → STOP for Lane E (range 15c7ea19..successor).
```

### C
```
TRAVEL OS ASSIGNMENT — TRACK C: G5 DOCS SUCCESSOR (re-issued with delegated authority — proceed with preparation now).
AUTHORITY: TRAVEL_OS_DELEGATED_OWNER_AUTHORITY — owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION" (2026-10-07), recorded as dashboard event ctl-owner-addendum-delegated-authority-20261007T1425Z. Under that owner rule you do NOT need a second direct owner message in your chat for decisions already locked; do not ask the owner to repeat them. If the work would need a NEW price, product rule, retention / legal rule, capacity, unevidenced mapping, a materially different architecture, a Production GO or risk acceptance → STOP that scope and report (Travel OS raises OWNER DECISION REQUIRED).
PRODUCTION: NO.
OWNER_DECISION_REFS: ctl-owner-orchestration-directive-20261007T1412Z ("G5 adoption must be effective before W-RUNTIME") · Lane E review booking-e-review-g5-20261007T135426Z · ctl-owner-addendum-delegated-authority-20261007T1425Z.
ARCHITECTURE_REF: G5 docs 13–16 as frozen in 6af845e1 (owner-approved permit / passport flow).
BASE SHA: 6af845e1921e220b315b4e51dc0ce228edaaf51e (immutable) → one docs-only successor commit on step15/pb107-g2.
ALLOWED SCOPE: docs/release/step15/13–16 only. PROTECTED: runtime, tools, tests, payload.
WORK: (1) adoption and effect of 14–16 BEFORE W-RUNTIME execution; (2) ONE explicit OWNER INPUT placeholder for the interim handling of permit-route T2 bookings until the secure passport / permit-export capabilities exist (owner decision OD-PERMIT-INTERIM pending — do not choose); (3) the 3 low findings — Lane E is being asked to post them in full as event "booking-e-review-g5-lows-<UTC>"; apply them when that event appears; the "rebooking purpose" low stays an owner adoption-time confirmation.
Do NOT freeze until Travel OS relays the OD-PERMIT-INTERIM answer; then fill it verbatim, freeze, event "laneb-g5-docs-s2-frozen-<UTC>", STOP for Lane E (range c9fd8930..successor).
```

### E
```
TRAVEL OS ASSIGNMENT — LANE E: publish your G5 low findings (reviewer output only; no review re-run).
AUTHORITY: TRAVEL_OS_DELEGATED_OWNER_AUTHORITY — owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION" (2026-10-07), recorded as dashboard event ctl-owner-addendum-delegated-authority-20261007T1425Z. Under that owner rule you do NOT need a second direct owner message in your chat for decisions already locked; do not ask the owner to repeat them. If the work would need a NEW price, product rule, retention / legal rule, capacity, unevidenced mapping, a materially different architecture, a Production GO or risk acceptance → STOP that scope and report (Travel OS raises OWNER DECISION REQUIRED).
PRODUCTION: NO.
OWNER_DECISION_REFS: ctl-owner-addendum-delegated-authority-20261007T1425Z · your own review booking-e-review-g5-20261007T135426Z.
Lane B (writer of the G5 docs successor) cannot see your full report. Post one event "booking-e-review-g5-lows-<UTC>" (workstream booking, production_mutation false) listing each of the 3 LOW findings verbatim (id, location in docs 13–16, finding, expected correction) plus the report path + sha256. No other action. You remain the independent reviewer for upcoming freezes: vehicle-a1 (range 5048bc0f..A1), pricing-g3-s1 (15c7ea19..S1), laneb-g5-docs-s2 (c9fd8930..S2) — Travel OS will assign each when it freezes.
```

### LC
```
TRAVEL OS ASSIGNMENT — LANE C: (1) seat decisions LOCKED — no further confirmation; (2) TRACK A3 READ-ONLY boundary analysis.
AUTHORITY: TRAVEL_OS_DELEGATED_OWNER_AUTHORITY — owner addendum "FRONTEND / UI / DESIGN TOOLCHAIN + DELEGATED AGENT AUTHORITY + CURRENT TRACK CORRECTION" (2026-10-07), recorded as dashboard event ctl-owner-addendum-delegated-authority-20261007T1425Z. Under that owner rule you do NOT need a second direct owner message in your chat for decisions already locked; do not ask the owner to repeat them. If the work would need a NEW price, product rule, retention / legal rule, capacity, unevidenced mapping, a materially different architecture, a Production GO or risk acceptance → STOP that scope and report (Travel OS raises OWNER DECISION REQUIRED).
PRODUCTION: NO.
OWNER_DECISION_REFS: ctl-owner-orchestration-directive-20261007T1412Z (seat add-ons; luggage hard rule; vehicle matrix) · ctl-owner-addendum-delegated-authority-20261007T1425Z (seat decisions LOCKED; Track A3 boundary first; customer-facing upgrade UX may belong in G4).
(1) Seat add-ons — LOCKED owner decisions, do not ask again: Infant Seat / Child Seat / Booster, EUR 2 per seat per leg, all directions, same global unit price, combined quantity ≤ children + infants, absolute max 8, Slice 1 + Slice 2, never via _thte_child_seat_fee. Implementation stays WAITING_FOR_VEHICLE_DOMAIN_FOUNDATION_REVIEW — do NOT start it.
(2) TRACK A3 — READ-ONLY analysis (no code, no commit). Base: 5048bc0f (runtime) and 22f4e846 (G4). Owner luggage capacities: Sedan 3, Comfort 4, Minivan 8, Minibus 16, Coach 40; luggage is a HARD constraint; never auto-confirm an impossible vehicle; intended customer behaviour = recommend / select the smallest larger valid vehicle. Determine the correct architecture boundary: is luggage captured today (where, which fields)? which layer enforces (T1 / engine / G4)? what belongs to backend enforcement (A3 backend successor) vs customer-facing priced upgrade recommendation (G4 successor)? dependencies on A1 (category provider) and A2 (capacity); files each part would touch; risks. Do not cross G4 protected scope in any recommendation without marking it as a G4 dependency.
OUTPUT: one event "vehicle-a3-boundary-<UTC>" with the findings + report path / sha256 → STOP (Travel OS assigns Lane E review of the analysis).
PRODUCTION: NO. Writes: NONE.
```
