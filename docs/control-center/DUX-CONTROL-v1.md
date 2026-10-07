# DUX — dashboard UX track control record (v1)

Recorded: 2026-10-07T15:57Z (UTC) · Controller (Travel OS). Non-critical frontend track; never touches the Transfer runtime path.
Production: NO.

## 1. Phase 1 status

| Item | State |
|---|---|
| DUX-PHASE1-v1.md (writer: Lane U, Claude Code builder — owner-approved 15:51Z) | committed ac88e13 — NOT accepted |
| DUX-PHASE1-REVIEW-v1.md (independent reviewer) | committed e3d011a — **ACCEPT_WITH_CONDITIONS, 5 blocking / 11 medium / 12 low** |
| Phase 1 passed? | **NO** — passes only after DUX-PHASE1-v2 resolves B1–B5 and an independent delta re-check confirms. No Phase 2 data writes or build before then. |

Blocking findings: B1 owner-action field duplicates existing lists, green without freshness / consistency check; B2 new top-level path_to_live /
active_now duplicate orchestration.path_to_live / parallel_now, free-text state mapping = inference; B3 PRODUCTION chip not fail-safe;
B4 ROADMAP COMPLETION ESTIMATE label missing (MVP meter reads as Transfer completion); B5 future-dated events (10-min tolerance) can become
the latest update, skew not shown.

## 2. Controller decisions for v2 (sent to Lane U 15:57Z)

1. One canonical source per answer, reusing existing paths: PATH TO LIVE = orchestration.path_to_live upgraded in place to enumerated
   states (DONE | RUNNING | READY | WAITING | BLOCKED) + note + updated_at; ACTIVE NOW = orchestration.active_now (supersedes parallel_now);
   OWNER ACTION = one structured list; green "NO OWNER ACTION REQUIRED" only when empty AND fresh AND consistent with
   open_owner_questions.transfer_open.
2. Green-line scope = Transfer / launch decisions only; long-term Travel OS items as a count link (reviewer's question B adopted as
   controller default, not sent to the owner).
3. Status labels English (writer Q2 closed — the directive gives English labels); GetLayers = visual principles only, no assets (writer Q3
   closed).
4. PRODUCTION chip fail-safe; no personal data (allow-list preview sanitisation; production_lock.last_window.authorized never rendered).
5. shadcn/ui realisation → owner question OD-DUX-SHADCN (§4); v2 describes both paths, defaults to patterns-only until answered.

## 3. Hotfix H1 — live page false alarm (owner §6)

The 15:46Z production-block correction (F3, accurate data) made the live page's existing prodMutation() logic show a red PRODUCTION
MUTATED banner with "T2 ON" — the false alarm the owner forbids. Expected until fixed; nothing is unsafe. H1 = narrow patch prepared by
Lane U: red only for production.current_unsafe_mutation or an unclassified newer production_mutation report; T2 / proxy chips neutral;
ROADMAP COMPLETION ESTIMATE label (+ Arabic); MVP meter note; future-dated stamps (> 60 s ahead) excluded from "Last data update" and
shown as clock skew. H1 is published to the live URL only after an independent review of the diff.

## 4. OWNER DECISION REQUIRED — OD-DUX-SHADCN (non-blocking for the runtime path)

- Context: you set shadcn/ui as the component foundation. The dashboard is a single-page artifact; real shadcn components need React +
  Tailwind bundled into the page (larger, slower first load); the writer proposed rebuilding shadcn's component anatomy, token names and
  accessibility patterns in plain HTML / CSS (no framework runtime).
- Decision: which realisation?
- Option A: patterns-only — shadcn anatomy / tokens / accessibility rebuilt in plain HTML / CSS; small and fast; no shadcn code shipped.
- Option B: bundled React + shadcn components inside the artifact; closest to shadcn itself; heavier page.
- Recommendation: A for the control dashboard (a read-only status page where first-load speed on mobile matters); B stays available for
  richer future apps (e.g. Ops / CRM screens).
- Impact if deferred: Phase 1 v2 proceeds with A as default; Phase 2 build waits for the answer.

OPEN OWNER QUESTIONS: OD-LARGE-VEHICLE-INFANTS, OD-DUX-SHADCN.
