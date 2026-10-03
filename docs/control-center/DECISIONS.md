# Owner decisions (immutable register)

Rules: entries are never rewritten. A changed decision is a new entry that names the entry it SUPERSEDES.
Fields: id · date · scope · status · supersedes · evidence / reason.
Only decisions verified in the Travel OS agent session are recorded here; decisions held by other sessions
(BUILDER, Theme Agent, ChatGPT) are referenced, not copied, until their text is supplied.

| ID | Date | Scope | Decision | Status | Supersedes | Evidence |
|---|---|---|---|---|---|---|
| MCC-001 | 2026-10-03 | Program | Master Control Contract: P0 = finish Travel Hub Egypt WordPress (WP-1 … WP-10); Travel OS agent = program / state / release-gate controller; Codex = implementation worker; anything not required for WordPress → BACKLOG / HOLD; no Production mutation without an explicit Owner Gate | ACTIVE | — | owner message 2026-10-03 |
| TOS-R17 | 2026-10-03 | Travel OS | Baseline split: P14-J baselined on its own (`c5a69bd`); UOI-1 separate | ACTIVE | joint P14-J + UOI-1 baseline rule | Travel OS repo `DECISIONS.md` "Review #17 decision" |
| TOS-R18 | 2026-10-03 | Travel OS / UOI-1 | UOI-1 narrowed to Text Intake baseline; one final bounded cycle; stop rule parks UOI-1 | ACTIVE, execution HOLD by MCC-001 | — | Travel OS repo `DECISIONS.md` "Review #18 decision — Text Intake baseline" |
| MCC-002 | 2026-10-03 | Program | State reconciliation: prior O-1..O-4 / php questions were stale; issue the WP-1 package without waiting; per-surface PRODUCTION_BASELINES (no global production SHA); Inquiry (R5H2-F2) separate from Theme; UTC from the runtime clock; bounded durability step for P14-J / UOI-1 only | ACTIVE | — (clarifies MCC-001) | owner message 2026-10-03 |
| STEP15-PHP | 2026-10-03 | Step15 | Smart App Control stays ON; use XAMPP PHP 8.2.12; prove path, version, extensions, CLI behaviour, clone-harness compatibility; missing capability → BLOCK with the exact requirement | ACTIVE | controller's earlier "allow php.exe" request (withdrawn) | MCC-002 §1 |
| STEP15-O1 | 2026-10-03 | Step15 Phase 3 | Woo cache clear APPROVED WITH SCOPE: only inside the synthetic control/proxy lifecycle under maintenance; clone-proven natural rebuild, no business-data drift, no persistent Woo setting change | ACTIVE | — | MCC-002 §1 |
| STEP15-O2 | 2026-10-03 | Step15 Phase 3 | BLOCK hold: contact owner via active Control Center / operator session; 10-min owner deadline; then ONLY the pre-reviewed containment path; zero residue not proven → maintenance stays ON | ACTIVE | — | MCC-002 §1 |
| STEP15-O3 | 2026-10-03 | Step15 Phase 3 | Temporary Woo overrides APPROVED, process-local only (usage tracking off; direct lookup-table writes) for exact synthetic control/proxy objects; no persistent Woo configuration mutation | ACTIVE | — | MCC-002 §1 |
| STEP15-O4 | 2026-10-03 | Step15 Phase 3 | Production READ-ONLY audit AUTHORIZED (maintenance.php fingerprint, product create/save/delete callbacks, cron scripts, active Woo webhooks, category-count consistency, cache/CDN headers, ALTERNATE_WP_CRON, health-monitor behaviour); Production writes = 0 | ACTIVE | — | MCC-002 §1 |

## Referenced, text not held here
- OD-26 … OD-33 (Travel OS repo `OPEN_QUESTIONS.md` / `DECISIONS.md`).
