# Owner decisions — OD-COMPOSITION + OD-PERMIT-INTERIM (v1)

Recorded: 2026-10-07T14:36Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER DECISIONS — OD-COMPOSITION +
OD-PERMIT-INTERIM" (chat, 2026-10-07). Both decisions are authoritative owner decisions and are CLOSED. Production: NO.
Dashboard event: ctl-owner-od-composition-permit-interim-20261007T1436Z.

## 1. OD-COMPOSITION — CLOSED (approved with clarification)

Independent maximums. "2A+1C" is a maximum boundary, never a required exact composition.

| Category | adults max | children max | total max |
|---|---|---|---|
| Sedan (inside and outside the Red Sea) | 2 | 1 | 3 |
| Comfort — inside the Red Sea | 3 | 1 | 4 |
| Comfort — outside the Red Sea | 2 | 1 | 3 |
| Minivan | — | — | 8 (approved total) |
| Minibus | — | — | 16 (approved total) |
| Coach | — | — | 40 (approved total) |

Owner examples (acceptance tests for A2, verbatim intent):
- 1A + 1C valid · 2A valid · 2A + 1C valid on Sedan / outside-Red-Sea Comfort
- 3A NOT valid on Sedan / outside-Red-Sea Comfort
- 1A + 2C NOT valid where the child maximum is 1 (a child does NOT take an adult place)
- Security approval never overrides these limits.

Minivan / Minibus / Coach: approved total capacity only. No adult / child composition rule exists; none may be invented.

Controller note: the 14:12Z recommendation text ("a child may take an adult place") is superseded by the owner's clarification
above — children are capped independently.

Open remainder: the owner answer does not state how **infants** count (the 14:12Z question asked it). Raised as
**OD-INFANT-COUNT** (§4). It blocks only the A2 freeze.

## 2. OD-PERMIT-INTERIM — CLOSED (approved: REQUEST_ONLY with safe-handling guard)

Until secure temporary passport handling AND the secure permit-export workflow are implemented and independently reviewed:

1. Permit-route bookings are not instant-confirmed.
2. They remain REQUEST_ONLY / manual Ops handling.
3. No unapproved workaround may collect or store passport numbers or passport images.
4. If the responsible authority requires passport number / image before issuing the permit: the booking stays pending; it does
   not become dispatchable / executable; Ops never puts the sensitive data in booking notes, CRM free text, WordPress Media,
   logs, public URLs or any other unapproved store.
5. If a permit can legitimately be completed without passport data, Ops may continue the manual permit process using the
   approved non-sensitive procedure.
6. After both capabilities pass independent review, the normal G5 permit workflow takes over.

REQUEST_ONLY is not permission to bypass the security / data-handling requirements manually.

## 3. Controller consequences (no new rule; implementation of the two decisions)

### 3.1 Runtime conflict found — new W-RUNTIME blocker PI (permit-interim gate)

> **CORRECTED 15:06Z (ORCHESTRATION-v3 §2.1):** PI uses the existing REQUEST_ONLY semantics (Inquiry record, no booking, ops_status null) —
> the "ops PENDING_PERMIT, same booking id" wording below is withdrawn (Lane C C1: it would be a new status architecture).

The reviewed runtime lineage (G1 5048bc0f) implements owner contract v3 §16 / PB-DELTA-DUAL-STATUS D5 and D-A:
a permit-route booking (leaving the Red Sea operating zone, or D-A unresolved-region fallback) is customer **AUTO_CONFIRMED** +
ops **PENDING_PERMIT**. The read-only baseline (06 Oct 22:08Z) also showed live locations 75–78 (Sharm El Sheikh, Cairo, Luxor,
Aswan hotel zones) falling to the D-A fallback. Deployed as-is at W-RUNTIME, those bookings would be instant-confirmed, which
OD-PERMIT-INTERIM now forbids.

Determination: **PI — permit-interim runtime gate** is added as a W-RUNTIME blocker.

- When the permit requirement is derived (D5 leaving zone, or D-A fallback) → customer status **REQUEST_ONLY / OPS_CONFIRMATION**
  (existing value, existing customer messaging; no new UX), ops status PENDING_PERMIT, not dispatchable (G1 guard unchanged).
- Fail-closed: the gate is ON in code; no admin toggle. Removing it is a separate reviewed successor after the secure passport
  handling and secure permit export pass independent review (owner point 6).
- Security-only cases (no permit requirement) and capacity rules are untouched.
- Contract v3 §16 permit case, D-A ("never REQUEST_ONLY for that reason alone") and T10 customer AUTO_CONFIRMED are suspended
  for NEW permit-route bookings while the gate is ON — by the owner's later explicit rule ("Permit-route bookings must not be
  instant-confirmed"). Controller reading: a D-A fallback booking is a permit-route booking (it carries PENDING_PERMIT). Recorded
  openly; the owner may object, it does not block.
- Writer: Lane C (author of the G1 lineage, D-A and T10). Sequencing: one successor on top of the **Lane E-accepted A1** candidate
  (A1 changes booking-status ownership and the T1 call sites — same area, so serial, never parallel). Reviewer: Lane E.
- Exposure now: the 06 Oct baseline shows **public Transfer Booking OFF**. Re-verified at the W-RUNTIME pre-flight. If found ON
  before PI is deployed → STOP and owner (no instant confirmation of permit routes).

