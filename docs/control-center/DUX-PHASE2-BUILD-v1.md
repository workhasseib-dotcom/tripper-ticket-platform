# DUX Phase 2 — implementation build (v1)

**What this is.** The Phase 2 implementation of the DUX dashboard successor. It is a build only. It needs an independent implementation review, then the owner's visual preview, and only then can it replace the live page.

| Item | Detail |
|---|---|
| Writer | Lane U (approved builder). The writer does not self-approve. |
| Specification | `DUX-PHASE1-v2.md` as amended by `DUX-PHASE1-v2.1.md` (Phase 1 PASSED, `DUX-PHASE1-REVIEW-v2.1.md`, commit 1850965), plus carried items C1–C3, plus the six Phase 2 review inputs relayed by the controller (§3). |
| Owner decisions applied | OD-DUX-SHADCN = A; SYSTEM FEATURE COMPLETION (16:00Z §3); OD-FEATURE-PCT-METHOD (16:23Z) |
| Data the build was checked against (read-only) | `status/current` v534 (16:24Z), the latest 60 events, 45 `features` documents (registry v2, commit 7144b17), `phases`, `waiting`, `log` and `board/summary` |
| What did not happen | Nothing was published (no live page, no preview). No database writes. No git. Nothing touches the Transfer runtime path. |

**Owner gate sequence (unchanged):** implementation (this document) → independent implementation review → owner visual preview → dashboard replacement.

---

## 1. Deliverables

All build files are in the scratchpad (`$S = /tmp/claude-0/-home-user-travelhub/6a3b1e52-03e1-5c21-9acd-cc9eb43ad73f/scratchpad/dux/phase2`).

| # | Deliverable | Path | Notes |
|---|---|---|---|
| 1 | Page content (content only, no platform shell, same form as H1) | `$S/index.html` | 88,776 bytes, sha256 `f43368e08c5b99f52b1ad51e1b3d4b11f3944dd8bbe7d6dffd77ffe7fb3d1171`. No `<script src>`; the only external request is the Google Fonts stylesheet (IBM Plex). |
| 2 | Test harness (Playwright 1.56.1 + `/opt/pw-browsers` Chromium) | `$S/test/harness.js` | Results: `$S/test/out/SUMMARY.md` and `results.json`; 15 screenshots in `$S/test/out/*.png` |
| 2a | Fixtures (39) | `$S/fixtures/*.json`, built by `$S/tools/make_fixtures.py` | Every fixture comes from the allow-listed snapshot |
| 3 | Travel OS data-write list | §5 below, plus machine form `$S/data-writes.json` (sha256 `9c41e3a3…affd8`) | Values from v534 data. `WRITE_TIME` = the time of the controller batch. Unknown values are marked `UNKNOWN`. |
| 4 | Preview snapshot (allow-listed, no personal data) and plan | `$S/fixtures/snapshot-v534.json` (sha256 `f27ea67d…949f`), built by `$S/tools/build_snapshot.py`; plan in §6 | The builder exits non-zero on any PII hit. It reported 0 hits. |
| 5 | Rollback plan | §7 | none |

**Test result: 52 / 52 cases pass, 97 / 97 checks pass** (§4).

---

## 2. What was built (spec trace)

**Architecture (OD-DUX-SHADCN = A).**

- One content-only HTML page, plain HTML/CSS/JS, the same model as the live page. No React, no Tailwind, no third-party scripts.
- shadcn/ui is a reference only (Card, Badge, Alert, Collapsible/Accordion, Toggle Group, Table, Progress anatomy), using semantic tokens (`--background`, `--foreground`, `--card`, `--muted`, `--border`, `--ring`, state pairs).
- Colours are tokens on `:root`, with a guarded dark block and `[data-theme="dark"]`. The body has an explicit background.
- All text is set via `textContent`, after masking (§3, input 4). No `innerHTML` is built from data.

**Reads.** All reads are read-only and use the same `window.claude.use('db')` API as H1.

| Read | Cadence | Notes |
|---|---|---|
| `status/current` | 10 s | as H1 |
| events, ordered by `at` desc, limit 60 | 10 s | as H1 |
| **new:** `status/current/events` `.where('production_mutation','==',true).limit(500)` | 10 s | Input 2. `where` is part of the db contract 0.2.66 (`db.d.ts`, Query.where). |
| `phases`, `board/summary`, `waiting`, `log` | 60 s | as H1 |
| **new:** `features` ordered by `order` | 60 s | none |

