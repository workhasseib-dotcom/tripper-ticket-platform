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

## 5. Hotfix H1 — PUBLISHED (16:19Z)

- Independent review DUX-H1-REVIEW-v1.md (commit 6491bcb): APPROVE_WITH_CONDITIONS (1 blocking H-B1 data fix, 2 medium, 6 low). Integrity:
  live page + diff == hotfix-h1.html byte-identical.
- Data preconditions written first (dashboard v532, event ctl-h1-preconditions-20261007T1617Z), production.updated_at NOT re-stamped:
  writer_rules amended — production block controller-only; lanes report via workstream production_mutation + production_mutation_at AND an
  event; workstreams.transfer.production_mutation_at = 2026-10-05T21:41:46Z (W-PHASE4-1 close); workstreams.core.production_mutation_at =
  2026-10-04T19:20:06Z (W-HOLD-1 close).
- Published page content only (sha256 235dca04c4f1a77944ee0d65ffb6b0c765ad8100a2e4c49f5dff3b53745b348c, 46,556 bytes) to the same URL —
  artifact version 8 (1791389844-7b5f); contract 0.2.66 and capability db[1 rule] carried forward unchanged. Rollback = previous content
  (22995120…7c6d).
- Verification: served page contains the reviewed content verbatim; headless Chromium at 390×844 with live data (status v532 + latest 60
  events): no red alert, T2 ON / proxy PRESENT (458) neutral chips, freshness correct, roadmap labels ROADMAP COMPLETION ESTIMATE (EN + AR),
  no source-error banner. Remaining first-screen density (amber stale list, "Live now" pick) is Phase 2 scope.
- Interim procedures (H-M1 / H-M2): a lane report during an authorized window shows red UNCLASSIFIED until Travel OS classifies it;
  lanes always write the event, not only the workstream.

## 6. DUX Phase 1 v2 — review status

DUX-PHASE1-REVIEW-v2.md: ACCEPT_WITH_CONDITIONS — 1 blocking (N1: owner card limited to Transfer / launch scope → green possible with open
owner decisions), 4 medium (N2 classified-at fallback, N3 authorized-window red, N4 path code field, N5 Arabic bidi), 5 low. Feature
Completion section meets the owner spec; mirror == registry field by field. Lane U writing DUX-PHASE1-v2.1 (delta). Phase 1 NOT passed.

## 7. DUX PHASE 1 — PASSED (16:26Z)

- Independent review DUX-PHASE1-REVIEW-v2.1.md: **PASS** — 0 blocking, 4 medium carried into Phase 2 (C1 owner item in an unknown state
  counts as open / amber; C2 report inside an open window without window_id → match to window holder, red once window_id rule adopted; C3
  structured name-free last_window {id, from, to, closed_at}, unavailable → red; C4 controller re-stamp rule), 5 low.
- C4 applied now (data rule, dashboard v534): Travel OS re-stamps production.updated_at (and, from Phase 2, production.classified_at) only
  after classifying every pending lane report; any other controller write to the production block leaves updated_at unchanged.
- Reviewer note: published H1 == reviewed file except one trailing blank line (harmless); content hash recorded in DUX-CONTROL-v1 §5.
- Owner gate sequence continues: Phase 2 implementation (Lane U, Claude Code builder) → independent implementation review → owner visual
  preview → dashboard replacement. Writer never self-approves; isolated from the Transfer runtime path.

## 8. Parallel dashboard session (information)

A separate dashboard session (session_01J3MkzYH9ySzQrvJEkBNQdD, not started by Travel OS) reported at 16:23Z that it stopped its own
Lane U writing and did not publish its parallel H1, to keep one canonical track (this one). Its documents sit on draft PR
workhasseib-dotcom/travelhub#1 (branch claude/peaceful-rubin-krcvxk), labelled as a superseded parallel draft — not part of this track.
Its six review findings were checked against the live data and v2.1 and forwarded to the Phase 2 builder as review input:
watermark tolerance; event roll-off (separate production_mutation read or controller list); reconcile workstreams.*.owner_decision_required
(8 workstreams, several stale) into the structured owner list; render-time masking of session ids / handles / e-mails / phones + DOM
privacy scan; strict event-level classified_at; feature default view by recorded state.
