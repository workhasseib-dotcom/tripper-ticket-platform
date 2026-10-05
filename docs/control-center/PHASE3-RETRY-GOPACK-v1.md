# PHASE 3 RETRY — SHORT GO PACK v1 (V3.3)

Prepared by the controller 2026-10-05T00:10Z. DECISION PACK ONLY: nothing executes until the owner gives an explicit GO.
Labels: VERIFIED-CONTROL-PLANE = cross-checked on the dashboard; REFERENCED = held in a file on the owner machine, summarized here.

## 1. Candidate (VERIFIED-CONTROL-PLANE)
- V3.3 = eaa933fdfae8f0776273283d16b86e7a3cdeae9e (parent 2574c7dc, branch step15/v33-cgate). PAYLOAD_TREE a0e02f86….
- The only PAYLOAD change vs V3.2 is lib-phase3.sh (af7cbd93 → b0054eed, +155 lines: the wp-cron C-gate block + 1 dispatch
  line). The other 29 PAYLOAD files are byte-identical; 2 REHEARSAL test files were added.
- Evidence: V33_COMMITTED.txt sha256 53dcfd83…; regression 35893/35898 = V3.2 + 88, with the same 5 known failures.

## 2. Verdict (VERIFIED-CONTROL-PLANE)
- Lane E **REVIEW_GO** 2026-10-04T23:59:48Z: CLASS 1 = 0, no new CLASS 2 (REVIEW-RESULT-WP1-V33.md sha256 8a4d5788…).
- C-gate: the wp-cron early-200 is accepted only with the reviewed empty-200 pattern, 47/47 Production-pinned static facts
  and an intact .maintenance. Everything else fails closed; all negative controls are present and fail. The other gate checks
  behave byte-identically.
- Known issues (P3, convergence rule → owner known issues): KI-V33-1 the early-200 header pattern is derived from code (a
  refusal is safe; the wp-cron header dump is kept on refusal); KI-V33-2 a server-wide auto_prepend cannot be pinned;
  KI-V33-3 a dry-run label difference.
- TKT-PAY-RECOVER-1 is not caused by the Phase 3 window: it is a pre-existing commerce cron_schedules defect (P2,
  post-launch).

## 3. Window (owner chooses)
- Expected customer-visible maintenance ≈ 8–15 min, inside a 75-min reservation.
- Proposed primary: **2026-10-05 02:30–03:45 UTC**, after the 01:40Z daily backup has completed. Alternative:
  **04:00–05:15 UTC**. Any other slot the owner names works the same way.

## 4. PG-1 and W0/W1 handling (REFERENCED — PRE-GO REQUIREMENT)
- Already applied in W-PHASE3-1: PG1-LIVE-MANIFEST d19a79de…, PG1-verify PASS 5/5. The old POST manifest e43d609d is unchanged.
- BUILDER's frozen-state note says "W0 re-stage + PG-1 re-run per the retry plan". The controller has not seen that retry
  plan row by row, and Lane E's verdict does not state the PG-1 handling.
- PRE-GO REQUIREMENT: BUILDER publishes the exact retry write list (W0…Wn) and the PG-1 handling to
  control/phase3-retry-inputs-v1, stating:
  - whether W0 is re-staged for eaa933fd, which is expected because the payload changed;
  - whether PG-1 is a **verify** of d19a79de or a second refresh, with the reason. A second refresh must be idempotent and
    must reproduce exactly the reviewed 5-row delta.
- The owner GO references that list's sha256. No write outside it is allowed.

## 5. People
Operator (BUILDER, attended, plus a human at the machine) present for the whole window. Owner reachable throughout. On any
BLOCK the 10-minute owner rule applies; then ONLY the pre-reviewed containment path runs, and maintenance stays ON unless a
safe state is verified.

## 6. Recovery (VERIFIED-CONTROL-PLANE)
- Recovery point 20261004T184648Z-weekly: RESTORE_PROOF PASS, encrypted to subkey 98350B1C4AF531E7 (primary
  2D8721387F9721784AB452B0FBD0619C66869377). The private key is held in 2 owner-held offline copies; 0 private keys on the
  server.
- Pre-window check (read-only, required): the newest daily set (2026-10-05 01:40Z) completed OK and is encrypted to
  98350B1C4AF531E7. Otherwise the recovery point stays 20261004T184648Z-weekly.
- Known limits: no off-server copy (NOT_BOUND); revocation-certificate offline copy UNVERIFIED.

## 7. Production lock (VERIFIED-CONTROL-PLANE)
- Now: NO_MUTATION_IN_PROGRESS. The last window, W-PHASE3-1, closed 20:06:14Z (STOPPED_NOTHING_CHANGED).
- On GO the controller sets: holder BUILDER, window W-PHASE3-2, scope = the published retry list only, start/end = the
  chosen slot.
- Lanes B, C, D and F stay local; no other Production writes.

## 8. Stop conditions (any one → STOP; maintenance stays ON unless a safe state is verified; owner contacted)
1. Preflight SHA ≠ eaa933fd or PAYLOAD_TREE ≠ a0e02f86.
2. PG-1 result ≠ the reviewed 5-row state (d19a79de) or any other manifest drift.
3. Any C-gate fact mismatch, read error or unexpected wp-cron response (the V3.3 fail-closed path).
4. Any CLASS 1 condition: data integrity, unsafe delete, secret exposure, rollback cannot restore a safe state, maintenance
   releasable into an unsafe state.
5. Zero residue not proven at the end.
6. Any write outside the published list, or any touch of real data (order #457 + its Booking + Ops job).
7. A public health failure, or T2/TB not OFF as planned.
8. Operator/owner contact lost.
9. Window end reached without WINDOW_RESULT = PASS.

## 9. Owner GO format
"GO — Phase 3 retry V3.3 eaa933fd — slot <UTC start–end> — operator present — owner reachable — write list per
control/phase3-retry-inputs-v1 (<sha256>)". Until BUILDER publishes §4, the owner may give the GO conditionally: "GO on
publication of the retry inputs, slot …". The controller then verifies the list against this pack before setting the lock.
