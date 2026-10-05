# W-PHASE3-3 — RESULT: STOP before the first Production write (controller record)

Recorded 2026-10-05T04:02Z from BUILDER event w-phase3-3-result-stop-20261005T035700Z (AGENT_DIRECT), checked against the grant
(OWNER-DECISION-P2-W-PHASE3-3-v1).

| Item | Result |
|---|---|
| WINDOW_RESULT | **STOP** at R0 (03:15Z → 03:56Z), before W0 |
| Production write ledger | **NONE**: W0, W2–W9 not executed; no W1 |
| Cause | R0 (read-only) did not finish. BUILDER added a full `sha256sum -c` re-checksum of the weekly set 20261004T184648Z (uploads-full archive) to R0. It ran ~40 min until BUILDER's ssh session hit its harness time limit (~03:55Z). At 03:56Z the remaining window could not hold W0–W9 plus the +30 min observation → STOP (stop conditions 3 + 9). BUILDER classifies it as its own process error: that re-checksum goes beyond the corrected condition, which asks for presence, the key, the code archive and the recorded restore proof. |
| R0 items that passed | HEAD eaa933fd / tree 352d146a clean, PAYLOAD_TREE a0e02f86 · lock BUILDER · T2 OFF · TB OFF (0 routes) · OLDPOST e43d609d, ACCEPTED d19a79de, PG1-verify 579a29f9 · live = ACCEPTED 0/0/0 · PG-1 re-verify 5/5 · 47 wp-cron facts · control preflight (2a3abfcb / d6dfd9e3) · 0 ungated cron lines · proxy ABSENT, control meta 0 · **daily 20261005T014002Z 5/5 on 98350B1C4AF531E7 + checksums 6/6 OK + result OK** · **weekly 20261004T184648Z 6/6 on 98350B1C4AF531E7, code archive PRESENT** (its re-checksum unfinished) |
| Final state 03:56:26Z | maintenance ABSENT; public `/` and `/transfer-booking/` 200; T2 OFF; TB OFF; thte_proxy_product_id ABSENT; control meta 0; no leftover sha256sum process |
| Order #457 | fingerprint 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 = the W-PHASE3-2 value (untouched) |
| Containment | none needed (nothing written) |
| Lock | handed back 03:57Z; closed by the controller 04:02Z → NO_MUTATION_IN_PROGRESS |

## Lesson for the next grant
No long-running integrity jobs inside the window. If the owner wants the weekly re-checksum, it runs READ-ONLY BEFORE the
window (allowed while no mutation is in progress), and R0 only cites its result plus presence / key / code archive / recorded
RESTORE_PROOF. Every R0 step must have a time bound that fits the window.
