# W-PHASE4-1-RESULT-v1 — PHASE 4 = PRODUCTION_ACCEPTED (window PASS)

| | |
|---|---|
| Window | W-PHASE4-1 · granted 20:52:34Z (slot 20:50–22:20Z) · holder BUILDER · operator Mostafa Hasseib |
| Result | **PHASE4_PASS** (BUILDER w-phase4-1-result-pass-20261005T213932Z) — controller verified against W-PHASE4-1-GRANT-v1 |
| Closed | handed back 21:39:32Z; controller closed 21:41:46Z (dashboard v457, event ctl-w-phase4-1-close-20261005T214146Z); **lock FREE**; availability hold re-applied |
| State | **PRODUCTION_ACCEPTED** — owner "PHASE 4 FINALIZATION", recorded 2026-10-05T21:54:37Z (PRODUCTION_LIVE 21:41:46Z → ACCEPTED) |
| Candidate | a6562049 · PAYLOAD_TREE 4ceb4e07 · scope `control/phase4-pack-rev3` v1 (text_sha256 01161000…, re-verified at start) |

## Ledger (pack §16.3 order, all PASS)
§16.2(4) re-capture 21:00:35Z read-only (drift fully explained: Phase 3 result + BUILDER's own fingerprint reads; code manifest
unchanged) · **W0** 21:02:42–45Z new dir `~/releases/step15-p4-a6562049-20261005T210229Z` (13/13 on host) · phase4.sh read-only
preconditions PASS 21:03:44Z (manifest = pinned d19a79de) · **W1** P3 block `.maintenance` 21:04:00–06Z (provision ALREADY_PROVISIONED,
no write) · P3 hard discovery control-absent, exposures 0 · **W2** `.maintenance` 21:05:14Z · **W3** wp-config T2 OFF→ON 21:05:15Z (line
105, 1 line, before 91ed2583 → after 37467fd3; backup `backup/wp-config.php.pre-T2-ON-20261005T210514Z` 0600) + G/H readiness PASS
inside the hold · **W4** released by t2hold_release 21:06:22Z (66 s) · I invariant = before · I2 discovery exposures 0 ·
**ACTIVATION_RESULT=PASS 21:07:45Z** · observations +5 (21:12:57Z, 052aa931…), +15 (21:22:56Z, b70ec945…), +30 (21:38:07Z, 24c928cc…)
all **HEALTHY**, exposures 0. **No rollback.**

Customer-visible 503: **6 s** (P3 block) + **68 s** (P4 block) = 74 s — first Production measurement (pack estimate ~70–90 s).
Raw discovery output retained for every discovery run (KI-P4R3-2).

## Final state (BUILDER read-only 21:39:18Z, final-ro.out 2f73146a…)
`.maintenance` ABSENT · `/` and `/transfer-booking/` 200 · **T2 ON** (1 ON line; new process t2_on=true) · **Transfer Booking OFF**
(0 public routes) · proxy 458 publish · control meta 0 · 0 phase4 / th-backup processes · Phase 3 stages 010806Z / 193117Z / 195706Z
untouched · #457 fingerprint 3205078e… unchanged (see F-457-FP-1).

Rollback stays available: `t2-off.sh` in the Phase 4 release dir (never the Phase 3 copy) + the wp-config backup.

## Finding F-457-FP-1 (non-blocking; read-only follow-up)
The #457 fingerprint's operations-events sub-query fails (`Unknown column 'id' in ORDER BY` on `travelhub_operations_events`) and has
always hashed an empty result. The order, booking and Ops job-row components are valid; the 15 error_log lines since 02:31Z come from
these read queries (no data change). Follow-up: a corrected fingerprint v2 computed read-only alongside v1 (v1 kept for continuity).

## Notes
TH_LOG_OFFSETS not set for the observation samples (pack §16.3 obs row names only TH_P4_ACTIVATION); TH_P4_DELTA unset (no
post-Phase-3 code deploy). Both are within the pack.

## Next
Runtime successor (T1 + TransferIntakeValidation, contracts 1.0.7, CREATE-only dual-status table) → step15.php successor → Public Booking
successor + pricing r3 (G-CFG-1 / G-CFG-2) → acceptance. Each needs its own review, owner gate, named operator and window.

## Owner finalization (recorded 2026-10-05T21:54:37Z)
Owner "PHASE 4 FINALIZATION": PHASE4_PASS facts confirmed; controller verification matches → **PHASE 4 = PRODUCTION_ACCEPTED**.
W-PHASE4-1 closed (21:41:46Z), production_lock FREE, OWNER-AVAILABILITY-HOLD-v1 re-applied.

### F-457-FP-1 resolved (BUILDER transfer-f-457-fp-1-20261005T214716Z, read-only 21:47:05–06Z)
| | |
|---|---|
| Cause | v1 Ops-events sub-query `… ORDER BY id`; `travelhub_operations_events` columns event_id, job_key, event_type, actor_type, actor_id, metadata_json, created_at; PRIMARY KEY event_id |
| v1 (historical continuity only) | 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 — reproduced unchanged, without re-running the failing query |
| **v2 (full #457 baseline from now on)** | **f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb** — same components, Ops events ORDER BY event_id (1 row for #457; values not printed) |
| Script | fp457-v2.php sha256 2e570b334384e070a221007a3c74e65341a6fb67c12dab0dfbc5db756928f751 (wrapper run-v2-ro.sh cab6fe6c…, output run-v2-ro.out ddbef388…) |
| Side effects | none — SELECT / SHOW COLUMNS only; error_log and php-error.log 0 new lines |

Rules: every future gate / window checks **v2**; v1 is kept only as the historical reference; v1 and v2 are different schemas and are
never compared as equal or unequal.