There are no writes and no new capabilities. The page needs only the existing `db` grant.

**Sections, in the owner 15:51Z §8 order:**

| # | Section | Behaviour |
|---|---|---|
| 0 | Header | "Travel OS · LIVE CONTROL"; **Last data update** (newest non-future write; the source is in a tooltip and in Technical details); **Last UI refresh**; CLOCK SKEW tag; Refresh button (44 px). |
| 1 | Compact status | 2 × 2 cards (4 across at ≥ 720 px): **PRODUCTION · PUBLIC BOOKING · CONTROL SYNC · DATA FRESHNESS**. The PRODUCTION alert sits inside this block (`role="alert"`, only for P1/P2). An in-window report list appears below it when relevant. The unreachable line appears when relevant. Then **NEXT GATE TO LIVE**. |
| 2 | Owner action | O0–O4 per v2.1 §3.4, with C1 and input 3 (§3) |
| 3 | ACTIVE NOW (n) | `orchestration.active_now`, up to 6 rows. Otherwise the `parallel_now` fallback, tagged NOT STRUCTURED. |
| 4 | PATH TO LIVE | `path_to_live[].code` drives colour and the next gate. `state` text is shown as the note. With no codes the chain reads NOT STRUCTURED and no next gate is guessed. Every pill is ≥ 44 px with `aria-expanded`. |
| 4a | **SYSTEM FEATURE COMPLETION** · `نسبة اكتمال مكونات النظام` | See the feature rules below |
| 5 | Collapsibles | **Warnings · Stale workstreams · All workstreams · Evidence** (with "Production history (known / completed)") **· History** (events plus control-sync history) **· Roadmap · Technical details** |

**SYSTEM FEATURE COMPLETION rules:**

- It shows CURRENT `progress_pct` (mirrored `current_pct`; a mismatch is tagged), with BASELINE % kept.
- `state` is shown separately from the % and is never inferred from it. `null` shows **NOT RECORDED**; a value outside the vocabulary shows STATE UNKNOWN.
- The history drill-down shows `at · from → to (delta) · evidence_type · reason · ref`. Non-% entries carry `field`.
- A null % shows **NOT BASELINED**. An invalid value shows VALUE INVALID. Other display-only checks: UNTRACED CHANGE, DELTA MISMATCH, MIRROR INCOMPLETE, UNGROUPED.
- There is no computed total.
- Bars are neutral-coloured, and visually distinct from the roadmap bars.
- Filter chips: ALL plus the 9 registry groups, with counts the UI makes itself.
- Default view: `critical_path` OR `state` ∈ {BUILDING, FROZEN, REVIEW} (input 6) OR the optional `current`, which gives 24 modules today. "Show all features (45)" shows the rest.
- Mobile shows `<details>` cards. At ≥ 900 px a sortable (`aria-sort`), filterable table appears.

**Roadmap.**

- It is the H1 roadmap logic, unchanged, in an RTL `lang="ar"` collapsible.
- Labels: **ROADMAP COMPLETION ESTIMATE** (EN + AR), the MVP meter marked "NOT TRANSFER READINESS", and the weighted-weeks footnote.
- The summary carries `مستني منك (7) · parked owner items (7)`.

**Arabic bidi (N5).** Text containing Arabic script gets `dir="rtl" lang="ar"`; other text gets `dir="ltr"`. This applies to `baseline_status`, `status_summary`, owner texts and workstream texts.

**Carried review items.**

| ID | Implementation | Test |
|---|---|---|
| C1 | D = owner items whose state is not CLOSED or PARKED, so an unknown state counts as open and the card shows a `STATE …` tag. A non-array `owner_decisions` is treated as absent (O0). | `owner-bad-state`, `owner-nonarray` |
| C2 | A report inside an open window without `window_id` matches only the window's `workstream`, and only until `production_lock.window_id_rule_adopted === true`. After adoption a missing `window_id` is red. | `window-foreign-lane`, `window-holder-no-id`, `window-no-id-adopted` |
| C3 | Closed-window bounds come only from structured `last_window.{id, from, to, closed_at}` (or an expired `authorized_window`). Without bounds, there is no grace and the result is P2 red. `last_window.authorized` and `.holder` are never read. | `window-closed-grace`, `window-closed-late`, `window-closed-no-bounds` |
| C4 | Data rule, already applied by Travel OS at v534. Nothing in the UI. | none |

