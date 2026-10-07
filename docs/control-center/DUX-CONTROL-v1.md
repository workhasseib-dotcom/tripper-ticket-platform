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

## 9. DUX Phase 2 — implementation review (16:59Z)

- DUX-PHASE2-REVIEW-v1.md: **GO_WITH_CONDITIONS — 2 blocking, 8 medium, 7 low.** Page GO (harness reproduced 52/52 / 97/97; mutation
  probes caught; fail-safe everywhere; db where() valid under contract 0.2.66, real-store read: 22 flagged events, newest 2026-10-05T21:39Z;
  failure → amber REPORTS UNVERIFIED). Data-write list must be corrected before Travel OS writes it.
- B1: SEC-1 is OPEN (owner authorization of the read-only order not granted) — not excludable. B2: register rows D-AGREE, DEP-CLASS-1,
  DEP-CLASS-LANE, CHILD-SEATS, D-MARSA lacked closure rows → closure rows added with sources (register, 16:59Z); D-AGREE stays OPEN.
  Controller error acknowledged: the "OPEN OWNER QUESTIONS: none" lines since 16:23Z omitted SEC-1-ORDER and D-AGREE.
- Medium: M1 null not "UNKNOWN:" strings; M2 operator names (writer rule: operators by role; last_window.authorized name-free; 13 historical
  events keep their text as evidence on the owner-private dashboard — controller determination, owner may object); M3 rollback = live
  content hash 30585165…2fa0 recorded at replacement time; M4 production.history full window list; M5 OD-7 closure row (added); M6
  active_now regenerated at write time; M7 owner GitHub handle masked in the preview snapshot; M8 tiers — critical: transfer, booking,
  phase4; supporting: geo, review, control_sync, core; archived: the rest.
- Next: builder produces data-writes-v2 + snapshot fix → reviewer delta check → Travel OS writes → owner private preview → replacement.

### OWNER DECISION REQUIRED — SEC-1-ORDER (non-blocking now; blocks PUBLIC ON)
- Context: you approved a SEC-1 read-only security review before Public Booking ON (Q-T1). The order text is drafted (SEC-1-READONLY-
  REVIEW-ORDER-v1, f4cd814): read-only check of upload_files for subscriber / customer, account exposure, upload reachability, existing
  media, business dependency → verdict + recommended owner-gated fix. Never sent.
- Option A: authorize sending it now to the read-only lane (no changes, counts only, no personal data).
- Option B: hold until closer to Public Booking ON.
- Recommendation: A — read-only, and a launch-blocking finding is better found early.
- Impact if deferred: none now; PUBLIC ON stays blocked on it.

### OWNER DECISION REQUIRED — D-AGREE (non-blocking now; before W-RATES)
- Context: the Lane F pack proposed importing 10 R3 rate keys where R3 and live agree on RMF ↔ post 74 (63↔74). Since OD-MARSA-74, post 74
  is legacy / ambiguous and must fail closed for new automatic bookings; importing priced 63↔74 rows would contradict that.
- Option A: close D-AGREE as superseded by OD-MARSA-74 — do not import the 63↔74 keys (Marsa priced only via North / South).
- Option B: import them anyway (post 74 would auto-price again).
- Recommendation: A.
- Impact if deferred: none before W-RATES; G3 S3 does not import them.

OPEN OWNER QUESTIONS: SEC-1-ORDER, D-AGREE.

## 10. Data-writes v2 executed + owner preview published (17:21Z)

- **Write (W1–W5).** Precondition re-run at write time: 22 production reports, newest 2026-10-05T21:39:32Z (≥ 120 s before WRITE_TIME).
  One atomic batch at 17:15:18Z, pinned to v541 → **v542**, merge only, plus event `ctl-dux-p2-datawrites-20261007T171518Z`.
  Payload: `dux/phase2/data-writes-v2-executed-v542.json` (sha256 56cfd27a…).
  - owner_decisions: 22 items (2 OPEN), with options + recommendation A for both OPEN items. SEC-1-ORDER rec. A is taken from §9;
    nothing invented. D-MAP is excluded.
  - active_now: 6 rows, generated at write time. Path codes re-derived: A1 DONE · PI RUNNING (Lane E, 17:12Z) · REGION-S1 / A2 / A3 /
    Seats WAITING · W-RUNTIME BLOCKED · W-RATES / G4 SHADOW / PUBLIC ON WAITING.
  - production: classified_at = safety_as_of = updated_at = 17:15:18Z; SAFE; history has 7 entries.
  - production_lock.last_window.authorized is name-free. writer_rules gained the OPERATOR IDENTITY rule.
  - tiers set on 17 workstreams.
  - transfer / booking / phase4 re-confirmed against the work items, with stale_after_minutes 360. review fixed: Lane E RUNNING PI;
    production_mutation false.
  - production_mutation_at pins kept: transfer 2026-10-05T21:41:46Z, core 2026-10-04T19:20:06Z (read back).
- **Fix v543 (17:17:08Z).** The page renders `options` as strings. The first write used objects and showed "[object Object]"; the
  options are now "A: …" / "B: …" strings. owner_decisions_as_of was re-stamped last (`data-writes-v2-fix-v543.json`, 061a7b59…).
