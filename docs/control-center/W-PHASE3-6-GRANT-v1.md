# W-PHASE3-6-GRANT-v1 — Phase 3 Production window granted

| | |
|---|---|
| Granted | 2026-10-05T19:26:50Z by the controller (dashboard status v441, event ctl-w-phase3-6-grant-20261005T192650Z) |
| Window | W-PHASE3-6 · 2026-10-05 19:05Z–20:35Z |
| Holder | BUILDER |
| Named human operator | Mostafa Hasseib — present at the Windows machine for the full window |
| Candidate | V3.3 eaa933fd · PAYLOAD_TREE a0e02f86 (REVIEWED, unchanged) |
| Scope | frozen inputs d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54 exactly: **W0 into a NEW stage dir** (fresh L0 build; must recompute a0e02f86), then **W2–W9**; V1 / PG-1 read-only; no other write |
| Preserved | `~/releases/step15-eaa933fd-20261005T010806Z` — not reused, not modified, not deleted (evidence) |
| Decision | OWNER-DECISION-W0-AS-WRITTEN-v1 (commit 31af521) |
| Hold | OWNER-AVAILABILITY-HOLD-v1 lifted for this window only |

## Prerequisites verified before the grant
1. Fresh frozen R0 **PASS** 15/15 + L, 19:17:27–19:17:44Z (transfer-r0-pass-20261005T191744Z; evidence d5123990…; ssh-agent running).
2. Operator DNS stable: owner 5-minute proof 60/60, 0 failures; BUILDER 10/10 + 10/10.
3. #457 fingerprint 3205078e… unchanged (R0 step 15).
4. Production lock FREE before the grant (status v440).
5. No other Production writer / process.
6. Candidate eaa933fd / a0e02f86 unchanged and REVIEWED.
7. Named operator Mostafa Hasseib present.

## Stop conditions
PHASE3-RETRY-GOPACK-v1 §8 unchanged; window end without WINDOW_RESULT = PASS → STOP. Any loss of server or operator contact
(DNS / ssh-agent) = stop condition 8.
