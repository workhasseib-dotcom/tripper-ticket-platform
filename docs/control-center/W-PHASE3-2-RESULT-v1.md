# W-PHASE3-2 — RESULT: STOP before the first Production write (controller record)

Recorded 2026-10-05T02:39Z from BUILDER's event w-phase3-2-result-stop-20261005T023300Z (AGENT_DIRECT), checked against the
lock grant.

| Item | Result |
|---|---|
| WINDOW_RESULT | **STOP** at R0 (02:30:49Z–02:31:06Z), start condition 2 not met as written |
| Production write ledger | **NONE**: W0, W2–W9 not executed; no W1; V1 not run (the stop came first) |
| Containment / rollback | none needed (nothing written) |
| Maintenance final | ABSENT; public `/` and `/transfer-booking/` 200 (02:31:59Z) |
| T2 / TB final | T2 OFF (1 OFF line, t2_on=false) · TB OFF (tb_enabled=false, 0 routes) |
| Residue | thte_proxy_product_id ABSENT · control meta 0 |
| Order #457 proof | fingerprint 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 at R0 = after (order wc-processing EUR 660.00, updated 2026-10-03 12:55:03; Booking id 1 CONFIRMED; Ops job id 1 unchanged) |
| All other R0 checks | PASS: HEAD eaa933fd / tree 352d146a clean, PAYLOAD_TREE a0e02f86; lock holder BUILDER; live = ACCEPTED d19a79de (0/0/0); PG-1 re-verify 5/5; 47 wp-cron facts; control preflight (hook 2a3abfcb, drop-in d6dfd9e3); 0 ungated cron lines; operator present |
| Lock | handed back by BUILDER 02:33Z; closed by the controller 02:39Z → NO_MUTATION_IN_PROGRESS |

## Why it stopped — controller error in the start condition
The grant required "the 01:40Z daily set complete **6/6** artifacts". That number came from the weekly set (6 artifacts incl.
code.tar.gz.gpg), repeated from the retry inputs' R0 text into the GO pack and the lock grant without checking the daily
design. **By th-backup.sh design a daily set has 5 encrypted artifacts; the code archive is weekly-only.** The actual daily set:
- 20261005T014002Z-daily = 5 encrypted artifacts (config, db, hajj-db, qms, uploads-incremental), all on 98350B1C4AF531E7;
- SHA256SUMS -c 6/6 OK; result OK.

BUILDER correctly stopped instead of reinterpreting the condition. Also checked: R0's `th_backup_running=1` was a false
positive (a gpg-agent running since 2026-09-24 whose --homedir path contains "th-backup"); no backup run was active.

## What is needed to retry
An owner decision on the backup condition (register P2), then a new controller grant (W-PHASE3-3) with an owner-chosen slot
and operator presence re-confirmed. Same scope (inputs d8e50086), same candidate, same other conditions.
