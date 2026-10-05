# W-PHASE3-6-RESULT-v1 — STOPPED_AFTER_W0 (ssh session lost); resume from V1 BLOCKED by the frozen procedure

| | |
|---|---|
| Window | W-PHASE3-6 · granted 19:26:50Z (slot 19:05–20:35Z) · holder BUILDER · operator Mostafa Hasseib |
| Result | **WINDOW_RESULT = STOPPED_AFTER_W0** (BUILDER event w-phase3-6-result-stop-20261005T193400Z) — Phase 3 NOT applied |
| Stop cause | W0 verification ssh session lost ~19:32:00–19:32:20Z (`ssh_dispatch_run_fatal … Connection timed out`) → grant stop rule "SSH / server connectivity lost → STOP" |
| Closed | handed back 19:34Z; controller closed 19:37:40Z (dashboard v443–444); **lock FREE**; availability hold re-applied |

## Ledger
- L0 (local) PASS 19:31:17–19:31:25Z: fresh stage-runtime.sh eaa933fd, files 8, PAYLOAD_TREE a0e02f86, tar 18ddcb15….
- R0 (read-only, in window) PASS 19:31:46–19:31:57Z (R0-ro.out 35511609…).
- **W0** 19:31:58Z: NEW dir `~/releases/step15-eaa933fd-20261005T193117Z` (outside the docroot). First verify session lost;
  read-only re-verify 19:32:41Z PASS: 38 files, 0 group/other bits, STAGE.sha256 36/36 OK, list 25ac8613, commit eaa933fd,
  PAYLOAD_TREE a0e02f86 (W0-verify-retry-ro.out 49d59294…).
- NOT run: V1, L1, W2, A, W3–W9. Maintenance never enabled. Live webroot not modified.

## Safe state (BUILDER read-only 19:32:59Z, stop-state-ro.out bb767d33…)
`.maintenance` ABSENT · `/` and `/transfer-booking/` 200 (server-side) · T2 OFF, TB OFF · proxy option ABSENT, control meta 0 ·
0 phase3 / th-backup / WP-CLI processes · stages on the server: preserved `20261005T010806Z` (untouched) + new `20261005T193117Z`
(inert) · #457 + Booking + Ops job fingerprint 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 unchanged.

## Owner request 19:36Z: resume a fresh grant at V1 with the 193117Z stage — PHASE3_RESUME_BLOCKED
The frozen inputs (control/phase3-retry-inputs-v1, sha256 d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54)
contain no resume path:
- Line 10: `NEW` = `~/releases/step15-eaa933fd-<UTC>` "(created by W0)" — NEW is defined as the directory W0 creates in the run.
- Lines 26–44 / `order`: one ordered sequence L0 → R0 → W0 → V1 → L1 → W2 → A → W3–W7 → R1 → W8 → W9; no step is optional and
  no entry point other than L0 is defined.
- Line 32: W0 is "refused if the dir exists" — no verify-only / skip-W0 variant.
- Lines 55–56 (§3): "On any stop: the pre-reviewed containment only … BLOCK + exact condition + evidence on the dashboard,
  controller returns to the owner." — no resume-after-stop rule.
Starting a fresh grant at V1 would skip L0/R0/W0 in that window — not defined by the frozen procedure. Not improvised.
