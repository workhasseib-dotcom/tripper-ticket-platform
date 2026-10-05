# PHASE 4 GATE ADDENDUM v1 — state change + operator notes (no code change)

Recorded 2026-10-05T01:52Z on the owner's instruction "PHASE 4 REVIEW RESULT — RECORD STATE CHANGE". Production writes 0.

## State change
| Item | Value |
|---|---|
| Candidate | a6562049a1038e069183032671b7d35e7de37446 (tree 97a44145) — FROZEN, not modified |
| PAYLOAD_FILES | 13 |
| PAYLOAD_TREE | 4ceb4e076c064c2d82d1ff64a1cb17a64839e1dad619bc9b685fb3033027e0ae |
| Lane E verdict | **REVIEW_GO** 2026-10-05T01:48:40Z · blocking findings NONE · REVIEW-RESULT-PHASE4-a6562049.md sha256 c97d4ba5f2bc0da0dc39dcf0f9f01ca167c399fd35efc8247038d40bb305082b |
| Official state | **CLONE_PROVEN → REVIEWED** |
| PRODUCTION_READY | **NO** |
| Remaining gates | 1. W-PHASE3-2 must PASS on Production. 2. Owner gate for Phase 4 (contract v3 §12: Phase 3 PASS + Phase 3 maintenance released + no Production mutation in progress, else STOP). |

## Operator note — part of the Phase 4 gate / execution pack (PHASE4-PACK rev 3, dce3dd9f…)
**MANUAL ROLLBACK MUST use `t2-off.sh` from the Phase 4 release directory** (TH_REL = the Phase 4 release; its t2-off.sh
carries the hold and the T2-OFF proof). **Do not use the older Phase 3 copy.** (Lane E KI-P4R3-1; no code change required.)

## Evidence-gap note (non-blocking, preserved)
In the invalid clone run 1 (D:/p4d, out-of-memory host, 22:52–00:04Z) one discovery probe was counted as an exposure FAIL, but
the **raw discovery output for that counted exposure was not retained**. Future runs must retain the raw discovery output.
(Lane E KI-P4R3-2.)
