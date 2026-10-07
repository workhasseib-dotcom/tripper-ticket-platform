# Owner correction — Sedan seating model, infant restraint dependency, Comfort seats, A2 model, sync health, dashboard control (v1)

Recorded: 2026-10-07T15:51Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER CORRECTION + DASHBOARD CONTROL UPDATE —
SEDAN SEATING MODEL / LANE U / CURRENT CONTROL STATE" (chat, 2026-10-07). Authoritative. Production: NO (no authorization implied).
Dashboard event: ctl-owner-sedan-seating-dashboard-20261007T1551Z.

## 1. OD-SEAT-SEDAN — CLOSED

Sedan: 4 physical seats including the driver → **3 passenger seat positions**.

Two separate guards; BOTH must pass:

| Guard | Rule |
|---|---|
| A. Commercial weighted capacity | adults × 1.00 + children × 0.50 + infants × 0.25 ≤ category threshold (Sedan 2.50) |
| B. Physical passenger-seat occupancy | adult = 1 position; child = 1 position; **lap infant = 0** (no separate position); infant with a dedicated Infant Seat = 1 position; total ≤ the vehicle's passenger positions (Sedan 3) |

Owner acceptance tests (Sedan):
| Party | Weighted | Positions | Result |
|---|---|---|---|
| 2A + 2I, both lap infants | 2.50 | 2 | VALID (intentional owner policy — do not reject on headcount 4) |
| 2A + 2I, two dedicated Infant Seats | 2.50 | 4 > 3 | larger vehicle / REQUEST_ONLY |
| 3A | 3.00 > 2.50 | 3 | INVALID |
| 1A + 2C | 2.00 | 3 | VALID |
| 1A + 3C | 2.50 | 4 > 3 | INVALID (physical seating exceeded) |

Supersedes the controller's 15:04Z wording "headcount (adults + children + infants) ≤ seat limit": the physical guard counts seat
positions, not human headcount.

## 2. Infant restraint / safety dependency (new Public Booking ON gate item)

Lap-infant handling is the owner-approved OPERATIONAL model. It is **not** independently legally / safety verified, and no record may
claim it is. New gate item **COMPLIANCE-INFANT-RESTRAINT**: before PUBLIC BOOKING ON, verify the applicable infant-restraint /
seat-belt requirements for the actual operating model. If independent evidence requires a dedicated restraint for a relevant infant
case, booking rules change through review — never by silently overriding the safety requirement. Does not block A2 architecture now.

## 3. OD-SEAT-COMFORT — CLOSED

No "up to 6" as a physical seat limit. Comfort passenger positions come from the actual verified vehicle used in B2; the category may
contain different SUV / MPV types — no universal invented count. Until a Comfort vehicle has a verified passenger-seat count, affected
automatic booking fails closed to REQUEST_ONLY. Does not block A1 / PI / REGION-S1.

## 4. A2 model (scope for the A2 dispatch)

A2 implements, as separate concerns: weighted commercial capacity; physical passenger-seat occupancy; lap infants (0 positions);
dedicated Infant Seats (1 position each). NOT mixed with luggage, pricing, permit / security, or seat-add-on pricing (typed seat add-ons
remain a later separate review unit; until that unit exists the dedicated-infant-seat count is an input A2 accepts and defaults to the
owner's lap-infant model only where no Infant Seat is requested). Inputs A2 adds: infants count in T1 (none today); dedicated Infant Seat
count (from the seat add-on unit when it lands). Seat positions from the A2 provider (reviewed data), not raw meta.

Passenger positions per category (evidence + owner): Sedan 3 (owner + records); Minivan 8; Minibus 16; Coach 35 live / 40 after G-CFG-2
(min rule); Comfort unverified → REQUEST_ONLY.

Controller interim (not an owner rule): for Minivan / Minibus / Coach the owner set approved totals 8 / 16 / 40 but no weighted
threshold and no lap-infant rule. Until decided, A2 applies the physical-seat guard (positions ≤ seat limit) AND keeps total persons
(including lap infants) ≤ the approved total; a party within seats but over the total → REQUEST_ONLY (fail closed, never rejected).
→ OD-LARGE-VEHICLE-INFANTS (§8).

## 5. Control Center sync

Zero local-only commits → control_sync = **HEALTHY**. The 15:07–15:31Z degraded period belongs only in History / Evidence.

## 6. Dashboard — Production false alarm (Lane U)

T2 ON is an approved CURRENT state, not an unexpected mutation. The large red PRODUCTION MUTATED alert appears only for a CURRENT
unexpected, unsafe or unauthorized mutation. Approved current state → compact status indicators; historical mutations → History /
Evidence.

## 7. Dashboard — roadmap metric

The P0–P15 weighted-week progress is labeled **ROADMAP COMPLETION ESTIMATE** and must not be presented as total system completion,
Transfer completion, Production readiness or Public Booking readiness. Keep the metric; make its meaning explicit.

## 8. Lane U authority and mobile target

Claude Code is approved as the Lane U builder (no wait for Qwen3-Max). The current independent reviewer stays. After Phase 1 passes
independent review, Lane U continues to Phase 2; the writer never self-approves; Lane E or another genuinely independent reviewer
reviews the implementation before acceptance.

First mobile viewport answers: Production safe? · Control Center sync healthy? · Public Booking ON / OFF? · Active now? · Owner decision
needed? · Next gate toward LIVE? Order: header / freshness → compact status (Production · Public Booking · Control Sync · Data
Freshness) → owner action (Needs Your Decision / No Owner Action Required) → Active now (4–6) → Path to live A1 → PI → REGION-S1 → A2
→ A3 → Seats → W-RUNTIME → W-RATES → G4 SHADOW → PUBLIC ON → collapsible: Warnings · Stale workstreams · All workstreams · Evidence ·
History · Roadmap · Technical details.

## 9. Future timestamp quality

Lane V event vehicle-a2-seat-evidence-20261007T154400Z was stamped 15:44:00Z when real UTC was ~15:40Z (≈ 4 min ahead). Recorded as a
clock / timestamp data-quality issue; the event is kept unaltered. A future-dated event must not become the authoritative "latest
update" because its timestamp is ahead; the dashboard identifies clock skew explicitly (Phase 2 requirement). Lanes stamp from `date -u`.

## 10. OWNER DECISION REQUIRED — OD-LARGE-VEHICLE-INFANTS (non-blocking)

- Context: for Minivan / Minibus / Coach you approved totals 8 / 16 / 40, set before the lap-infant model. It is not stated whether lap
  infants count toward those totals.
- Decision: do lap infants count toward the Minivan / Minibus / Coach approved totals?
- Option A: no — only seat positions count (8 / 16 / 35→40); lap infants travel without a position, as on the Sedan.
- Option B: yes — total persons including lap infants ≤ 8 / 16 / 40, plus the seat-position guard.
- Recommendation: A — the same physical model you set for the Sedan; the weighted model then needs no separate large-vehicle threshold.
- Impact if deferred: A2 builds with the interim in §4 (B-like, fail closed to REQUEST_ONLY); only parties with lap infants above the
  total are affected.

## 11. Execution

A1 review → PI → REGION-S1 → A2 → A3 → typed seat add-ons; G3, G5 and Dashboard UX in parallel. Return to the owner only for a new
product / business decision, unresolved legal / safety policy, materially conflicting evidence, or Production / window authorization.

OPEN OWNER QUESTIONS: OD-LARGE-VEHICLE-INFANTS.
