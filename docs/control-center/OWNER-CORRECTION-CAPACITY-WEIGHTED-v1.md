# Owner correction — weighted capacity model (supersedes OD-INFANT-COUNT interpretation) (v1)

Recorded: 2026-10-07T15:04Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER CORRECTION — OD-INFANT-COUNT /
CAPACITY MODEL" (chat, 2026-10-07). Authoritative. Production: NO.
Dashboard event: ctl-owner-capacity-weighted-20261007T1504Z.

## 1. Owner rule (verbatim substance)

    capacity_used = adults × 1.00 + children × 0.50 + infants × 0.25

| Category | Maximum weighted capacity |
|---|---|
| Sedan | 2.50 units |
| Comfort — outside the Red Sea | 2.50 units |
| Comfort — inside the Red Sea | 3.50 units |

Owner examples (A2 acceptance tests): 2A + 1C = 2.50 valid (Sedan / outside Comfort) · 2A + 2I = 2.50 valid · 1A + 2I = 1.50 valid ·
2A + 1C + 1I = 2.75 invalid (Sedan / outside Comfort) · 1 Adult + 2 Infants valid where the vehicle capacity permits.

- No separate "children + infants ≤ 1" rule. My OD-INFANT-COUNT Option A ("an infant counts as a child") is withdrawn — superseded.
- SAFETY GUARD: weighted capacity never allows the actual passenger headcount (adults + children + infants) to exceed the vehicle's
  physical / legal seating limit.
- Kept separate from luggage capacity (A3), permit / security rules (PI, G5) and paid seat add-ons (Infant / Child / Booster EUR 2).
  Capacity still wins over security approval.

## 2. Controller application (no invented values)

| Item | Applied as | Basis |
|---|---|---|
| Sedan / Comfort | weighted ≤ 2.50 / 2.50 / 3.50 AND headcount ≤ physical seat limit | owner correction |
| Adults cap | implied by the weights (3A = 3.00 > 2.50; 4A = 4.00 > 3.50) — no separate adult rule needed | arithmetic |
| Minivan / Minibus / Coach | unchanged owner rule: total passengers (headcount) ≤ 8 / 16 / 40. Weighted occupancy can never exceed headcount (all weights ≤ 1), so the weighted check is satisfied automatically; no weighted maximum invented for them | owner matrix + OD-COMPOSITION |
| Children cap "≤ 1" (OD-COMPOSITION) | **unclear after the correction** → OD-CHILD-CAP (§3) | — |
| Physical / legal seating limit per category | **no approved value on record** → OD-SEAT-LIMIT (§3); until set, A2 fails closed (REQUEST_ONLY) whenever the limit is missing | owner guard; fail-closed rule (A1 owner direct) |
| Arithmetic | integer quarter-units (adults × 4 + children × 2 + infants × 1 vs 10 / 10 / 14) — no floating point | implementation note for A2 |

A2 (Lane V, after A1 accepted and PI): capacity provider applies §2; T1 Comfort 2A+2C security path stays superseded (capacity wins);
reads capacities from the A2 provider, never raw meta. Freeze waits OD-CHILD-CAP and OD-SEAT-LIMIT.

## 3. OWNER DECISION REQUIRED

### OD-CHILD-CAP
- Context: OD-COMPOSITION (14:36Z) said children ≤ 1 on Sedan / Comfort ("1A + 2C NOT valid"). The weighted model alone allows
  1A + 2C (2.00) and 1A + 3C (2.50) on a Sedan.
- Decision: does the "children ≤ 1" cap still apply on top of the weighted model?
- Option A: no — weighted model + seat guard is the whole capacity rule (1A + 2C valid on Sedan).
- Option B: yes — keep children ≤ 1 as well (1A + 2C stays invalid).
- Recommendation: A — it is the model you just set as authoritative; the seat guard prevents over-filling.
- Impact if deferred: A2 cannot freeze.

### OD-SEAT-LIMIT
- Context: the safety guard needs a passenger-seat limit per category (Sedan, Comfort, Minivan, Minibus, Coach); none is on record.
  Your examples already require Sedan ≥ 4 seats (2A + 2I valid). Lane C reports live vehicle capacity values are unverified.
- Decision: where does the seat limit come from?
- Option A: you state the per-category seat limits.
- Option B: A2 reads the fleet records read-only, publishes the per-category values, and you confirm them before freeze.
- Recommendation: B — evidence first, your confirmation second; missing value → REQUEST_ONLY.
- Impact if deferred: A2 cannot freeze; affected bookings would be REQUEST_ONLY.

OPEN OWNER QUESTIONS: OD-CHILD-CAP, OD-SEAT-LIMIT.