**Review lows (v2.1 review).**

| ID | Implementation |
|---|---|
| L1 | An unknown register section contributes its keys (or its `ids`) as open ids, which is fail-safe. |
| L2 | A future-dated `classified_at` counts as missing. |
| L3 | Script rule kept, with a 320 px check. |
| L4 | Not applicable (an H1 record). |
| L5 | Counts are never read. |

---

## 3. Phase 2 review inputs 1–6

| # | Input | Disposition | Where / test |
|---|---|---|---|
| 1 | Watermark race | **Implemented.** A report counts as classified only if `report_at ≤ classified_at − 120 s`, or if it carries a valid event-level `classified_at`. Proposed writer rule for Travel OS: **never advance `production.classified_at` past an unclassified `production_mutation` event, and set it ≥ 120 s after the newest report it classifies** (or stamp event-level `classified_at`). Not covered by v2.1, which treated equality as classified; this is new. | `decideProduction()`; `watermark-race` |
| 2 | Roll-off / events without `at` | **Implemented: a separate query** (`where('production_mutation','==',true)`). The controller list `production.unclassified_reports[]` was rejected because it depends on the controller noticing the report, while the query catches lane-written reports independently. If the query fails, PRODUCTION shows amber **REPORTS UNVERIFIED** and is never SAFE. Not covered by v2.1; new. | `readLive()`; `rolloff-unclassified`, `report-no-at`, `pm-query-fail` |
| 3 | Third owner source (`workstreams.*.owner_decision_required`) | **Implemented.** Every entry (30 entries on 8 workstreams at v534) must be accounted for **by exact text** in `ws_refs[]` of an `owner_decisions` item (any state) or of an `owner_decisions_excluded` entry. Otherwise O3 amber. All 30 are classified in §5 (CLOSED with ref, or PARKED with reason); none is UNKNOWN. Extends v2.1 §3.4. | `decideOwner()`; `owner-ws-unref`, `target` |
| 4 | Privacy on render | **Implemented.** Every rendered string is masked: `session_*`, e-mail addresses, `github.com/<user>` profile URLs (not repo URLs), `@handles`, phone numbers. Repo paths and branch names stay (e.g. `workhasseib-dotcom/travelhub`, `transfer/permit-interim-pi`). The harness runs a DOM privacy scan with every `<details>` open. v2.1 covered only the allow-list; this is new. | `mask()`; `privacy`, `live-v534` scan |
| 5 | Event-level `classified_at` | **Implemented.** It must be a valid, non-future ISO timestamp; anything else counts as unclassified. It is controller-only (writer rule, §5). | `event-classified`, `event-classified-future` |
| 6 | Feature default view | **Implemented:** `critical_path` OR recorded `state` ∈ {BUILDING, FROZEN, REVIEW}, plus the optional `current` flag (v2.1 N9, kept). There is no RUNNING. | `featFocus()`; features default-view test (24 modules) |

---

## 4. Test results (harness, fixed clock 2026-10-07T16:40:00Z)

**52 / 52 cases, 97 / 97 checks PASS.** The full table is in `$S/test/out/SUMMARY.md`.

