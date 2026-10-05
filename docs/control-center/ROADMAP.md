# WordPress P0 critical path (MCC-001)

Status words keep states apart: CODE_EXISTS · TESTED · REVIEWED · CLONE_PROVEN · PRODUCTION_READY · PRODUCTION_LIVE · PRODUCTION_ACCEPTED.

| Gate | Scope | State (source) |
|---|---|---|
| WP-1 | Step15 Phase 3 tooling: O-4 read-only Production audit, local PHP runtime validation, tooling commit, unit/tooling tests, regression, freeze, fresh clone, failure drills, zero-residue proof, final independent review | V3.2 2574c7dc acceptance cycle COMPLETE (80 = 79 PASS + 1 CLASS 3); Lane E REVIEW_GO 14:12:15Z (CLASS 1 = 0, CLASS 2 = 1 → PG-1); OWNER PHASE 3 EXECUTION PACK returned 14:16:57Z — AWAITING OWNER GATE |
| WP-2 | Step15 Phase 3 Production gate | NOT AUTHORIZED — owner gate after WP-1 |
| WP-3 | Phase 4 / Transfer Booking activation closure | NOT STARTED (T2 OFF, Transfer Booking OFF) |
| WP-4 | Woo technical-container canonical redirect | NOT STARTED |
| WP-5 | Remaining REQUIRED inquiry / security trust boundaries | inquiry LIVE (R5H2-F2 PRODUCTION PASS); remaining scope NOT RECORDED |
| WP-6 | Theme real-page QA — Firefox, WebKit, EN, AR, responsive | PENDING |
| WP-7 | Final Theme Production deployment | NOT DEPLOYED |
| WP-8 | Full WordPress regression | NOT STARTED |
| WP-9 | Production acceptance + observation | NOT STARTED |
| WP-10 | WORDPRESS FULL SYSTEM COMPLETE | — |

Go-live order (owner GO-LIVE directive, 2026-10-03) — gate mapping:
- G1 = WP-1 (engineering → READY_FOR_PHASE_3_OWNER_GATE = YES → stop for owner Production approval)
- G2 = WP-2 (Phase 3 Production → PHASE_3_PRODUCTION = PASS)
- G3 = WP-3 (Transfer Booking / Phase 4 → TRANSFERS = PRODUCTION COMPLETE, never on deployment alone)
- G4 = WP-4 + WP-5 + core surfaces (R5P-1 Production gate on its frozen candidate → TRAVEL_HUB_CORE = PRODUCTION COMPLETE)
- G5 = WP-6 + WP-7 (final Theme, separate Production gate → THEME = PRODUCTION COMPLETE)
- G6 = WP-8 + WP-9 + WP-10 (final E2E regression + observation; P0 = 0, P1 = 0; rollback valid → WORDPRESS 1.0 FULL PRODUCTION COMPLETE)
Completion is claimed only at PRODUCTION_ACCEPTED.

HOLD (not on the critical path): UOI-1, P14-J, Travel OS expansion, Tripper Ticket implementation, branding, optional integrations, new features, non-critical cleanup, unrelated infrastructure.

- 2026-10-05T01:52Z Phase 4 candidate a6562049: REVIEWED (Lane E REVIEW_GO). Not PRODUCTION_READY — gates: W-PHASE3-2 PASS, then owner Phase 4 gate.
