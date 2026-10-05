# PB-RESCOPE-CROSS-SYSTEM-v1-A1 — Lane C exact-file findings (adds to / corrects the re-scope)

Source: Lane C PB-RESCOPE-FILES sha256 3b4803c66fccbc97b5cccbcaa9c72c0d0820a57bc6d1193973f1f7ebad91975c (AGENT_DIRECT, event
booking-pb-rescope-files-20261005T023823Z), summarized from the dashboard. The full file:line list is in Lane C's file on the
owner machine. No code; 8fb22f70 unchanged; Production writes 0. Recorded 2026-10-05T02:40Z.

## Corrections to PB-RESCOPE-CROSS-SYSTEM-v1
| Topic | Re-scope v1 said | Lane C evidence |
|---|---|---|
| Contracts | 1.0.7 → 1.0.8 | git shows **1.0.6** in every ref (8fb22f70, b1111b55, 2574c7dc, eaa933fd, a6562049); no 1.0.7 exists; tag core-contracts-v1.0.6 not created → successor **1.0.7** |
| Runtime files | T1, T2, engine, operations, pricing | only **2 Step15-pinned runtime files** change: T1 + TransferIntakeValidation (TIV). T2 / LineComposer / OrderLineEvidence / SupplementPolicy / TB Plugin.php **unchanged**: the flags ride verbatim in engine_args and TransferCartSnapshotAdapter lifts them |
| M1 schema | new columns or table | **new related table `travelhub_booking_dual_status`**: CREATE only, no ALTER/UPDATE; order #457 byte-identical; the projector adds facts only when a row exists |
| Phase 4 overlap | check pending | **PHASE4_OVERLAP = NONE** (4ceb4e07 recomputed; all 13 files are tools/release/step15/*). **But hash coupling:** step15.php pins T1 050cc309 + TIV 64aad23d (Phase 4 activate P2a / observe triggers). So the runtime successor must deploy **after** Phase 4, followed by a step15.php successor. |
| Permit source | GEO zone data | one provider over the Lane F GEO region; location meta is no longer read |
| Comfort | — | COMMERCIAL_DATA_GAP: workbook 9360e9ff has columns A–K only, 4 classes (→ owner C1) |
| Passport | — | the existing workflow collects the lead passenger's passport number only (vault, hidden item meta); the authority requirement is MISSING (→ owner C2); Lane C recommends Ops-only collection after AUTO_CONFIRMED |
| Estimate | 5–7 eng days | **launch ≈ 9.0 days**, Ops UI improvements ≈ 2.25 days, post-launch ≈ 2.0 days |

## Sequencing (SEQ, controller)
Phase 3 PASS → Phase 4 (owner gate) → runtime successor (T1 + TIV + new table + contracts 1.0.7 + engine booster) → step15.php
successor (re-pinned hashes) → Public Booking successor (8fb22f70 + pricing r2) → reviews → owner gate → Production window(s).

## Lane C items beyond C1 / C2 — classification PENDING the verbatim text
D-A no-region locations · D-B SSH region · D-C status after Ops confirms a REQUEST_ONLY booking · D-D booster fee storage ·
R-1 T1-side REQUEST_ONLY gating · SEQ. The controller has only the item titles. Lane C mirrors each item verbatim with its
recommendation. Engineering items (D-D, R-1, SEQ, and D-A if it is a fail-closed default) are then decided by controller/
review. Only operating-policy items (likely D-B, D-C) go to the owner, and only if no existing owner decision answers them.
