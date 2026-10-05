# W-PHASE4-1-GRANT-v1 — Phase 4 Production window granted

| | |
|---|---|
| Granted | 2026-10-05T20:52:34Z by the controller (dashboard status v453, event ctl-w-phase4-1-grant-20261005T205234Z) |
| Window | W-PHASE4-1 · 2026-10-05 20:50Z–22:20Z |
| Holder | BUILDER · execute order by run_once trigger trig_012Lx7wohMApMt2wRiSKNkiC at 20:55Z (persistent session; no fire_trigger) |
| Named human operator | Mostafa Hasseib (owner) — present for the full window |
| Owner gate | "APPROVED — PHASE 4 PRODUCTION GATE" (chat, received before 20:49Z) + §16.2(5) health-poll recipient warned and §16.2(6) listing-liveness limitation ACCEPTED (owner APPROVED 20:50–20:52Z; positive proof = W-PHASE3-7 G discovery HARD PASS ~19:59Z) |
| Candidate | a6562049a1038e069183032671b7d35e7de37446 (tree 97a44145) · PAYLOAD_FILES=13 · PAYLOAD_TREE 4ceb4e076c064c2d82d1ff64a1cb17a64839e1dad619bc9b685fb3033027e0ae · Lane E REVIEW_GO c97d4ba5 |
| Scope | `control/phase4-pack-rev3` v1 **exactly** — text_sha256 011610006055c9d435b949cd4f33759e8c90d4aefc5f780b583e88fd57ca970a (= PHASE4-PACK.md 943255fb… §16–§17; rev 3 base dce3dd9f…). §16.2 preconditions (each a STOP; #4 re-captured at window start) → §16.3 W0 (new dir `~/releases/step15-p4-a6562049-<UTC>/`) → phase4.sh read-only preconditions → W1 → P3 discovery → W2 → W3 (T2 OFF→ON, one line + backup) → W4 (t2hold_release, ≥65 s) → I / I2 → observation +5 / +15 / ≥+30 min. Writes W0–W4, plus R1 only on a rollback trigger. |
| Rollback | **t2-off.sh from the Phase 4 release dir only — never the Phase 3 copy** (Lane E KI-P4R3-1) |
| Evidence | retain the raw discovery output (KI-P4R3-2); measure customer-visible 503 durations |
| Pins | TH_P4_BASE_MANIFEST = `~/releases/step15-2574c7dc-20261004T195613Z/PG1-LIVE-MANIFEST-20261004T195707Z.txt`, sha256 d19a79de384e103a4757042ee3e1ac4f86ba6cda5ed831d1f08a2339b289ff0f (no post-Phase-3 code deploy → no delta) |
| Hold | OWNER-AVAILABILITY-HOLD-v1 lifted for this window only |

## Gate re-checks before the grant (owner list)
| # | Check | Result | Source |
|---|---|---|---|
| 1 | Production lock FREE | PASS — holder none, no window (status v451/452; W-PHASE3-7 closed 20:38:55Z) | dashboard |
| 2 | No other Production writer | PASS — 0 phase3 / th-backup / WP-CLI processes; only BUILDER connected for Production; Lanes B / D disconnected | BUILDER transfer-phase4-prep-20261005T204516Z |
| 3 | #457 fingerprint | PASS — 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 | same (20:44:07Z) |
| 4 | Live baseline | PASS — `.maintenance` ABSENT; `/` and `/transfer-booking/` 200; T2 OFF; TB OFF (0 routes); proxy 458 publish, catalog-hidden; control meta 0; 0 open proxy carts; live vs manifest d19a79de 0/0/0 | prep-ro.out 93a9c007 |
| 5 | Operator present | PASS — Mostafa Hasseib (owner) for the full window | owner chat |
| 6 | No overlap with the backup exclusion | PASS — th-backup 01:40Z ± 30 min; window 20:50–22:20Z | backup-ro.out 36c08b03 (newest daily 20261005T014002Z OK) |

Also verified: pack published and read back byte-identical (READBACK-CHECK.txt 09fc8e88); candidate clean; 9 shared payload files
identical to the deployed Phase 3 stage, 2 Phase-4-newer (activate.sh, t2-off.sh), 2 Phase-4-only (shared-blobs.txt 1d00713e).

## Stop conditions
Any §16.2 precondition fail · PHASE4_RESULT=REFUSED · loss of SSH / DNS / server / operator · open transfer carts on rollback ·
KEPT ON → STOP (attended, NB-5) · window end without ACTIVATION_RESULT=PASS → t2-off.sh per the pack, then STOP. No improvised workaround.
Never touched: #457 + Booking + Ops job; candidate / pack / frozen inputs / DNS / SSH config; Phase 3 stages 010806Z, 193117Z, 195706Z.

## Dashboard housekeeping at the grant
`production_lock.last_window` (W-PHASE3-7) carried two stale fields from W-PHASE3-6 by merge (`not_executed`, `post_stop_state`);
removed, and `w0_stage` / `stages_on_server` corrected to the three stages. The W-PHASE3-7 result itself is unchanged.
