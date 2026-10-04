# FINAL PHASE 3 GO PACK v1 — Step15 Phase 3 Production (G2)

Prepared by the controller 2026-10-04T19:20Z from dashboard evidence (AGENT_DIRECT rows/events of BUILDER, Lane C, Lane E)
and owner decisions. DECISION PACK ONLY — nothing executes until the owner issues explicit FINAL GO.
Verification label per item: VERIFIED-CONTROL-PLANE = controller cross-checked evidence ids/hashes on the dashboard;
REFERENCED = content held in the named file on the owner machine, summarized here, not independently read by the controller.

## 1. Candidate (VERIFIED-CONTROL-PLANE)
- Canonical candidate: 2574c7dcccdbf0ea58073ea28e7997bcdeb409f9 (V3.2 FINAL; tree 222024fa…).
- PAYLOAD_TREE 25de6b8acf55cf09819f9dcc252f3244ca3b3dcfe49ec5b903137f42b5e43f8e (30 PAYLOAD files; Lane E recomputed).
- Lineage 8e364c0a → a8da1c76 → 3578249c → 2574c7dc; non-canonical 445f4c78 / 49f9b05f / 8d9daf33 absent; Lane B/C branches
  (incl. Phase-4 candidate PAYLOAD_TREE 02c288a9) NOT in this window.

## 2. Gates passed (VERIFIED-CONTROL-PLANE)
- Acceptance cycle: 80 checks = 79 PASS + 1 CLASS 3; zero residue; ledger 34/36 exact known delta.
- Lane E REVIEW_GO 2026-10-04T14:12:15Z — REVIEW-RESULT-WP1-V32.md sha256 28c419f0…; CLASS 1 = 0; CLASS 2 = 1 (stale POST
  manifest → PG-1); CLASS 3 = 7.
- READY_FOR_PHASE_3_OWNER_GATE = YES (BUILDER, transfer row, 15:45:00Z).
- Owner HOLD conditions resolved: OD-1 CLOSED; OD-2 C1 DONE; C2 OWNER_ACCEPTED / CLOSED_FOR_CURRENT_GO_LIVE_SCOPE; PG-3
  recorded and accepted.

## 3. Proposed Production window (REFERENCED — BUILDER PHASE3-GOPACK-INPUTS.md sha256 4f75930e…)
- Primary: 2026-10-05 04:00–05:15 UTC (75-min reservation). Alternative: 2026-10-04 21:00–22:15 UTC.
- Expected maintenance-ON time ≈ 8–15 min (clone run 13 min).
- Owner chooses the slot in the FINAL GO.

## 4. PG-1 — Step15 baseline refresh limited to the reviewed inquiry delta (REFERENCED)
- Delta = exactly 5 rows: the authorized R5H2-F2 inquiry files, post-state = live inquiry 9ccc25a9… blobs
  (pg1-inquiry-delta.txt sha256 64595149…).
- Applied INSIDE the window with the reviewed manifest.sh / manifest-delta.php, verified against e43d609d…, producing the
  refreshed TH_POST_MANIFEST before the A-step. Any other drift → the A-step STOPs (local proof in BUILDER's pack).
- Nothing else in the baseline changes.

## 5. Exact ordered Production writes (REFERENCED — W0–W9 in PHASE3-GOPACK-INPUTS.md 4f75930e…)
BUILDER's pack lists W0–W9 in order, each with verification and rollback (maintenance on/off, PG-1 refresh, the synthetic
control/proxy lifecycle under STEP15-O1..O4, guarded delete, final state). The controller has the summary only, not the
row-by-row text. PRE-GO REQUIREMENT: BUILDER publishes the W0–W9 table verbatim to control/phase3-gopack-inputs-v1 (same sha
4f75930e…) so the owner's FINAL GO references the exact list. No write outside W0–W9 is permitted in the window.

