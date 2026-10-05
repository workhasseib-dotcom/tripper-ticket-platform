# W-PHASE3-7-GRANT-v1 — Phase 3 Production window granted (run as written from L0)

| | |
|---|---|
| Granted | 2026-10-05T19:50:50Z by the controller (dashboard status v446, event ctl-w-phase3-7-grant-20261005T195050Z) |
| Window | W-PHASE3-7 · 2026-10-05 19:45Z–21:30Z |
| Holder | BUILDER · execute order delivered by run_once trigger 19:52Z |
| Named human operator | Mostafa Hasseib — present for the full window |
| Candidate | V3.3 eaa933fd · PAYLOAD_TREE a0e02f86 (REVIEWED, unchanged) |
| Scope | frozen inputs d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54 exactly, from L0: L0 → R0 → W0 (NEW stage dir, must recompute a0e02f86) → V1 → L1 → W2 → A → W3 → W4 → W5 → W6 → W7 → R1 → W8 → W9. Writes W0, W2–W9 only. No resume-from-V1, no shortcuts. |
| Preserved | stages `20261005T010806Z` and `20261005T193117Z` — not reused, not modified, not deleted (evidence) |
| Decision | owner APPROVED option 1 (19:41Z); OWNER-DECISION-W0-AS-WRITTEN-v1 |
| Hold | OWNER-AVAILABILITY-HOLD-v1 lifted for this window only |

## Prerequisites verified before the grant (BUILDER transfer-pregrant-w-phase3-7-20261005T194942Z)
1. SSH stability proof 19:43:32–19:48:49Z, approved command / identity unchanged: one persistent session 310 s, 63 heartbeats,
   max gap 5 s, rc 0 (heartbeat.out ca9f42a0…); 11/11 fresh connects rc 0 (connects.out f719fa36…). **Zero drops / timeouts.**
2. DNS 10/10 www + 10/10 ssh host (owner proof earlier 60/60).
3. Fresh frozen R0 PASS 19:49:26–19:49:36Z (R0-FROZEN-next-window-ro.out b6219fc1…).
4. #457 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 unchanged.
5. Production lock FREE before the grant (status v445; W-PHASE3-6 closed 19:37:40Z).
6. No other Production writer / process; public `/` and `/transfer-booking/` 200.
7. Candidate eaa933fd / tree 352d146a / clean / PAYLOAD_TREE a0e02f86.
8. Both existing stages present and untouched (stages-list-ro.out e93c4dde…); operator present.

## Stop conditions
Inputs §3 / gopack §8 unchanged; loss of SSH / DNS / server / operator → STOP; window end without WINDOW_RESULT = PASS → STOP.