| Area | Cases (all PASS) |
|---|---|
| Today's data v534, before the Travel OS writes | P2 red **UNCLASSIFIED — CHECK** (because `classified_at` is not written, there is no fallback, and the transfer/core reports cannot be classified); owner **O0 NOT RECORDED**; path NOT STRUCTURED; Active fallback; sync HEALTHY; booking OFF / NOT AUTHORIZED. **This is why the successor must not replace the page before step 1 (§5) is written.** |
| After the data-write list (`target`) | **P6 SAFE** (T2 ON printed), no red, **O4 NO OWNER ACTION REQUIRED** (all register ids and all 30 workstream items accounted), next gate **PI**, ACTIVE NOW (6), DATA FRESHNESS LIVE, no third-party scripts |
| First viewport, 375 × 560 | Target: status + next gate + owner + ≥ 3 Active rows above the fold, and features start below the fold. Two owner items (worst case): owner card + ≥ 3 Active rows above the fold. |
| Owner action | present (blocking first) · stale O2 · unknown register section O3 · untracked workstream item O3 · unknown state C1 · non-array C1 |
| Database | unreachable (×3, D3 + LAST KNOWN, no Production alert) · retrying D4 · revoked D2 · signed out D1 · report query failure P1d |
| Freshness / sync | critical stale (subtext + Warnings, archived not counted) · DEGRADED · local-only guard · stale HEALTHY (C3) · clock skew (header tag, both readings, row tagged, `in the future (+Ns)`) |
| Production | unsafe P1 (`role=alert`) · unclassified P2 · watermark race · event-level `classified_at` valid / future · roll-off old / unclassified · report without `at` · window matching P1b · mismatch · foreign lane C2 · holder without id C2 · adopted C2 · idle window P3 · closed grace P1c · closed late · closed without bounds C3 · conflict P4 |
| Path | codes, next gate, NOT STRUCTURED |
| Features | default view (24), 75 / 50 / 70 % with baselines 60 / 45 / 68, history `60 → 75 (+15)` + evidence type, NOT RECORDED state, 10 chips with counts, TRANSFER filter (8), show-all (45), NOT BASELINED / VALUE INVALID / UNTRACED / DELTA MISMATCH, MIRROR INCOMPLETE, desktop table (45 rows) |
| Bidi / roadmap / layout | Latin-first Arabic text renders RTL, English renders LTR · roadmap EN + AR labels, RTL, summary counts · 320 px with no horizontal scroll (light and dark) · dark 375 |
| Privacy | masked DOM scan clean, repo path and branch kept · today's data scan clean (no operator name, no session ids) |

**Screenshots** (`$S/test/out/`):

`live-v534-375`, `target-375`, `target-375-dark`, `target-320`, `owner-320-dark`, `owner-present-375`, `fold-375x560-target`, `fold-375x560-owner`, `unsafe-375`, `window-open-375`, `skew-375`, `unreachable-375`, `features-375`, `roadmap-375`, `desktop-1280` (full page).

The harness blocks Google Fonts, so the screenshots use the fallback font stack.

**Harness limits (for the reviewer)**

- The db stub reproduces the contract's documented API shape and ordering (documents missing the order field sort last), not the real service.
- The clock is fixed by overriding `Date`.
- Screen-reader checks (VoiceOver, TalkBack), 200 % zoom and iOS Dynamic Type are **not automated**. They remain for the implementation review and the owner preview (v2 §8.2).

---

## 5. Travel OS DATA-WRITE LIST

Rules for the batch:

- One controller batch on `status/current`, pinned with `if_version`.
- Every value is additive. No existing field changes meaning; `path_to_live[].state` stays as is.
- `WRITE_TIME` is the batch time (UTC, `date -u`).
- The exact JSON for every item is in `$S/data-writes.json`.

**When to write.**

- **Before the owner preview:** the preview uses a static snapshot, so these values are needed in the snapshot. Write them live first, then rebuild the snapshot.
- **Before replacement:** the same values must be live and fresh. Otherwise the successor shows the fail-safe states seen in the `live-v534` test (red UNCLASSIFIED, grey owner, NOT STRUCTURED path).

### 5.1 Owner action (N1, C1, input 3)

**`orchestration.owner_decisions`** — 15 items. Today there are **0 OPEN**, so the result is the green line.

