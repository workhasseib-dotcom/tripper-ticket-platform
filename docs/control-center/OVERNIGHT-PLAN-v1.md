# OVERNIGHT-PLAN-v1 — safe local / read-only progress while the owner is away (owner direct)

Authority: OWNER DIRECT — "OVERNIGHT EXECUTION PLAN — OWNER AVAILABILITY HOLD IS ACTIVE" (chat, received 2026-10-05T04:27Z).
OWNER-AVAILABILITY-HOLD-v1 stays in force and unchanged: no Production mutation, no Production lock, no maintenance mode, no
W0 / W2–W9, no Production deployment, no Production window request while the owner is away. Production writes 0.

## 1. BUILDER — Phase 3 next-window preparation (read-only / local only; no lock request)
A. Full WEEKLY checksum verification READ-ONLY outside any window. Archive evidence for: weekly set identity · current approved
   key (98350B1C4AF531E7) · 6/6 weekly artifacts · code archive present · checksum result · existing restore-proof reference.
B. Re-verify the newest DAILY set: 5/5 encrypted artifacts · current key · checksums PASS · result OK.
C. Freeze the exact next-window R0: uses the completed weekly evidence; does NOT repeat the large weekly checksum; only approved
   short checks; a timeout for every step; an estimated total runtime; no ad-hoc diagnostics or extra checks.
D. Validate all next-window scripts locally / read-only.
Report `PHASE3-NEXT-WINDOW-READY = YES | NO` with: weekly checksum result · daily result · exact frozen R0 steps · expected R0
duration · the exact remaining condition that requires owner / human-operator presence. Then STOP.

## 2. Lane C — architecture / re-scope evidence (no code; 8fb22f70 unchanged)
Post D-A, D-B, D-C, D-D, R-1 and SEQ WORD FOR WORD with its recommendation. The controller then classifies each as
ENGINEERING_DECISION / EVIDENCE_REQUIRED / OWNER_DECISION (agent-answerable items never go to the owner). Complete the
dependency/order analysis from PB-RESCOPE-FILES (3b4803c6): exact successor candidates · exact T1/runtime files · contracts
successor 1.0.7 (verified from git) · the Phase 4 dependency through the step15.php hashes · the permit propagation path ·
migration isolation / #457 protection · the canonical non-Arrival booster pricing path · the exact deployment sequence after
Phase 4. No implementation. Optional: Codex READ-ONLY architecture review after the report; Codex writes no code.

## 3. Lane F — pricing / geo data (local / read-only)
Regenerate with all approved owner rules: THE_AllPrices_v2 = SELLING BASE · EUR · public = raw selling base × 1.05 · composite:
sum raw approved components → +5% once → round up once · INTER_ZONE_REVERSE = EXPLICIT_RULE_ONLY · no invented prices ·
missing / unapproved = unresolved commercial-data state · Jaz Aquaviva HOLD unless evidence resolves it unambiguously ·
workbook/source-cell provenance · raw totals · operating-rule overrides recorded · Red Sea operating-zone evidence classified ·
the region evidence required by the permit model added / resolved · Comfort = COMMERCIAL_DATA_GAP unless a new approved source
is found. When the candidate is finished: Lane E READ-ONLY pricing-data review. No deployment.

## 4. C2 — permit / passport evidence (evidence task first)
No new checkout PII fields. Document the existing workflow: lead-traveller passport number · secure/encrypted DocumentVault
handling · Ops pending behaviour when unavailable. Determine from existing operational evidence exactly what permit processing
requires. Return `PERMIT_DATA_REQUIRED = [exact evidenced fields]` and `COLLECTION_POINT_RECOMMENDATION = checkout | secure
post-booking Ops flow | other`. C2 goes back to the owner only if a genuine business choice remains. Passport data never in
normal Woo notes or plain emails. (Executor: Lane C, read-only.)

## 5. Phase 4
Stays REVIEWED, candidate a6562049, unchanged; no unnecessary engineering re-runs. The controller prepares the sequencing
record only: Phase 4 executes before the future runtime successor, because step15.php pins the current T1/runtime hashes.

## 6. Theme (only if higher-priority work is finished and the machine is idle)
Remaining LOCAL theme QA / freeze only. No redesign, no Production deployment, no performance-expansion scope. Heavy browser QA
runs alone.

## 7. Resource control
Heavy jobs SERIALIZED: never overlap regressions, clones, browser QA, large checksum work or several heavy lane jobs (the
earlier OOM is an established machine-capacity constraint). Qwen: no coding tonight (default: not used). Codex: read-only
review only.
Serial order for heavy jobs: (1) BUILDER weekly checksum → (2) Lane F regeneration → (3) Lane E pricing review → (4) theme
browser QA. Light read-only work (Lane C report text, C2 evidence, controller records) may run alongside.

## 8. Morning handoff
Before the owner returns, the controller produces ONE concise MORNING-HANDOFF:
- **Phase 3:** weekly result, daily status, PHASE3-NEXT-WINDOW-READY, frozen R0 duration, the next action requiring the owner.
- **Public Booking:** D-A…SEQ classification, remaining architecture blockers, successor/deployment order, genuine owner
  decisions only.
- **Pricing:** progress, Comfort, Jaz, Lane E result.
- **Permit data:** evidenced fields and the recommended secure collection point.
- **Phase 4:** confirm REVIEWED / unchanged.
- **Theme:** status.
- **System:** remaining critical path, with no repeated or stale questions.

Then STOP and wait. No Production window opens automatically when the owner returns: it needs an explicit owner slot + a named
operator confirmation.
