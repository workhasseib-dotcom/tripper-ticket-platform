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

## Referenced, text not held here
- Transfer Step15 O-1 … O-4 (BUILDER, Phase 3 control plan) — pending owner decisions.
- OD-26 … OD-33 (Travel OS repo `OPEN_QUESTIONS.md` / `DECISIONS.md`).