| id | state | scope | ws_refs (exact texts) | ref / reason |
|---|---|---|---|---|
| OD-FEATURE-PCT-METHOD | CLOSED | DASHBOARD | — | OWNER-DECISIONS-FEATURE-METHOD-MARSA74-G5-v1 §1 (16:23Z) |
| OD-MARSA-74 | CLOSED | TRANSFER_LAUNCH | — | same §2 (16:23Z) |
| G5-ADOPTION | PARKED | TRANSFER_LAUNCH | — | owner-deferred until the PI non-sensitive procedure is defined and independently reviewed (same §3) |
| OD-4 | CLOSED | TRANSFER_LAUNCH | booking ×1 | OWNER-QUESTIONS-REGISTER: "COD_ONLY is decided" |
| OD-7 | CLOSED | TRANSFER_LAUNCH | booking ×1 | superseded by the owner capacity model (OD-COMPOSITION, OD-CHILD-CAP, OD-SEAT-SEDAN / COMFORT, OD-LARGE-VEHICLE-INFANTS) |
| OQ-GEO-16 | CLOSED | TRANSFER_LAUNCH | booking ×1 | superseded: OWNER-TRANSFER-PRICING-v1 (264-row pack is not the source) + D-PRICE-CHECK |
| OD-GEO-5 | CLOSED | TRANSFER_LAUNCH | booking ×1 | moot: OWNER-DECISIONS-PRICING-v1 and the register |
| PHASE3-FINAL-GO | CLOSED | TRANSFER_LAUNCH | transfer ×1 | `critical_path[0]` "DONE Phase 3 PRODUCTION_ACCEPTED"; W-PHASE3-7-RESULT-v1 |
| N1 | PARKED | PLATFORM | core ×4 | register N1 (post-go-live security) |
| N2 | PARKED | PLATFORM | core ×1 | register N2 (OD-5 R5P-1) |
| N3 | PARKED | PLATFORM | os0 ×3 | register N3 |
| N4 | PARKED | PLATFORM | os1 ×3 | register N4 |
| N5 | PARKED | PLATFORM | os2 ×4 | register N5 |
| N6 | PARKED | PLATFORM | os3 ×5 | register N6 |
| N7 | PARKED | PLATFORM | os4 ×5 | register N7 |

All 30 workstream entries are classified; **UNKNOWN: none**. Two items are stale texts that Travel OS should also clear or re-word in the workstreams: transfer "Final Phase 3 GO …" and booking "OD-4 … not decided".

Other owner-action writes:

| Field | Value |
|---|---|
| `orchestration.owner_decisions_excluded` | `[{id:"D-MAP", reason:"no action required unless the owner wants unmapped locations bookable"}, {id:"SEC-1", reason:"authorization tracked as a pre-PUBLIC-ON gate item"}]` |
| `orchestration.owner_decisions_as_of` | `WRITE_TIME`. Must be ≥ `open_owner_questions.updated_at`, and refreshed whenever the register or the list changes, at least every 120 min. |
| `open_owner_questions.open_ids` | `["D-MAP", "SEC-1"]`. G5-ADOPTION sits in the `deferred` section and is accounted for by its PARKED item. |

### 5.2 Active now and path

**`orchestration.active_now`**, plus `active_now_updated_at = WRITE_TIME`:

| id | label | state | state_label | lane | since | note |
|---|---|---|---|---|---|---|
| PI | Permit interim gate | RUNNING | BUILDING | Lane C | 2026-10-07T16:12:00Z | code on 71a0d414 → transfer/permit-interim-pi |
| G3 S2 | R3 rates successor d5929855 | RUNNING | REVIEW | Lane E | **UNKNOWN** (review dispatch time) | exactly 16 deactivations; 4 rows kept |
| G3 S3 | OD-MARSA-74 successor | WAITING | PREPARING (freeze after S2 verdict) | Lane F | **UNKNOWN** (prep start) | canonical N/S; post-74 rows out of the auto-priced set |
| REGION-S1 | Marsa region | WAITING | READY AFTER PI | Lane C | — | test matrix R1–R15 ready |
| A2 | Capacity / composition | WAITING | WAITING (after REGION-S1) | Lane V | — | model locked |
| DUX | Dashboard successor | RUNNING | PHASE 2 BUILD | Lane U | **UNKNOWN** (dispatch time) | not on the runtime path |

**`orchestration.path_to_live[]`**: add `code` and `updated_at` to each stage. `state` text is unchanged.

| Stage | code | updated_at |
|---|---|---|
| A1 | DONE | 2026-10-07T15:41:12Z |
| PI | RUNNING | 2026-10-07T16:12:00Z |
| REGION-S1 | WAITING | WRITE_TIME |
| A2 | WAITING | WRITE_TIME |
| A3 | WAITING | WRITE_TIME |
| Seats | WAITING | WRITE_TIME |
| W-RUNTIME | BLOCKED | WRITE_TIME |
| W-RATES | WAITING | WRITE_TIME |
| G4 SHADOW | WAITING | WRITE_TIME |
| PUBLIC ON | WAITING | WRITE_TIME |

Each `code` is the leading status word of the existing `state` text. `path_to_live_updated_at = WRITE_TIME`.

### 5.3 Production (controller-only)