### 3.2 Track C (G5 docs successor, Lane B)

The OD-PERMIT-INTERIM text fills the OWNER INPUT placeholder verbatim; the Ops runbook procedure in docs 14–16 states points 3–5
(no unapproved store; pending + not dispatchable when the authority requires passport data; non-sensitive procedure allowed).
Freeze condition: interim text in + the 3 Lane E lows applied (event booking-e-review-g5-lows-<UTC>) → freeze → Lane E
(range c9fd8930..successor). Phase D runbook carries the same text.

### 3.3 Track A2 (capacity / composition)

Rule fully specified by §1 except infants. A2 starts after A1 is accepted (serial queue on T1: A1 → PI → A2 → seat add-ons).
A2 freezes only after OD-INFANT-COUNT.

## 4. OWNER DECISION REQUIRED — OD-INFANT-COUNT

> **SUPERSEDED 15:04Z** by OWNER-CORRECTION-CAPACITY-WEIGHTED-v1 (weighted capacity model). §1 children cap → OD-CHILD-CAP.

- Context: OD-COMPOSITION fixes adult and child maxima; the booking form also carries infants. How infants count is not stated.
- Decision: do infants count toward the child maximum and the total?
- Option A: yes — an infant counts as a child (Sedan 2A+1 infant valid; 2A+1C+1 infant not valid).
- Option B: no — infants do not count toward capacity.
- Recommendation: A (conservative: a vehicle is never over-filled; consistent with seat add-ons counting infants as seated).
- Impact if deferred: A2 cannot freeze. A1, PI, B1, C and seats are unaffected.

OPEN OWNER QUESTIONS: OD-INFANT-COUNT.

## 5. Dispatches (delegated-authority envelope on each; PRODUCTION: NO)

| Fires (UTC) | Trigger | Lane | Assignment |
|---|---|---|---|
| 14:39 | trig_01QrTx5ZS9tC3XDQjEHL4UdE | Lane B | Track C: fill OD-PERMIT-INTERIM verbatim; apply Lane E lows G5-L1..L3 (event booking-e-review-g5-lows-20261007T143506Z, published 14:35Z); freeze → Lane E c9fd8930..S2 |
| 14:40 | trig_01WE35KgokMdBWCaVHqMDdDM | Lane E | Independent review of the A3 luggage boundary (event vehicle-a3-boundary-20261007T143454Z, Lane C, read-only) incl. combined A3-backend + seat add-ons successor proposal |
| 14:40 | trig_01FTLQufNLMz7myUXr6peeyp | Lane C | PI read-only preparation on 5048bc0f (paths, tests, minimal plan); code only on the Lane E-accepted A1 SHA |

Lane C A3 boundary (14:34Z, read-only, for Lane E): A3 backend = T1 + TransferIntakeValidation successor reading the A2 provider,
fail closed on over-capacity or undeclared luggage; G4 DEPENDENCY = fail-closed validator + priced smallest-larger upgrade +
T1Handoff luggage. Noted risks routed: T1-form bypass (A3), live capacity meta unverified (A2 read-only verify), "Comfort up to 6" /
COACH_17_35 labels (A2 / G4), T1 Comfort 2A+2C security path (A2, superseded by "capacity wins").

## 6. Lane results 14:37–14:40Z

- **A1 plan** (vehicle-a1-plan-20261007T143739Z, Lane V) — controller scope check vs ORCHESTRATION-v2 §5: **PASS**.
  Provider owned by travelhub-booking-status (filter travelhub_transfer_vehicle_category, sha-pinned data/vehicle-categories.json,
  same pattern as location regions); T1 call site only; TransferIntakeValidation 72335bde unchanged; contracts, Step 15 tooling,
  transfer-g3-rates, public-transfer, engine, quotation untouched. Map from repository evidence (79 sedan, 80 minivan, 81 minibus,
  82 coach); no live Comfort vehicle → Comfort REQUEST_ONLY until B2 (Lane E verifies the map evidence).
  Fallback: OWNER DIRECT in the Lane V chat — missing / invalid / unavailable category → FAIL CLOSED (REQUEST_ONLY), no _thte_class
  fallback (consistent with the approved "conservative fallback").
- **G5 docs S2 FROZEN 94d8d2e3** (laneb-g5-docs-s2-frozen-20261007T143803Z, Lane B, owner-direct in the Lane B chat): docs 13–16
  only; G5 in effect before W-RUNTIME; OD-PERMIT-INTERIM verbatim (16 §0); lows G5-L1..L3 applied. Doc 13 condition 9 independently
  confirms the PI conflict: frozen T1 1.0.7 classify() (TransferIntakeValidation.php:212-220) seals permit routes AUTO_CONFIRMED with
  T2 instant checkout; the current Production (PRE) T1 refuses them — so no live instant confirmation of permit routes today.
  Lane E review dispatched (trig_017PKiGzXEKFLzqZicBHamGx, 14:42Z, range c9fd8930..94d8d2e3, priority over A3).
  The 14:39Z Travel OS relay to Lane B arrived after this freeze — no further Lane B successor is expected.
- **PI note:** the PI change lands in TransferIntakeValidation classify() — the file A1 keeps unchanged. The owner decision
  OD-PERMIT-INTERIM is the reviewed necessity for touching it in PI (not in A1).
