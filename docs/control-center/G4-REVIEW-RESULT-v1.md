# G4-REVIEW-RESULT-v1 — PB107_G4_REVIEW_RESULT = REVIEW_GO_CONDITIONAL (22f4e846) · live booster flag

Recorded: 2026-10-07T01:43Z (UTC) · Controller (scheduled check-in) · No Production write.

## Result (event booking-e-review-g4-20261007T012238Z, Lane E, AGENT_DIRECT, read-only)
| | |
|---|---|
| Record | **PB107_G4_REVIEW_RESULT = REVIEW_GO_CONDITIONAL** |
| Candidate | 22f4e846ecc044fc1c511f9ab0809df84f16464d (tree 9a0e6435…; delta from 5048bc0f; 59 files, travelhub-public-transfer/) |
| Findings | 0 blockers · 0 medium · 5 low |
| Owner checks | 1–14 PASS (< 4 h REQUEST_ONLY; not-confirmed states; price only when approved cell = live engine = R3 launch rate, load failure = no quote; 5 classes; no checkpoint; no upload / passport / vault / per-passenger storage; permit note + WhatsApp / e-mail from site config only; no EUR 2 / _thte_child_seat_fee; G1-M1 / M2 intact; PII clean) |
| Scope proofs | c9fd8930 not merged; G2 W-RUNTIME 23 / 23 byte-identical to 5048bc0f; no hook on Operations eligibility / booking-status / I-A seams |
| Tests | all lane totals reproduced in isolated clones |
| Production | deployment NOT authorized; access 0, writes 0 |

### Conditions carried (Lane E)
1. No automatic public price at launch until live engine rates align with R3 / G3 (fail-closed → Ops quote).
2. SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED separate gate + Ops permit-document collection procedure.
3. Booster direction-aware engine rule deferred.
4. Comfort vehicle / Coach 36–40 gated config (G3 / W-RATES).
5. G1-M3 runbook.
6. **G4 runtime needs its own reviewed deployment payload** — not part of the G2 W-RUNTIME payload (→ SHADOW window).
7. Live site config for WhatsApp / e-mail unverified (absent = not shown).

### Read-only findings A–D (Lane E: adequately evidenced)
- **A** — current runtime captures the **lead traveller only**. Owner rule needs name + nationality for **every passenger** → per-passenger permit data must come through Ops (or a later reviewed change); the export-sheet source is not in code.
- **B** — Ops manifest is **counts-only**; no existing Ops permit export with names → the PERMIT EXPORT SHEET does not exist in code yet (manual or a separate reviewed change).
- **C** — contract party.v1 has travellers[].document_ref + a redactor → natural integration point for SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED (opaque reference).
- **D** — **ChildSeatRule (759d6918…) applies fee × seats in every direction**, i.e. arrivals included.

## ⚠ Flag — possible live mis-charge (needs a read-only check, not a conclusion)
Finding D is about code. If live vehicles 79–82 carry `_thte_child_seat_fee` = 2.00 (as D-D stated on 2026-10-05), then arrival
bookings would be charged EUR 2 per booster seat today, contrary to the owner rule "arrival booster FREE". T2 is ON; public Transfer
Booking is OFF, but other channels may quote. **Not verified.** A read-only check text is in the appendix. No fix without an owner gate.

## Appendix — read-only booster check (owner-direct, read-only lane)
```
OWNER DIRECT — READ-ONLY BOOSTER CHECK (live). READ-ONLY: no write, no order / cart / booking creation, no wp eval, no option /
meta change, no server-side file. Do not open, edit or save order #457. Counts and values only — no customer data. Event: YES, one.
1. Live value of post meta _thte_child_seat_fee on transfer vehicles 79, 80, 81, 82 (and any other published vehicle) — value per id.
2. Live ChildSeatRule file path + sha256 (compare with 759d6918… reported by Lane E) and whether it applies the fee regardless of
   direction (arrival included) — from the code only.
3. Count of paid / processing / completed transfer orders since T2 went ON whose line items include a child / booster seat fee,
   split by direction ARRIVAL vs other (counts and totals only; no names, no order details).
Post one event "booster-live-readonly-<UTC>" (workstream booking, production_mutation false). Then STOP.
```