| Field | Value | Basis / rule |
|---|---|---|
| `production.classified_at` | `WRITE_TIME` | The controller confirms 0 unclassified `production_mutation` events (true at v534: the dedicated query returns 0). Workstream reports are pinned at 2026-10-05T21:41:46Z (transfer) and 2026-10-04T19:20:06Z (core), both ≥ 120 s before the watermark. **Writer rule (input 1):** never advance `classified_at` past an unclassified report; leave ≥ 120 s, or stamp the event's `classified_at`. |
| `production.safety_state` | `"SAFE"` | lock NO_MUTATION_IN_PROGRESS, `authorized_window` null, `current_unsafe_mutation` null, 0 unclassified reports |
| `production.safety_as_of` | `WRITE_TIME` | Refresh at least every 360 min (or set `freshness.safety_confirm_within_minutes`). Otherwise the chip shows SAFE · UNCONFIRMED. |
| `production.history` | W-PHASE4-1 `{at 2026-10-05T21:41:46Z, kind WINDOW, result "PASS — PHASE 4 PRODUCTION_ACCEPTED", summary "T2 OFF→ON; 74 s 503 in total", record w-phase4-1-result-pass-20261005T213932Z}`; W-HOLD-1 `{at 2026-10-04T19:20:06Z, kind WINDOW, result UNKNOWN, record UNKNOWN}` | Phase 3 windows (W-PHASE3-*) are **UNKNOWN** here; add them from the `W-PHASE3-*-RESULT-v1.md` records. No person names. |
| `production_lock.window_id_rule_adopted` | `false` | Becomes `true` when `writer_rules` require `window_id` on lane reports during a window (C2) |
| `production_lock.last_window.from` / `.to` | `2026-10-05T20:50:00Z` / `2026-10-05T22:20:00Z` | Structured bounds (C3). **Data hygiene:** `last_window.authorized` contains an operator's personal name. The UI never reads it, but rewrite it as name-free text (e.g. "… named operator confirmed"). |
| events (controller-only, optional) | `classified_at` on a classified event | Valid, non-future ISO only (input 5) |

### 5.4 Sync, workstreams, features

**Control sync.** No change is required. The chip needs `control_sync.updated_at` refreshed at least every **120 min**; otherwise it shows neutral HEALTHY · as of. Optionally set `control_sync.confirm_within_minutes`.

**`workstreams.<key>.tier`.** This is a proposal for Travel OS to confirm:

| tier | workstreams |
|---|---|
| critical | transfer, booking, phase4, geo |
| supporting | review, control_sync, core |
| archived | inquiry, p14j, uoi1, theme, content_os, os0–os4 |

**Consequence:** a critical record older than its `stale_after_minutes` shows as **critical stale**. Today `transfer` (20 min limit, last write 13:28Z) and `geo` would. Refresh those records in the same batch, or set realistic `stale_after_minutes`.

**Features.**

- No write is required: registry v2 is mirrored at v534.
- `current: true` is **optional**. The default view already uses `state` ∈ {BUILDING, FROZEN, REVIEW}. If Travel OS wants extra modules in the default view, it must write `current: true` explicitly; the UI never infers it.
- Optional additive: `history[].evidence_type` is already present on the changed entries; keep it on every future entry.

**Freshness (optional).** `freshness.{expect_write_within_minutes 360, safety_confirm_within_minutes 360, owner_confirm_within_minutes 120, path_confirm_within_minutes 360, classify_after_window_minutes 15}`. These are the defaults the page uses when the fields are absent.

---

## 6. Owner visual preview plan (after the independent implementation review)

1. **Snapshot.**
   - Travel OS writes §5 live.
   - Lane U re-reads the database read-only and rebuilds the snapshot with `tools/build_snapshot.py`. It is an **allow-list** builder: it copies only the fields the page renders; free-text register values are reduced to keys; `production_lock.last_window` is reduced to `{id, from, to, closed_at, handed_back_at, customer_visible_outage, record}`.
   - The builder's PII scan (session ids, e-mails, GitHub profiles, phone numbers, the operator's name, `"authorized"`) must report 0 hits. The v534 snapshot does.
2. **Preview page.**
   - A **separate private artifact** made of `index.html` plus a small inline stub that replays the snapshot through the same `use('db')` API shape. It is the harness stub without fault injection, plus a bare `#scenario` anchor for `#normal`, `#owner`, `#unsafe`, `#window`, `#degraded`, `#unreachable` and `#skew`.
   - It declares **no capabilities**, so it has no database access and is never the live URL.
   - It is published by Travel OS only after the implementation review returns GO.
