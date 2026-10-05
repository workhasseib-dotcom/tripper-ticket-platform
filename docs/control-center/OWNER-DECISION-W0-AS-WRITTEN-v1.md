# OWNER-DECISION-W0-AS-WRITTEN-v1 — next Phase 3 window runs W0 exactly as frozen

| | |
|---|---|
| Authority | OWNER DIRECT — "APPROVED — OPTION 1" (chat, received 2026-10-05T19:14Z) |
| Applies to | the next Phase 3 Production window (W-PHASE3-6 or later) |
| Frozen inputs | control/phase3-retry-inputs-v1 = d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54 — **unchanged** |
| Candidate | V3.3 eaa933fdfae8f0776273283d16b86e7a3cdeae9e (REVIEWED) |

## Decision (owner)
- Use the frozen Phase 3 procedure exactly as written.
- Do NOT reuse the previous W0 staging folder. Preserve `~/releases/step15-eaa933fd-20261005T010806Z` unchanged as evidence.
- W0 creates a NEW staging directory (`~/releases/step15-eaa933fd-<UTC>`, PHASE3-RETRY-INPUTS.md:10/:16/:30/:32) from the same
  reviewed candidate eaa933fd; the new staged payload must recompute to **PAYLOAD_TREE a0e02f86**.
- Do not modify the frozen inputs.
- The prerequisite "frozen procedure permits reuse of the existing W0 stage" is DROPPED (it could not pass: W0_REUSE_PERMITTED
  = NO, PHASE3-RETRY-INPUTS.md:16/:32).

## Prerequisites before the controller grants the window
1. fresh frozen R0 PASS (15 steps + L);
2. DNS proof with zero failures;
3. #457 fingerprint unchanged (3205078e…);
4. Production lock FREE;
5. no other Production writer;
6. candidate unchanged and REVIEWED;
7. named operator Mostafa Hasseib present.

No Production write before the grant.
