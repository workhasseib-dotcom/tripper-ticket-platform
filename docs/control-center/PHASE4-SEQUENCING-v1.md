# PHASE4-SEQUENCING-v1 — deployment order record (controller; no Production action)

Prepared 2026-10-05T04:28Z under OVERNIGHT-PLAN-v1 §5. Sources: PHASE4-GATE-ADDENDUM-v1 (a6562049 REVIEWED), Lane C
PB-RESCOPE-FILES (3b4803c6, summarized in PB-RESCOPE-CROSS-SYSTEM-v1-A1), W-PHASE3-2 / W-PHASE3-3 results.

| Order | Step | Candidate / artifact | Gate before it | State now |
|---|---|---|---|---|
| 1 | Step15 Phase 3 retry (W-PHASE3-4) | V3.3 eaa933fd, inputs d8e50086 (writes W0, W2–W9) | owner slot + named operator for the full window + GO-pack conditions; corrected backup condition | waiting (owner away) |
| 2 | Phase 4 (P4-T1 / P4-T2) | a6562049, PAYLOAD_TREE 4ceb4e07 (13 files, tools/release/step15/*), PHASE4-PACK rev 3 + §17 | evidence: Phase 3 PASS + Phase 3 maintenance released + no mutation in progress; owner Phase 4 gate | REVIEWED, unchanged |
| 3 | Runtime successor | T1 + TransferIntakeValidation (the only 2 Step15-pinned runtime files that change) + new table travelhub_booking_dual_status (CREATE-only) + contracts 1.0.6 → 1.0.7 + canonical non-Arrival booster in the engine | after Phase 4 (step15.php pins T1 050cc309 + TIV 64aad23d, used by the Phase 4 activate/observe triggers); its own review + gated window with backup / restore proof | not built (re-scope stage) |
| 4 | step15.php successor | step15.php with the new T1 / TIV hashes (re-pinned) + reviewed manifest delta | together with or immediately after step 3, in the same reviewed change | not built |
| 5 | Public Booking successor | 8fb22f70 + dual-status delta + pricing r2 data | runtime successor live; Lane E reviews (engineering + pricing data); owner GO | 8fb22f70 frozen |
| 6 | Production acceptance | — | observation PASS | — |

**Invariants.** Phase 3 and Phase 4 candidates are not modified. No step starts without its own gate. Order #457 + its Booking
+ Ops job are never touched (the step 3 migration is CREATE-only). One Production window at a time. No Production action
while OWNER-AVAILABILITY-HOLD-v1 is in force.
