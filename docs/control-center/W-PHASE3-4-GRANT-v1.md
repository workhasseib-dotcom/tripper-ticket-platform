# W-PHASE3-4-GRANT-v1 — Phase 3 Production window granted

| | |
|---|---|
| Granted | 2026-10-05T13:44:50Z by the controller (dashboard status v432, event ctl-w-phase3-4-grant-20261005T134450Z) |
| Window | W-PHASE3-4 · 2026-10-05 13:35Z–15:05Z (90 min) |
| Holder | BUILDER |
| Named human operator | Mostafa Hasseib — present at the Windows machine for the full window (owner direct) |
| Owner | present / reachable |
| Candidate | V3.3 eaa933fd · PAYLOAD_TREE a0e02f86 (REVIEWED, unchanged) |
| Scope | control/phase3-retry-inputs-v1 (d8e50086): **W0 + W2–W9 only**; V1 / PG-1 read-only; no other write |
| Protected | order #457 + its Booking + Ops job never touched (fingerprint 3205078e…) |
| Hold | OWNER-AVAILABILITY-HOLD-v1 lifted for this window only |

## Preconditions verified before the grant
1. Candidate eaa933fd / a0e02f86 REVIEWED, unchanged (R0 step L: HEAD eaa933fd, tree 352d146a clean).
2. Frozen 15-step read-only R0 (script 9e8da291): **R0_PASS** 13:42:26–13:42:45Z (21 s), event transfer-r0-pass-20261005T134245Z,
   evidence R0-FROZEN-run-ro.out cef04de0.
3. Newest daily 20261005T014002Z: 5/5 on 98350B1C4AF531E7, `sha256sum -c` OK, result OK (R0 step 13).
4. Weekly 20261004T184648Z: 6/6, code archive present, restore proof PASS + overnight checksum 7/7 (R0 step 14).
5. #457 fingerprint 3205078e… unchanged (R0 step 15, live).
6. Production lock FREE before the grant (holder none, no authorized window; status v431).
7. No other Production writer (no lane holds or requested a window).
8. Named human operator confirmed: Mostafa Hasseib.

## Stop conditions
PHASE3-RETRY-GOPACK-v1 §8 apply unchanged: any one → STOP; maintenance stays ON unless a safe state is verified; owner
contacted. Window end without WINDOW_RESULT = PASS → STOP. Note: an operator-machine DNS outage occurred ~13:40–13:42Z (before
the first R0 attempt reached the server); any loss of server or operator contact during the window = stop condition 8.

## Handback
BUILDER posts WINDOW_RESULT and returns the lock; the controller verifies and closes the window.
