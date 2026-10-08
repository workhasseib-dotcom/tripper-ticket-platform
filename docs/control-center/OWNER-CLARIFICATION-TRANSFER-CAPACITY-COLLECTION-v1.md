# OWNER CLARIFICATION — TRANSFER CAPACITY AND COLLECTION (verbatim + owner answers)

- Received in THIS controller chat: 2026-10-08T~18:50Z. Owner answers to the two controller questions: ~18:53Z.
- Authorizes NO Production change, deployment or Owner GO.

## Verbatim clarification

```
OWNER CLARIFICATION — TRANSFER CAPACITY AND COLLECTION
Apply the approved vehicle capacity for each route. A lap infant does not consume a seating position. A dedicated infant seat consumes one position.
Replace the blanket “any infant = REQUEST_ONLY” rule with the approved capacity and infant-travel rules. Do not interpret this clarification as closing unresolved restraint, insurance or safety requirements.
Keep infant count mandatory: require an explicit zero or valid count. Missing input must require correction, never default silently to zero. Invalid input stays a form error. Public preview and final booking must agree.
The driver collects payment. Prepare the smallest audited workflow for Ops to record the amount collected by the driver, identifying the driver, booking, amount and collection time. Do not introduce driver accounts or widen permissions without reviewing the proposed workflow.
Implement changes through separate successors: WRITE → TEST → FREEZE → INDEPENDENT REVIEW. Preserve frozen candidates. No Production changes, deployment or Owner GO is authorized by this clarification.
Prepared for Travel OS execution
```

## Controller questions and owner answers (AskUserQuestion, verbatim answers)

1. Q: "A booking has ≥1 infant and fits the route's approved vehicle capacity (lap infant = 0 seats, infant seat = 1 seat). What status should it get, given that restraint / insurance / safety stay unresolved?"
   A: **"Normal booking + dispatch"** — option text: "Treated like any booking. AUTO_CONFIRMED when priced and within capacity, and Ops can assign and dispatch it normally. INFANT-RESTRAINT-1 stays an open policy item, but the system does not enforce it. This lifts the current Ops hold (your earlier NO on Ops PROCEED)."
2. Q: "Which rules are the 'approved infant-travel rules' Lane C should encode alongside capacity?"
   A: **"Existing SEATS-S1 rules"** — option text: "The already-reviewed typed-seat rules (Infant Seat / Booster / Child Seat add-ons in SEATS-S1 951fad32) plus your capacity rule. Nothing new is invented."

## Effect (controller record)

- SUPERSEDES:
  - OWNER-PD-OQ1-B: infants ≥ 1 → REQUEST_ONLY.
  - OWNER-PD-OQ1-B-OPS-PROCEED-NO: the Ops infant hold.
  - The infant REQUEST_ONLY rule in the T1-INF-RO path and in the M13 5812b82a infant hold.
- STAYS OPEN: INFANT-RESTRAINT-1 (restraint, insurance and safety), as a policy item. It is not encoded.
- ANSWERS:
  - OQ-T1-MALFORMED-INFANT: invalid input stays a form error.
  - OQ-D22-COD-OPS-COLLECT: the driver collects; Ops records it through an audited workflow, to be proposed and reviewed before any permission change.
- New successors (WRITE → TEST → FREEZE → INDEPENDENT REVIEW):
  - T1-CAP-INF (Lane C): trig_01WcPLZxzDU4knVB3WbQCCF3.
  - M13-CAP-INF (Lane F): trig_019CCimxVZXN8KYKcWchyfvn.
  - G4 F5 / F2 (Lane V): trig_01DCVcKh9KgupTfs9wJqhVqN.
  - Probe rebind (Lane B): trig_01GwWnBFwTHSzgugB8aQyeJZ.
  - COD proposal (Lane F): trig_01E8AK7EZssdFFgq7PndAXKq.
  - Lane E scope: trig_01Bd4JmXw2GLpyFMgkx9A2wB.
- Holds sent before the answers (~18:51Z):
  - Lane C: trig_01BNoL8wqCA8KyLdC5rBTxvJ.
  - Lane V: trig_01NpM2J7rZn5S6PjTCsWkNAt.
  - Lane B: trig_01AFNnU8S3eEnb7AYaUfhGvR.
- Controller interpretation, flagged:
  - The W-RUNTIME POST-CHECK CONTROL probe expectation "infants ≥ 1 → REQUEST_ONLY" is superseded by this clarification.
  - The probe's read-only and no-mutation requirements are unchanged.
  - W-RUNTIME packet v1.2 (OPS RULE INF-1) will need a revision before any W-RUNTIME GO.