- **Read-back.** v543 rebuilt with build_snapshot_v2 (82 events, 45 features, PII 0). Render: PRODUCTION SAFE (P6) · T2 ON;
  CONTROL SYNC HEALTHY (C2); NEXT GATE PI; NEEDS YOUR DECISION (2) with D-AGREE before SEC-1-ORDER; history lists all 7.
  Full harness 59/59 cases, 117/117 checks.
- **Owner preview (build §6).** Separate private artifact https://claude.ai/artifact/QExYYAkewJxnQzDggfCxrq. It is index.html (f43368e0…)
  plus an inline replay stub (`dux/phase2/build_preview.py`).
  - It declares no capabilities; the only outside request is Google Fonts.
  - Scenarios `#normal` (live v543), `#owner`, `#unsafe`, `#window`, `#degraded`, `#unreachable`, `#skew`. Every embedded string is
    handle-masked; preview PII scan 0; headless check: 8 renders, 0 errors, no horizontal scroll.
- **Next.** Owner reviews the preview. If the owner says OK, the live page is replaced per build §7: rollback sha256 read from the live
  page at that time; capabilities carried forward. Changes → new build + review delta. The live page (H1) stays until then.

OPEN OWNER QUESTIONS: SEC-1-ORDER, D-AGREE, DUX-PREVIEW (visual OK for replacement).

## 11. Owner visual review → narrow fix → conditional approval (17:48Z–18:06Z)

- Owner visual review (OWNER-DUX-VISUAL-REVIEW-v1.md): architecture APPROVED; one required fix + one polish. Applied (752131a4…).
- Independent delta review (DUX-PHASE2-DELTA-REVIEW-v1.md): **PASS**, 0 blocking, 1 medium (M1: owner line stayed green with Public
  Booking ON · NOT AUTHORIZED), 3 low (L1 stale-critical / skew keep D6 green; L2 desktop table column; L3 O0/O2 wording) — L1–L3 not
  applied (owner did not ask). M1 applied as a one-line delta (`|| r.book.tone === 'crit'`) → 90d566f1…; harness 67/67, 129/129; sent
  back to the same reviewer for an addendum before publish.
- Owner conditional approval (OWNER-DECISIONS-PI-INTERIM-OPS-DUX-v1.md §3): close DUX-PREVIEW as APPROVED only with delta PASS, 0
  blocking, current-data smoke PASS, owner decisions reconciled, rollback recorded; then publish → verify live data contract →
  post-publish independent smoke check.
- Rollback reference (read 18:05Z, immediately before replacement): live version `1791389844-7b5f`, content 47,108 bytes, sha256
  `6cfa4f5df87c08060d8cdc47c249db5f28fadfb48dd06590631919d7e0d4124d`, copy committed at `dux/rollback/live-1791389844-7b5f.html`.
  Note: the 17:21Z-era record said 46,557 B / 30585165… for the same version id; today's read through the artifact read action
  returns 47,108 B. The rollback uses exactly today's read copy.

## 12. Replacement published (18:09Z)

- Conditions met (owner §3): delta review PASS + M1 addendum PASS (0 blocking); current-data smoke v551 68/68 (owner card = DUX-PREVIEW
  only, then closed); owner decisions reconciled (open: none; D-MAP excluded); rollback recorded.
- **Correction of §11's rollback note:** the artifact read returns the platform skeleton around the content. Content-only rollback =
  `235dca04c4f1a77944ee0d65ffb6b0c765ad8100a2e4c49f5dff3b53745b348c` (46,556 B, = the reviewed H1 file) — committed as
  `dux/rollback/live-1791389844-7b5f.content.html`; the wrapped copy was removed (republishing it would double-wrap).
- Published `index.html` 90d566f1… to https://claude.ai/artifact/N7LJatAD4ohJNrvubti27y → version `1791396569-33df`; contract 0.2.66 and
  capabilities `db` (read view / write owner) carried forward. Read-back: content byte-identical to 90d566f1….
- Post-publish independent smoke check: running (appended to DUX-PHASE2-DELTA-REVIEW-v1.md). Rollback triggers: any chip / field
  mismatch, feature rows ≠ 45, unexplained red, roadmap % ≠ H1.

## 13. Post-publish smoke PASS + register reconciliation (18:14Z)

- Independent post-publish smoke (DUX-PHASE2-DELTA-REVIEW-v1.md, addendum): **PASS, no rollback trigger** — live content byte-identical
  to 90d566f1; declaration unchanged; Production / Public booking / sync / freshness / next gate match their fields; 45 feature rows;
  no red; roadmap 4 % / 8 % / P0 95 % equal to H1; privacy clean; no horizontal scroll.
- Finding (data, not page): owner card amber "OWNER ITEMS UNRECONCILED · D-AGREE · SEC-1-ORDER" because
  `open_owner_questions.transfer_open` still listed both after they closed at 17:25Z (controller data gap — the fail-safe worked as
  designed). Fixed at 18:14:50Z (v554): both moved to `closed_latest` (+ PI-INTERIM-OPS, DUX-PREVIEW), count 1 (D-MAP, excluded),
  register sha refreshed. Re-render on v554: O4 green "NO OWNER DECISION REQUIRED", P6 / C2 / D6 / B3, next gate REGION-S1.
- DUX Phase 2 is the live dashboard (1791396569-33df). Rollback reference kept: 235dca04 (previous 1791389844-7b5f).
- Writer rule added for the controller: closing an owner decision updates BOTH `orchestration.owner_decisions` and
  `open_owner_questions` (transfer_open / closed_latest / count) in the same write.
