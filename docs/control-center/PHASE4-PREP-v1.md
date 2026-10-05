# PHASE4-PREP-v1 — Phase 4 read-only prep (BUILDER) — PHASE4_WINDOW_PREP_READY

| | |
|---|---|
| Source | BUILDER event transfer-phase4-prep-20261005T204516Z (AGENT_DIRECT; production_mutation false; no lock) + `control/phase4-pack-rev3` v1 (issued 20:44:45Z) |
| Verified by | controller 20:49–20:52Z, before the W-PHASE4-1 grant (see W-PHASE4-1-GRANT-v1.md) |
| Result | **PHASE4_WINDOW_PREP_READY** — the window was then granted on the owner gate (20:52:34Z) |

## Checks
| Item | Result |
|---|---|
| Candidate | a6562049a1038e069183032671b7d35e7de37446, tree 97a44145, clean (Lane B worktree, branch phase4/p4-t1-t2 — reachable; Lane B session not needed) |
| Payload | `stage-phase4.sh --payload` → PAYLOAD_FILES=13, PAYLOAD_TREE 4ceb4e076c064c2d82d1ff64a1cb17a64839e1dad619bc9b685fb3033027e0ae |
| Pack | PHASE4-PACK.md sha256 943255fb… (rev 3 base dce3dd9f… + §17 operator note); §16–§17 published verbatim as `control/phase4-pack-rev3`, text_sha256 01161000…, readback byte-identical |
| Review | Lane E REVIEW-RESULT-PHASE4-a6562049.md c97d4ba5… REVIEW_GO, blocking none |
| Live baseline (20:44:07Z) | `.maintenance` ABSENT; `/`, `/transfer-booking/` 200; T2 OFF; TB OFF (0 routes); proxy 458 publish + catalog-hidden (expected: the Phase 3 result, not drift); control meta 0; 0 open proxy carts |
| Manifest | live vs d19a79de (the passed window's TH_POST_MANIFEST, §16.2(2)) = 0/0/0 → no declared delta needed |
| Phase 3 evidence | `~/releases/step15-eaa933fd-20261005T195706Z/evidence/phase3-P3-20261005T195819Z-ed5ef6b5` — WINDOW_RESULT=PASS, RELEASE_RESULT=PASS, PROXY_STATE=provisioned, HEALTHY ×3 |
| Shared files | 9 identical to the deployed Phase 3 stage; 2 Phase-4-newer (activate.sh, t2-off.sh — hence the operator note); 2 Phase-4-only (phase4.sh, lib-t2hold.sh) |
| #457 | 3205078ea4ef0565f1398447c5df59d8427b403b8b5cdec7f6bd182b81cc61c2 unchanged |
| Lock / writer | FREE; 0 phase3 / th-backup / WP-CLI processes |
| Backup | newest daily 20261005T014002Z OK, 5 encrypted |

## Preconditions for execution (pack §16.2) and how each was met
Owner gate + named operator (owner chat; §16.2(5)/(6) confirmed 20:50–20:52Z) · controller lock (20:52:34Z) · fresh read-only
re-capture at window start (§16.2(4), in the execute order) · outside 01:40Z ± 30 min. Connectivity: no separate 5-minute SSH
proof was run for this window (the owner did not require one); SSH is evidenced by the 20:44Z prep and is re-tested by the §16.2(4)
re-capture, where a failure is a STOP.

Sequence: `control/phase4-pack-rev3` §16.3 exactly (W0–W4, observation; R1 only on a trigger). Rollback: **t2-off.sh from the Phase 4
release dir only.** Stop conditions: W-PHASE4-1-GRANT-v1.md.