3. **What the owner checks.** The six-question first viewport (mobile and desktop, light and dark), the Production states, owner action, path, feature section, roadmap labels and Arabic text.
4. **Then.** Owner OK → replacement (§7). Owner changes → a new build plus a review delta.

## 7. Replacement and rollback plan

**Before replacement**

- Record the live page content sha256 and bytes, the artifact version, the contract (0.2.66) and the capability declaration `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}`.
- Confirm §5 is live and fresh (owner_decisions_as_of, classified_at, safety_as_of and path codes all within their windows).

**Replacement**

- Republish `index.html` content to the **same URL**.
- Omit `capabilities` (carry forward) and keep the contract unchanged.
- Record the before/after sha256 in a controller event.

**Post-publish check (≤ 15 min)**

1. Each chip matches its named fields (v2 §8.1, step 6), including the feature row count = 45 = `feature_registry.count`.
2. No red alert unless the data has P1/P2.
3. The roadmap percentages are equal to the H1 page's values.

**Rollback triggers**

- any mismatch
- any unexplained red
- a page error
- missing data reads
- a privacy-scan hit on the live DOM

**Rollback action**

- Republish the recorded H1 content (published content sha256 `235dca04…348c`, 46,556 bytes, artifact version 8) to the same URL, with capability and contract unchanged.
- **Data writes are not rolled back.** They are additive and H1 ignores them.
- If H1 comes back, its interim rule applies again: the controller re-stamps `production.updated_at` only as a classification act (C4).

---

## 8. Notes for the implementation reviewer

- **The page fails safe on today's data by design.** Without §5, PRODUCTION is red (no `classified_at`), the owner block is grey and the path is not structured. Replacement must wait for the batch.
- **Watermark tolerance (input 1).** A report within 120 s *before* `classified_at` stays unclassified. Travel OS has to respect that when stamping.
- **Masking.** Masking is regex-based and could over-mask an unusual token, such as a `+`-prefixed long number. Repo paths and branches are deliberately not masked.
- **Ages.** Ages in Active-now meta lines refresh on the next data change, not every second. Header, card and workstream ages refresh every second.
- **Not automated.** Screen-reader passes, 200 % zoom and Dynamic Type are still to be done in the review and preview.

---

## §5-v2 — Data-write list v2 (after `DUX-PHASE2-REVIEW-v1`, GO_WITH_CONDITIONS)

**Scope.** This is a data-only correction. The page is unchanged and stays GO: `index.html` sha256 `f43368e0…1171`. Nothing was published, no database writes, no git. The v2 list supersedes §5 for Travel OS.

**Files** (`$S` = the phase2 scratchpad):

| File | Detail |
|---|---|
| `$S/data-writes-v2.json` | sha256 `a39b0a8e…84ff` |
| `$S/fixtures/snapshot-v2.json` | allow-listed preview snapshot from live **v538** (17:00Z); sha256 `316a3c93…c396` |
| `$S/preview-target-v2.json` | snapshot-v2 with the v2 writes applied, i.e. the expected preview render; sha256 `1a2c6ca2…765b` |
| `$S/tools/build_snapshot_v2.py`, `$S/tools/make_writes_v2.py` | the two builders |

**Harness.** Re-run with 6 new cases: **58 / 58 cases, 110 / 110 checks PASS.**

### What changed from v1

