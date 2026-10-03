# WordPress P0 critical path (MCC-001)

Status words keep states apart: CODE_EXISTS · TESTED · REVIEWED · CLONE_PROVEN · PRODUCTION_READY · PRODUCTION_LIVE.

| Gate | Scope | State (source) |
|---|---|---|
| WP-1 | Step15 Phase 3 tooling: O-4 read-only Production audit, local PHP runtime validation, tooling commit, unit/tooling tests, regression, freeze, fresh clone, failure drills, zero-residue proof, final independent review | CANDIDATE_V3_BUILD — P1 diagnosis PASS (HARNESS_BUG); bounded Candidate-v3 (C1–C3) from 8e364c0a authorized and delegated (WP1-CANDV3-v1); READY_FOR_PHASE_3_OWNER_GATE = NO |
| WP-2 | Step15 Phase 3 Production gate | NOT AUTHORIZED — owner gate after WP-1 |
| WP-3 | Phase 4 / Transfer Booking activation closure | NOT STARTED (T2 OFF, Transfer Booking OFF) |
| WP-4 | Woo technical-container canonical redirect | NOT STARTED |
| WP-5 | Remaining REQUIRED inquiry / security trust boundaries | inquiry LIVE (R5H2-F2 PRODUCTION PASS); remaining scope NOT RECORDED |
| WP-6 | Theme real-page QA — Firefox, WebKit, EN, AR, responsive | PENDING |
| WP-7 | Final Theme Production deployment | NOT DEPLOYED |
| WP-8 | Full WordPress regression | NOT STARTED |
| WP-9 | Production acceptance + observation | NOT STARTED |
| WP-10 | WORDPRESS FULL SYSTEM COMPLETE | — |

Owner priority (2026-10-03): P0-A Transfers = PRODUCTION COMPLETE (WP-1 → WP-3, live journey accepted end-to-end) → P0-B Travel Hub system closure (WP-4, WP-5, core surfaces) → Theme closure (WP-6, WP-7) → WP-8 → WP-9 → WP-10.

HOLD (not on the critical path): UOI-1, P14-J, Travel OS expansion, branding, optional integrations, new features, non-critical cleanup, unrelated infrastructure.
