# W-PHASE3-4-RESULT-v1 — STOPPED_SAFE_AFTER_W0 (owner DEFER)

| | |
|---|---|
| Window | W-PHASE3-4 · granted 13:44:50Z (slot 13:35–15:05Z) · holder BUILDER · operator Mostafa Hasseib |
| Decision | OWNER DEFER 2026-10-05T14:00Z — operator-machine DNS unreliable (www.travelhubegypt.com resolved 5/10) |
| Result | **WINDOW_RESULT = STOPPED_SAFE_AFTER_W0** — Phase 3 NOT applied |
| Closed | lock handed back 14:05:00Z; controller closed 14:08:30Z (dashboard status v435); **lock FREE** |

## Ledger
- **W0 only** (13:50:38–13:51:24Z): one new directory `~/releases/step15-eaa933fd-20261005T010806Z` outside the docroot,
  38 files (36 staged + STAGE.sha256 + STAGE.json), PAYLOAD_TREE a0e02f86. Kept, inert, not deleted (owner).
- NOT run: V1, L1, W2, A, W3–W9. Maintenance never enabled. Live webroot not modified.

## Safe-close checks (BUILDER, read-only, server-side over ssh, 14:04:17–14:04:44Z) — all PASS
1. Public `/` and `/transfer-booking/` **200** (close-final-state-ro.out 5e7e32be…).
2. `.maintenance` **ABSENT**, no temp variant (close-proc-ro.out 959b1776…).
3. Order #457 + Booking + Ops job fingerprint **3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 unchanged**.
4. **W0 staging intact**: dir mode 700, 0 group/other bits, STAGE.sha256 36/36 OK (list 25ac8613…), PAYLOAD_TREE a0e02f86,
   STAGE.json commit eaa933fd (close-W0-verify.out c59f48d8…; perms close-perm-ro.out ce703803…). Files 0600 except the 15
   shell scripts 0700 (owner exec bit from the tar; same profile as the W-PHASE3-1 stage).
5. T2 OFF, TB OFF (0 routes), proxy option ABSENT, control meta 0, no th-backup / WP-CLI / phase3 process; live wp-content =
   ACCEPTED baseline d19a79de 0/0/0 (close-close-live-ro.out 2722a80c…).

## Next (outside any Production window)
1. Stabilise the operator-machine DNS.
2. Prove reliable hostname resolution for at least 5 minutes.
3. Candidate eaa933fd / a0e02f86 and the frozen procedure stay unchanged.
4. New window: owner slot + named operator → fresh frozen R0 → controller grant. Re-use of the W0 staging only if the frozen
   procedure permits it (W0 refuses if the dir exists — BUILDER states the frozen rule before the next window; no ad-hoc change).

OWNER-AVAILABILITY-HOLD-v1 re-applied for any future window.