## 6. People and contact (owner confirms in FINAL GO)
- Operator present for the ENTIRE window (BUILDER session attended + human operator at the machine).
- Owner reachable for the full window for STEP15-O2: on BLOCK, owner contacted; 10-minute owner deadline; then ONLY the
  pre-reviewed containment path; maintenance stays ON if zero residue is not proven.

## 7. Recovery readiness (VERIFIED-CONTROL-PLANE)
- Fresh proven-restorable backup: set 20261004T184648Z-weekly, OK, 6 artifacts + manifest + SHA256SUMS (check OK), every
  artifact encrypted to subkey 98350B1C4AF531E7 (primary 2D8721387F9721784AB452B0FBD0619C66869377); streaming restore proof
  PASS (tar_entries=4, rc 0, DECRYPTION_OKAY); private key in 2 owner-held offline copies; server private keys 0.
- 8 earlier sets UNRESTORABLE (lost key) — first restorable recovery point is 20261004T184648Z-weekly.
- Pre-window read-only check (recommended): the 01:40Z daily backup on 2026-10-05 completed OK and is encrypted to
  98350B1C4AF531E7 (it runs before the 04:00Z primary slot).
- Rollback in the window (REFERENCED, clone-proven): reviewed O-2 containment / rollback path; maintenance stays ON until a
  safe state is verified; last resort = restore from the proven backup (owner decision).
- Known limits: no off-server backup copy (NOT_BOUND); no revocation-certificate copy yet (owner follow-up).

## 8. Production lock (VERIFIED-CONTROL-PLANE)
- Now: NO_MUTATION_IN_PROGRESS (W-HOLD-1 closed 19:20:06Z after a verified completion record).
- On FINAL GO the controller sets: holder = BUILDER, window id W-PHASE3-1, scope = W0–W9 + PG-1 only, start/end = the
  chosen slot. No other lane mutates Production during the window; Lanes B/C/F stay local.

## 9. Stop conditions (any one → STOP, maintenance stays ON unless a safe state is verified, owner contacted)
1. Candidate SHA ≠ 2574c7dc or PAYLOAD_TREE ≠ 25de6b8a at the preflight.
2. PG-1 refresh result ≠ the reviewed 5-row delta, or any other manifest drift (A-step STOP).
3. Any CLASS 1 condition: data-integrity risk, unsafe/wrong delete (delete guard refusal included), secret exposure,
   rollback cannot restore a safe state, Production correctness failure, maintenance releasable into an unsafe state.
4. C4 no-CDN / host-resolution gate fails, or the REMOTE_ADDR allow-list check fails (fail closed).
5. Zero residue not proven at the end (synthetic control/proxy objects, options, cache entries).
6. Any write outside W0–W9 + PG-1, or any touch of real business data (Woo order #457, its Booking and Ops job are never
   residue).
7. Public error / health monitor failure during or after release; T2 state not as planned.
8. Operator or owner contact lost (10-minute rule cannot be honoured) → containment path, maintenance ON.
9. Window end reached without WINDOW_RESULT = PASS → containment, maintenance ON, owner decides.

## 10. Accepted risks and post-go-live mandatory work (owner decisions)
- Shared hosting account / Unix user: TEMPORARY accepted risk (C1+C2 closed for go-live).
- Mandatory post-go-live: Travel Hub own hosting account / writable boundary (C6); off-server backup copy; Hajj hardening
  + secret review (incl. residual public dev files tests/run-all.sh, .github/workflows/cd.yml, .gitignore, 2 manifests);
  regenerate + store the backup-key revocation certificate offline.
- Hajj / Umrah = separate private standalone system; https://hajj.umrah.travelhubegypt.com/ only as an external header/
  footer link; no Travel OS integration now; not a go-live blocker.

## 11. Owner FINAL GO format
"FINAL GO — Phase 3 Production — slot <UTC start–end> — operator <name/role> present for the whole window — owner
reachable — PG-1 5-row refresh authorized — W0–W9 per control/phase3-gopack-inputs-v1 (4f75930e…)"