| Finding | v1 | v2 |
|---|---|---|
| **B1** | SEC-1 in `owner_decisions_excluded` | **SEC-1-ORDER is an OPEN item.** Fields: `scope SECURITY`, `blocking false`, `blocks ["PUBLIC ON"]`, raised 11:57Z, doc = register SEC-1-ORDER (status 16:59Z OPEN). It is never excluded. The id follows the live register key `transfer_open.SEC-1-ORDER` (v538); the review's JSON used `SEC-1`. |
| **B2** | D-AGREE, DEP-CLASS-1, DEP-CLASS-LANE, CHILD-SEATS, D-MARSA and G3-PACK absent | **D-AGREE is an OPEN item** (`TRANSFER_LAUNCH`, `blocks ["W-RATES"]`, review JSON). DEP-CLASS-1, DEP-CLASS-LANE, CHILD-SEATS, D-MARSA and G3-PACK (split) are added as **CLOSED** items, each citing its register closure row (16:59Z, local commit 072edbf). OD-7 `ref` now points at the register row "OD-7 (close 16:59Z)". The only exclusion is **D-MAP** (default REQUEST_ONLY, register reword row). `open_ids = ["D-MAP","SEC-1-ORDER","D-AGREE"]`; no other id in the register is open after the 16:59Z rows. `owner_decisions_as_of` is stamped last in the batch. |
| M1 | `"UNKNOWN:…"` placeholder strings | `null` wherever a value is unknown. The list contains no `UNKNOWN` strings (checked). |
| M2 | only `last_window.authorized` noted | **`writer_rules` append:** "OPERATOR IDENTITY: … record a Production operator only by role — 'named operator (owner-confirmed; identity in owner records)' — never by personal name. Historical event texts are left unaltered." **`production_lock.last_window.authorized`** becomes `2026-10-05T20:50Z–22:20Z (granted 20:52:34Z; named operator (owner-confirmed; identity in owner records))`. Old events are not edited. Production-report events that fall outside the latest 60 enter the preview snapshot without their `result` text. |
| M3 | rollback to `235dca04…` (the reviewed file) | Rollback values are recorded **at replacement time**: `content_sha256`, `bytes` and `artifact_version` (all `null` in the list until then), read from the live page immediately before replacement. Last observed published content: `30585165…2fa0`, 46,557 B. |
| M4 | 2 history entries | **7 entries:** PHASE1+2 (10-03), the Phase 3 attempt on 10-04 (STOPPED_NOTHING_CHANGED), W-HOLD-1, W-PHASE3-4 (STOPPED_SAFE_AFTER_W0, from `W-PHASE3-4-RESULT-v1.md`), W-PHASE3-6, W-PHASE3-7 and W-PHASE4-1. Records only, no names; `null` where a record has no value. |
| M5 | OD-7 synthesis | It cites the register closure row (see B2). |
| M6 | fixed `active_now` | `active_now` is **generated at WRITE_TIME** from `orchestration.work_items` and the newest events. The list now carries a **rule, a row template and an example at v538 that is not to be copied**. Path codes are re-checked at WRITE_TIME, still the leading status word of each stage's `state`. |
| M7 | owner handle present in the snapshot | `snapshot-v2` masks the owner / org segment of repo paths as `•••`. The handle list is kept **outside the repo** (`scratchpad/dux/private/handles.txt`). The builder scan and the harness DOM scan both check it: 0 hits. The **live** page keeps repo paths (input 4). |
| M8 | tiers proposed | **Confirmed:** critical = transfer, booking, phase4; supporting = geo, review, control_sync, core; archived = the rest. In the same batch, refresh the critical records, correct the `review` record, and type `review.production_mutation` as boolean `false`. |
| L2 | — | Fixture `ws-report-no-time` added: P2, no fallback to `updated_at`. |

### Expected preview render (`preview-target-v2.json`)

| Element | Render |
|---|---|
| PRODUCTION | **SAFE** (T2 ON). The 22 historical reports are classified. |
| PUBLIC BOOKING | **OFF · NOT AUTHORIZED** |
| CONTROL SYNC | **DEGRADED · 1 local-only · since 16:59Z**. This mirrors the live state while 072edbf is unpushed; once pushed it shows HEALTHY (case `target-v2-synced`). |
| DATA FRESHNESS | **LIVE** |
| NEXT GATE | **PI** |
| Owner action | **NEEDS YOUR DECISION (2)**: **D-AGREE** (TRANSFER_LAUNCH · W-RATES) then **SEC-1-ORDER** (SECURITY · PUBLIC ON). Both are non-blocking. Not green. |

If either open item is left out of `owner_decisions`, the line turns amber **OWNER ITEMS UNRECONCILED: SEC-1-ORDER, D-AGREE**. It never turns green (case `target-v2-sec-excluded-wrong`).

On today's data (v538, before the batch) the expected render is: P2 red (no `classified_at`), owner O0 grey, sync DEGRADED.

### Lows not built (page unchanged; for a later page revision)

L1 (treat 500 results as possibly truncated), L3 (two-line card sub-text), L4 (mask `aria-label`), L5 (zone label "Cairo"), L6 (`board/summary` age), L7 (`deferred` documented as a register section).
