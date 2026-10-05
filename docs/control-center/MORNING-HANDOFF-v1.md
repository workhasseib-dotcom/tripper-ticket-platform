# MORNING-HANDOFF-v1 — Transfer go-live, overnight result (2026-10-05)

Prepared 2026-10-05T06:25Z by the controller under OVERNIGHT-PLAN-v1 §8 (67b995a3…). OWNER-AVAILABILITY-HOLD-v1 is still in
force. **Production writes overnight: 0. Production lock: NO_MUTATION_IN_PROGRESS throughout. No window opens on your return**
— it needs your explicit slot + a named operator. Details and hashes: OVERNIGHT-RECORDS-v1.md.

## OPEN OWNER QUESTIONS — TRANSFER LAUNCH: 2

| # | Question | Recommendation | Answer |
|---|---|---|---|
| C1 | **Comfort at launch.** The selling base and the live vehicles have no Comfort (SUV / MPV / H1) class or price. | Launch Economy / Minbus / Coaster / Bus online; Comfort = REQUEST_ONLY / OPS_QUOTE until you supply a Comfort selling base and a Comfort vehicle is created in a gated change. | APPROVED · DEFER · DECIDE_FOR_ME |
| C3 | **Bus 36–40 pax (new, from the overnight pricing review).** The only Bus price is workbook column K "Coach (17-35)"; your approved Bus capacity is 40. | Bus instant-bookable up to 35 pax at the column-K price; 36–40 pax = REQUEST_ONLY / OPS_QUOTE until you confirm column K also covers 36–40 or give a 40-pax price. | APPROVED · DEFER · DECIDE_FOR_ME |

Not counted (scheduling / evidence states): **P3** WAITING_OWNER_AVAILABILITY · **C2** EVIDENCE_REQUIRED.

## 1. Phase 3 — ready for the next window
- Weekly backup 20261004T184648Z verified **outside any window**: 6/6 artifacts on key 98350B1C4AF531E7, code archive present,
  checksums 7/7 OK (the 2.6 GB archive took 6 m 53 s).
- Newest daily 20261005T014002Z: 5/5 encrypted, checksums OK, result OK.
- **PHASE3-NEXT-WINDOW-READY = YES.** Frozen R0 (32d7bbf5…): read-only, a timeout on every step, cites the weekly evidence (no
  re-checksum in the window); **expected ~20 s** (validated, all PASS; worst case bounded at ~20 min). #457 fingerprint
  3205078e unchanged.
- **Next action needs you:** a window slot + a **named human operator present for the full window**; then the controller grants
  the lock. Same scope as before (V3.3 eaa933fd, inputs d8e50086, writes W0 + W2–W9).

## 2. Public Booking — re-scope
- Lane C's six items, word for word, are classified: **owner decisions 0.**
  - D-A (location with no region): evidence from Lane F; a location still unplaced stays REQUEST_ONLY under your rule "no
    verified zone → no automatic price".
  - D-B: Sharm = Sinai region (your OD-GEO-3). Which Sinai movements need a permit = evidence still to collect.
  - D-C, D-D (booster EUR 2 in the canonical engine, existing vehicle setting), R-1 (gate in T1, T2 untouched), SEQ: engineering.
- Order: Phase 3 → Phase 4 (a6562049, activate + observe) → runtime successor (2 files: T1 + intake validation; T2 unchanged)
  → Step 15 tooling successor → Public Booking successor + contracts 1.0.7 + pricing r2 → acceptance. **Phase 4 overlap: none.**
- Remaining architecture blockers: none new; implementation not started (no code tonight by design).

## 3. Pricing
- Lane F r2 candidate (data 273d6b4c…): 1,828 routes = **1,148 priced + 680 REQUEST_ONLY**; 36 workbook prices replaced by your
  operating rules; reverses only where explicitly approved; no invented prices; **Comfort 0** (C1); **Jaz Aquaviva HOLD**.
  Lane F reopened 0 old questions.
- **Lane E: REVIEW_GO** — 0 serious, 0 medium, 3 minor; all 1,148 prices re-derived from the workbook with 0 errors.
- Minor follow-ups (no owner input): the Kalawy zone leaf is missing (its hotels stay REQUEST_ONLY); reconcile 10 vs 11 Red Sea
  zones from evidence. Bus 36–40 = C3.
- Not deployed; pricing reaches Production only with the Public Booking successor in its gated window.

## 4. Permit data (C2 — evidence, not a decision)
- Evidenced fields: **lead-traveller passport number** (encrypted, existing secure vault) + **traveller names** on permit
  routes (+ nationality optional).
- Recommended collection point: **secure post-booking Ops flow**. No new checkout fields; passport data never in Woo notes or
  plain emails.
- Needed from Ops (evidence): the permit authority's actual field list.

## 5. Phase 4
REVIEWED, candidate **a6562049 unchanged** (Lane E PASS). Sequencing recorded: it runs after Phase 3 PASS and before the
runtime successor.

## 6. Theme
Not run. The theme lane (Lane D) has been disconnected since 2026-10-04T23:10Z and could not be woken unattended. No change.

## 7. System
- Critical path: **your window slot + named operator → Phase 3** → Phase 4 → runtime successor → Step 15 successor → Public
  Booking + pricing r2 → acceptance.
- Housekeeping for you: archive the stray cloud session `session_014Twe4gjF9MdC1YDdkk7Y14` (created by a controller tool
  misuse at 05:16Z, stopped after ~12 s, 0 writes); reconnect Lane D when convenient.
- Account usage: the 7-day usage warning is still active.

The controller now STOPS and waits for you.
