# POLICY CONFLICT — INFANT BOOKING STATE (v1)

Recorded by the controller at 2026-10-09T19:35Z, at the owner's instruction: "If any branch/candidate implements a different infant booking state, classify it as POLICY_CONFLICT and do not promote it silently."

## Owner statement now (2026-10-09 ~19:30Z, owner reconciliation message)

> Do NOT adopt any claim that the latest Owner policy is: "infants book normally if they fit capacity."
> The currently accepted Wave-1 Owner decision remains:
> - any booking containing at least one infant = REQUEST_ONLY;
> - unknown/missing infant count = fail closed / correction required;
> - unresolved infant booking is NOT: CONFIRMED / READY / ASSIGNED / DISPATCHABLE;
> - Ops PROCEED is NOT a bypass;
> - no manual promotion of unresolved infant bookings.
> Full INFANT-RESTRAINT-1 compliance remains open separately.

## What the control records hold (verbatim files, unchanged)

| Time (2026-10-08) | Record | Content |
|---|---|---|
| ~17:33Z | OWNER-DECISION-PD-OQ1-B-v1.md | any booking with ≥ 1 infant = REQUEST_ONLY (interim Wave-1) |
| ~17:38Z | OWNER-DECISION-PD-OQ1-B-OPS-PROCEED-v1.md | Ops PROCEED is not a bypass; infant bookings are NOT CONFIRMED / READY / ASSIGNED / DISPATCHABLE |
| ~18:50Z / ~18:53Z | OWNER-CLARIFICATION-TRANSFER-CAPACITY-COLLECTION-v1.md | Verbatim: "Replace the blanket 'any infant = REQUEST_ONLY' rule with the approved capacity and infant-travel rules." AskUserQuestion answer: **"Normal booking + dispatch"** ("AUTO_CONFIRMED when priced and within capacity … This lifts the current Ops hold"). The controller recorded it as SUPERSEDING PD-OQ1-B and PD-OQ1-B-OPS-PROCEED-NO |
| ~19:03Z | OWNER-DIRECTIVE-INFANT-CAPACITY-CLARIFICATION-v1.md | Verbatim: "A valid infant count alone must not trigger the superseded blanket infant hold." |

The owner's statement today restores PD-OQ1-B / OPS-PROCEED-NO as the accepted Wave-1 policy. The 2026-10-08 18:50Z–19:03Z records point the other way. The controller does not choose between them; the owner's latest explicit instruction governs, and this document records the conflict so that nothing is promoted silently.

## Candidates built under the 18:50Z / 19:03Z rule (classified POLICY_CONFLICT against the restated policy)

Facts are from the lane events. None is accepted; none is deployed.

| Candidate | What it does with a valid infant count ≥ 1 | Source |
|---|---|---|
| T1-CAP-INF 57c340f8 | No blanket infant hold; capacity rule (lap infant 0, infant seat 1) | t1-cap-inf-frozen-20261008T202252Z |
| S-T1 41591feb (on 57c340f8) | Explicit 0 / lap 2 / seated 1 sealed; within capacity → AUTO path (ST1-3 run 1: "ST1-b1 lap 0 positions -> AUTO") | t1-st1-e2e-results-20261009T151114Z |
| G4 69060ef5 (+ harness b3409e4a) | C3 "lap infant 2A+1I: preview AUTO_CONFIRMED == final AUTO_CONFIRMED" | g4-capinf3-e2e-results-20261008T225300Z |
| M13-CAP-INF ee2ea9de / BC-3 consumer 1653bc7f | Counts ≥ 1 are not held by the consumer (owner rule as then recorded) | ops-m13-consumer-bc3-frozen-20261009T043249Z; booking-e-review-u2p-20261009T155040Z |
| U1' 31fcbff0 | Phase D payload carrying the S-T1 TIV | u1p-frozen-20261009T150854Z |
| U2' 231eab0b / U2p 6c021d4f | Evidence provider / deferred-line handling; the infant booking state follows the T1 / M13 consumer | s-tb-frozen-*, u2-u2p-frozen-* |

Built under the earlier REQUEST_ONLY rule (superseded on 2026-10-08, preserved as history): the T1-INF-RO path (t1-inf-ro-frozen-*) and the M13 infant hold 5812b82a.

The parts that are consistent with BOTH readings are not in conflict:
- mandatory infant count;
- missing / invalid count → correction, never 0;
- preview == final;
- unknown counts never become ready / dispatchable.

## Consequence for the release objective

- Under the restated policy, a Wave-1 candidate must force REQUEST_ONLY for every booking with ≥ 1 infant, across:
  - T1 / G4 preview + final;
  - checkout;
  - the M13 Ops projection with no PROCEED bypass.
- None of the current frozen candidates is shown to do that (see table). That requires a successor or an owner reconciliation.
- **POLICY_CONFLICT is therefore a launch blocker** for READY_FOR_OWNER_PRODUCTION_GO until the owner confirms which rule governs Wave-1.

No Production write, deployment, activation, acceptance, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
