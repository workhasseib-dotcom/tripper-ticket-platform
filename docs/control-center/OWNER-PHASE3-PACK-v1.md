# OWNER PHASE 3 EXECUTION PACK v1 — Step15 Phase 3 (WP-1 → G2)

Prepared by the controller 2026-10-04T14:16Z from dashboard evidence (AGENT_DIRECT rows/events; Lane E report itself lives
on the owner machine). This is a DECISION PACK. Production is NOT authorized by it. Production writes so far: 0.

## 1. What is being approved
- Candidate V3.2 = 2574c7dcccdbf0ea58073ea28e7997bcdeb409f9 (tree 222024fa…), FINAL candidate under "STOP THE LOOP".
- PAYLOAD (what runs/installs on Production during Phase 3) frozen as PAYLOAD_TREE
  25de6b8acf55cf09819f9dcc252f3244ca3b3dcfe49ec5b903137f42b5e43f8e over 30 files (Lane E recomputed it).
- Lineage: 8e364c0a (canonical) → a8da1c76 (C1–C4) → 3578249c (F1–F2, rehearsal only) → 2574c7dc (V3.2 delete guard).
  Non-canonical 445f4c78 / 49f9b05f / 8d9daf33 absent (Lane E verified). Lane B/C branches are NOT in this lineage.
- Phase 3 Production procedure = the reviewed Step15 Phase 3 synthetic control/proxy lifecycle under maintenance, with
  STEP15-O1..O4 in force (Woo cache clear only inside the synthetic lifecycle; O-2 BLOCK hold: owner contact, 10-min
  deadline, then only the pre-reviewed containment path, maintenance stays ON if zero residue is not proven;
  process-local Woo overrides only; no persistent Woo config change).

## 2. Evidence summary
- One acceptance cycle on a fresh clone: 80 checks = 79 PASS + 1 CLASS 3 (P0–P3 43 = 42 + 1; P4–P6 37/37).
- Zero residue; ledger Production 34 / clone 36 = exact known delta at 4 checkpoints; P0–P3 evidence immutable across the
  split run (526/526 + 1138/1138).
- Lane E (fresh independent reviewer) REVIEW_GO at 14:12:15Z — report REVIEW-RESULT-WP1-V32.md sha256 28c419f0….
  Verified: every hunk in scope (C1–C4 / F1–F2 / V3.2), no H3/H4, REMOTE_ADDR allow-list unchanged, monitor path identical,
  V3.2 guard safe, only delete fully guarded (order #457 cannot match), no Phase-3 wp-config write, secret scan 0,
  split run valid, independent tooling-unit 523/523.

## 3. Findings for the owner
- CLASS 1 (release blockers): 0.
- CLASS 2 (safe fail-closed limitation): 1 — stale Step15 POST manifest vs the authorized R5H2-F2 inquiry files: the
  Phase-3 A-step STOPs fail-closed (phase3.sh:99-100), no auto-refresh. Recovery = PG-1 below.
- CLASS 3 (harness/evidence, no Production runtime impact): 7 — watchdog test timing (Phase 3 never uses s15_watchdog;
  watchdog behaved correctly); freeze interrupted → r2 FREEZE_PASS; P3 discovery-fails drill ordering; clone console-close
  at read-only A-step; evidence accounting; ext-monitor URL list non-atomic mv (rehearsal only); scheduled-task wording +
  deletion not recorded.
- CLASS 4: backlog after go-live.

## 4. Pre-gate items (must be done before the A-step on Production)
- PG-1 Reviewed Step15 POST-manifest refresh covering the authorized R5H2-F2 inquiry files (and nothing else). This is a
  Production baseline write → it needs your explicit authorization inside the window, executed and verified before the
  A-step. Without it the A-step STOPs by design.
- PG-2 Production window: you authorize ONE window; the controller then sets production_lock (holder BUILDER, window id,
  start/end) — no other lane touches Production during it (Lane B clone work is local only).
- PG-3 Record the deletion of the temporary scheduled task 'TravelHub-S15P3-v32-2574c7dc-P4P6-resume' (Lane E saw it
  absent at 13:58:25Z; deletion not yet recorded).
- Standing: real Woo order #457 (EUR 660 COD) + its Booking + Ops job are business data, never residue.

## 5. Open owner items (status)
- OD-1 (P0) S0 offline restore key custody — OPEN (recorded key folder holds 0 files).
- OD-2 (P0) host-level exposure (shared Unix user with the hajj national-ID app; public source zip; 0644 DB dumps) — OPEN.
  Neither is listed as a Phase-3 pre-gate in the reviewed package; they are Production-security items you may want to
  answer before or with the window. OD-3 (#457 real/test) does not change Phase 3 handling (never residue either way).

## 6. Your decision
- GO: authorize the Phase 3 Production window (date/time UTC, operator present for O-2's 10-min contact) + PG-1 refresh.
- or HOLD: name the condition (e.g. OD-1/OD-2 first).
Nothing executes until you answer. BUILDER writes READY_FOR_PHASE_3_OWNER_GATE = YES (Lane E's assessment: YES).
