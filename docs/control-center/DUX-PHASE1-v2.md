# DUX — Control dashboard UX successor · Phase 1 (v2)

Track: **DUX**, a separate non-critical frontend track. Writer: Lane U (the builder approved by the owner, 15:51Z §8). Reviewer: independent, with a delta re-check of B1–B5. Committed by: Travel OS.

This v2 supersedes `DUX-PHASE1-v1.md` for the information architecture, decision rules, data contract, component map, wireframes and Phase 2 plan. **v1 is unchanged.** The v1 §1 audit (F1–F15) stays valid, with the corrections in §1 below.

Scope: design only, plus a **narrow live-page hotfix H1** (§9) prepared as files. Nothing has been published, no database has been written, no git command has been run, and there was no Production contact. Nothing here touches the Transfer runtime critical path (A1 / PI / REGION-S1 / A2 / A3 / seats / G3 / G5 / W-RUNTIME / W-RATES).

**Authority**

| Source | What it covers |
|---|---|
| `OWNER-DECISIONS-CAPACITY-LUGGAGE-DASHBOARD-v1.md` §5 | the original DUX directive |
| `OWNER-CORRECTION-SEDAN-SEATING-DASHBOARD-v1.md` §5–§9 (owner 15:51Z) | owner additions |
| `DUX-PHASE1-REVIEW-v1.md` (commit e3d011a) | review findings B1–B5, M1–M11, L1–L12 |
| Controller decisions (a)–(f) of the v2 dispatch | the decisions applied in this document |
| `OWNER-DECISIONS-DUX-V2-FEATURES-v1.md` (owner 16:00Z, commit bcff44f) | OD-DUX-SHADCN = A (closed); the SYSTEM FEATURE COMPLETION requirement; the Phase 2 gate sequence |
| `SYSTEM-FEATURE-COMPLETION-BASELINE-v1.md` + `FEATURE-REGISTRY.json` (commit cd7426f) | owner baseline, 45 modules; the source of truth for §2.5 / §3.10 / §4.6 |

**Inputs, pinned by document version and not by scratch path (L1)**

| Input | Pin |
|---|---|
| Live page | artifact `N7LJatAD4ohJNrvubti27y`, version `1790996145-d0f7`, contract 0.2.66, capability `db` (read view, write owner). Served `index.html` sha256 `f9d0962c569b0dc8fc93989439815ecb8d23183ed0f2710e708baa8cd3d760d7`. |
| `status/current` (primary) | document version **527**, `updated_at` 2026-10-07T15:51:00Z, read-only |
| `status/current` (comparison) | version 522 (15:36:12Z) |
| Events | the latest 60 by `at`, as of 15:11Z, read-only |
| Feature mirror | collection `features` (45 documents, each version 1) and `status/current.feature_registry` (document version 530, 16:04:00Z), read-only |

---

## 0. Resolution of the review findings

| ID | Finding (short) | Resolution in v2 | Where |
|---|---|---|---|
| **B1** | Owner-action duplicates the register; green line can be false | One canonical structured list, `orchestration.owner_decisions[]`, with its own `owner_decisions_as_of`. Old fields become declared mirrors. Green only when the list has no OPEN items, is fresh, is no older than the register, **and** every `open_owner_questions.transfer_open` key is accounted for (listed as OPEN, or excluded with a reason). Otherwise amber or grey fail-safe states. No free-text mapping. | §3.4, §4.2 |
| **B2** | New `path_to_live` / `active_now` duplicate existing fields | PATH TO LIVE is the existing `orchestration.path_to_live`, upgraded in place to `{stage, state ∈ DONE\|RUNNING\|READY\|WAITING\|BLOCKED, note, updated_at}`, plus `orchestration.path_to_live_updated_at`. ACTIVE NOW is the new structured `orchestration.active_now`, which supersedes `parallel_now`. Transition fallback renders the existing values verbatim and neutral. `critical_path[]` is never used. | §3.5–3.6, §4.3 |
| **B3** | PRODUCTION chip not fail-safe | Ordered rule table with every lock / window / safety / report / timestamp combination. A fresh unclassified lane report gives red `UNCLASSIFIED — CHECK`. Green requires a fresh `safety_as_of` and nothing contradicting it. The exact fields Travel OS must still write are named. | §3.1, §4.1 |
| **B4** | Roadmap metric not labelled | Every roadmap meter is labelled **ROADMAP COMPLETION ESTIMATE** (Arabic equivalent alongside). The MVP meter is renamed and annotated "not Transfer readiness". A one-line explanation is added. No roadmap percentage in the first viewport or next to PRODUCTION or PUBLIC BOOKING. Already implemented in H1. | §2.4, §9 |
| **B5** | Clock skew not caught or shown | Tolerance 60 s. Future-dated records are excluded from Last data update and from freshness, shown in place unaltered with `FUTURE-DATED +Ns · CLOCK SKEW`, and listed in Warnings. A negative age is never printed as "0s ago". Already implemented in H1. | §3.8, §9 |
| M1 | Critical slot fires on "unknown during window" | Clause dropped. Red only for a current unsafe mutation or an unclassified fresh report (§3.1). Unreachable data uses DATA FRESHNESS plus `LAST KNOWN` chips. | §3.1, §3.7 |
| M2 | SYNCED green has no freshness gate | `HEALTHY` is green only when `control_sync.updated_at` is within `control_sync.confirm_within_minutes` (default 120). Otherwise neutral `HEALTHY · as of <age>`. | §3.2 |
| M3 | Privacy | `production_lock.last_window.authorized` is never rendered. Rendering is an allow-list (§5.3). The preview snapshot is built from the same allow-list, followed by an automated PII scan. | §5.3, §8.3 |
| M4 | shadcn "foundation" reading | **Closed by the owner: OD-DUX-SHADCN = A** (16:00Z). Lightweight HTML/CSS/JS, no React or Tailwind. shadcn/ui is a reference for structure, accessibility, state/interaction and spacing/hierarchy. | §6 |
| M5 | Stale count classification hard-coded | `tier` comes from data. The at-rest exclusion never applies to `tier = critical`. The transitional rule is labelled as a UI rule. WAITING_OWNER is treated like HOLD (waiting by design). | §3.9 |
| M6 | Live read path first exercised live | The preview stubs `window.claude.use('db')` with the same API shape. Fault injection covers throw, slow and revoked. Revoked maps to `NOT AVAILABLE · access revoked`. The post-publish check is a field-by-field list, with a 15-minute rollback trigger. Contract and capability stay unchanged and are recorded. | §8.1, §8.2 |
| M7 | Checklist gaps | New fixtures `#reported`, `#conflict`, `#sync-stale`, `#revoked`, `#owner-stale`, `#owner-unreconciled`, `#skew`, `#legacy`. New checks for 200 % zoom, Dynamic Type, announcement chatter and roadmap visual regression. | §8.2 |
| M8 | Block-level `updated_at` not maintained | Every field the UI may colour green has its own `*_as_of` (or `updated_at`) written in the same batch. The UI counts items itself. A list of data defects for Travel OS is included. | §3, §5.2 |
| M9 | Above-the-fold budget fails | Owner items render one line each (at most 2 plus "+n"). Active now rows are compact (36 px, non-interactive). A pixel budget is given for 375 × 560 visible. | §2.2 |
| M10 | Sync vocabulary outdated | Status words are `HEALTHY` / `DEGRADED`; anything else is neutral and shown verbatim. `control_sync.history[]` and `incident` appear only in History / Evidence. v1's `since` / `last_push_attempt_at` are dropped in favour of the existing `history[]`. | §3.2 |
| M11 | Section order deviates | The owner's 15:51Z order and names are used exactly. There is no elevated band. Critical stale shows as DATA FRESHNESS subtext plus the Warnings summary. Production history is a group inside Evidence and History. The Roadmap collapsible comes before Technical details. | §2.1 |
| L1 | Inputs pinned by scratch path | Pinned by document version, sha256 and event id (header) | header |
| L2 | Event result length understated | Corrected to up to 3,989 characters | §1 |
| L3 | F8 source wrong | Corrected: the "Lane E active" claim comes from `orchestration.lane_e_queue` / `work_items`. `lane_sync` (synced 14:26:48Z) is itself stale. | §1 |
| L4 | Illustrative values contradicted the records | Wireframes now use recorded values; hypothetical enum states are marked as such. Example decision: OD-LARGE-VEHICLE-INFANTS (open at 15:51Z). | §7 |
| L5 | Idle dot 2.9997:1 on `--muted` | `--idle` is `#74828c`; every pair is measured on its actual surface | §5.4 |
| L6 | Path pills 32 px; ARIA on one pill | Pills are ≥ 44 px targets, with `aria-expanded` / `aria-controls` on every pill | §5.1 |
| L7 | Header labels abbreviated | Full wording "Last data update" / "Last UI refresh" | §2.1, §7 |
| L8 | `AUTHORIZED` substring; missing authorization | Exact equality `=== "AUTHORIZED"`. ON with authorization missing or anything else is red. | §3.3 |
| L9 | Galaxy README paraphrased in quotes | Quoted verbatim or unquoted | §6.3 |
| L10 | Collapsed roadmap hides `مستني منك` | The roadmap summary carries the count: `Roadmap · مستني منك (7)`. The owner area also links to it (controller decision b). | §2.1, §4.2 |
| L11 | Font-weight trim alters roadmap | Weights 400/500/600/700 are kept for Plex Sans Arabic (roadmap). Latin and Mono are trimmed only where unused. Covered by a regression check. | §5.4, §8.2 |
| L12 | `role=status` on the whole status grid | A single dedicated, throttled announcer node. Ages are outside any live region. | §5.2 |
| **OWN-16:00 §3** | SYSTEM FEATURE COMPLETION section required to PASS | New section below PATH TO LIVE, outside the six-question viewport. Built on the persisted registry (45 modules). It shows CURRENT `progress_pct`, with BASELINE and history in the drill-down. Group filter chips, critical first, "Show all features". A sortable, filterable matrix on desktop. The UI never computes or estimates a percentage; null renders NOT BASELINED. It is visually and semantically separate from the ROADMAP COMPLETION ESTIMATE. | §2.5, §3.10, §4.6, §7.6, §8.2 |
| **OWN-16:00 §6** | Phase 2 gate sequence | The plan follows the owner's sequence exactly | §8.1 |

---

## 1. Audit corrections to v1 §1

| v1 finding | Correction |
|---|---|
| F2 | Now **live**. Since the 15:46Z data correction (`production.t2 = "ON"`, `proxy = "PRESENT (458)"`), the live page adds the reason "T2 ON" and renders the `ON` / `PRESENT (458)` chips red. I reproduced this with the page's own script against version 527. **H1 (§9) removes it.** |
| F3 | **Resolved in data at 15:46Z.** `production.state = UNCHANGED`, `production.live{…, verified_at 2026-10-06T22:08:48Z, verify_stale_after_minutes 1440}`, `current_unsafe_mutation: null`, old values kept as `superseded_record`. `safety_state` / `safety_as_of` are not written yet (§3.1). |
| F5 | At 15:51Z one launch-relevant decision is open: `OD-LARGE-VEHICLE-INFANTS` (non-blocking). It appears in `orchestration.owner_decisions_required` and in `open_owner_questions.transfer_open`. `open_owner_questions.count = 3`, but `transfer_open` has 4 keys. |
| F6 | Also unrendered: the existing `orchestration.path_to_live` (the owner's chain, free-text states) and `orchestration.owner_decisions_required` |
| F8 | The source for "Lane E is actively reviewing A1" is `orchestration.lane_e_queue` / `work_items`. `lane_sync` (synced 14:26:48Z) still reads "COMPLETED (connected, idle since 13:55Z)", so it is stale as well. |
| F11 | Event `result` strings reach **3,989** characters (not ~900) |
| F13 | The refresh button is ≈26 px tall (not ≈24) |
| New F16 | **Future-dated event.** `vehicle-a2-seat-evidence-20261007T154400Z` was stamped about 4 min ahead (owner §9). The live tolerance is `FUTURE_SKEW_MS = 10 min`, so such a record becomes "Last data update", and negative ages print as "0s ago". **H1 fixes this.** |

---

## 2. Mobile information architecture (owner 15:51Z §8 order)

### 2.1 Section order and the six questions

| # | Section (owner's name) | Shows | Answers |
|---|---|---|---|
| 0 | **Header / freshness** | `Travel OS` · `LIVE CONTROL` · **Last data update** `hh:mm · age` (plus a `CLOCK SKEW +Ns` tag when relevant) · **Last UI refresh** `hh:mm:ss · age` · Refresh button (44 px) | none |
| 1 | **Compact status** | 2 × 2 cards in the owner's order: **PRODUCTION · PUBLIC BOOKING · CONTROL SYNC · DATA FRESHNESS**. A footer line reads **NEXT GATE TO LIVE ▸ `<stage>` · `<note>`**. When §3.1 says red, the PRODUCTION alert sits directly under the cards, inside this block. | ① Production safe? ② Control Center sync healthy? ③ Public Booking ON/OFF? ⑥ Next gate? |
| 2 | **Owner action** | One of the following: **NEEDS YOUR DECISION (n)**, one line per item (id · short title · `BLOCKING` / `non-blocking` · blocks), at most 2 lines then "+n more", each with a 44 px toggle that opens the question, options and recommendation. **NO OWNER ACTION REQUIRED** (small, green). Or a fail-safe state (§4.2). Beneath it, a small link: `Long-term Travel OS items: 7 ▸` (into Roadmap). | ⑤ Owner decision needed? |
| 3 | **Active now** | 4–6 compact rows from `orchestration.active_now` (code · label · state word · lane · age), non-interactive. "+n more ▸" opens All workstreams. | ④ Active now? |
| 4 | **Path to live** | Wrapping chain A1 → PI → REGION-S1 → A2 → A3 → Seats → W-RUNTIME → W-RATES → G4 SHADOW → PUBLIC ON. Each pill shows the stage and its state word. The next gate is outlined (`aria-current="step"`). Tapping a pill opens its note. | ⑥ (detail) |
| 4a | **SYSTEM FEATURE COMPLETION** · `نسبة اكتمال مكونات النظام` | Group filter chips, then up to 6 critical-path modules as compact rows (bar · CURRENT % · state · status), then **Show all features (45)**. Full rules in §2.5 / §3.10. It sits below Path to live, so it never displaces the six questions. | none (module completion) |
| 5 | **Collapsible**, in this exact order: **Warnings (n)** · **Stale workstreams (n)** · **All workstreams (n)** · **Evidence** · **History** · **Roadmap** · **Technical details** | Warnings: critical stale first, then skew, then unreconciled owner items and other warnings. Evidence: Step15 gates, plus the group **Production history (known / completed)**. History: events plus `control_sync.history[]` plus the Production history group. Roadmap: the Arabic RTL section with its summary `Roadmap · ROADMAP COMPLETION ESTIMATE · مستني منك (7)`. | none |

There is no band between Owner action and Active now (M11a). A critical stale item surfaces as DATA FRESHNESS subtext `1 critical stale ▸` (linking to Warnings), and the Warnings summary shows its count.

The order of the six questions follows the owner's layout order: status block (①②③⑥) → owner action (⑤) → active now (④).

### 2.2 First-viewport budget at 375 × 560 px visible (iPhone-SE-class phone with browser chrome)

| Block | Height (px) | Note |
|---|---|---|
| Header (title + badge, one freshness line) | 60 | Labels stay in full and wrap within 2 lines |
| Status 2 × 2 (cards 60 + gap 8) | 128 | |
| NEXT GATE line | 36 | |
| Owner action, worst case on screen (heading 28 + 2 × 44) | 116 | 3+ items add a "+n more" line (+24) |
| Active now (heading 24 + 4 × 36) | 168 | the 5th and 6th rows may fall below |
| Section gaps (4 × 8) | 32 | |
| **Total** | **540** | ✓ ≤ 560. All six questions are answered, with ≥ 4 Active rows. |

With the green line instead of the card, the owner block is 32 px and all 6 Active rows fit. Phase 2 test (§8.2) checks this at 375 × 560 with the 15:42Z state (2 owner items).

### 2.3 Degraded and empty states

| Condition | Rendering |
|---|---|
| Nothing running | Active now: "Nothing running · next gate: `<stage>`" |
| `orchestration.active_now` absent | `parallel_now` shown verbatim as neutral rows, tagged `NOT STRUCTURED` |
| `path_to_live` stage with a `state` outside the enum | that pill neutral, shown verbatim; the chain is tagged `NOT STRUCTURED` |
| Source unreachable (≥ 3 failed reads) | DATA FRESHNESS `UNREACHABLE` (red). Every other chip is greyed with `LAST KNOWN hh:mm`. One red line under the status block. No PRODUCTION alert is created by the outage itself (M1). |
| Access revoked / not granted | DATA FRESHNESS `NOT AVAILABLE · access revoked`. Polling stops. |
| Signed out (no db) | `NOT AVAILABLE`. No coloured chips. |
| First load | Skeleton blocks with fixed heights. No colour. |
| Future-dated record(s) | Header tag `CLOCK SKEW +Ns`. DATA FRESHNESS subtext `n future-dated`. Rows tagged in place. A Warnings entry names both readings. |

### 2.4 Roadmap labelling (B4; owner §7)

- The section `<h2>` is `خارطة المراحل P0 ← P15` + `ROADMAP COMPLETION ESTIMATE`.
- The meter "the whole project" becomes `تقدير إنجاز خارطة المراحل (P0 ← P15)` + `ROADMAP COMPLETION ESTIMATE`.
- The MVP meter becomes `تقدير خارطة المراحل — جزء الـ MVP` + `ESTIMATE`, with a note `تقدير بس — مش جاهزية الترانسفير · NOT TRANSFER READINESS`.
- One line sits under the meters: `تقدير مرجَّح بأسابيع الشغل المخطَّطة — مش نسبة اكتمال النظام، ولا جاهزية الترانسفير أو الإنتاج أو الحجز العام` + `ESTIMATE WEIGHTED BY PLANNED WEEKS · NOT SYSTEM COMPLETION, TRANSFER, PRODUCTION OR PUBLIC BOOKING READINESS`.
- The computation and the `phases` / `board` data shapes are unchanged.
- No roadmap percentage appears in sections 0–4 or next to PRODUCTION or PUBLIC BOOKING. The collapsed Roadmap summary carries no percentage.

### 2.5 SYSTEM FEATURE COMPLETION section (owner 16:00Z §3)

**Purpose.** Per module: how complete is it now (CURRENT `progress_pct`), against the owner's baseline, and why. This is a different measure from the P0–P15 **ROADMAP COMPLETION ESTIMATE**:

- different title (`SYSTEM FEATURE COMPLETION` / `نسبة اكتمال مكونات النظام`) and placement (after Path to live; the roadmap stays a collapsible further down)
- different bar style (§5.4)
- a one-line note: "Owner-approved module estimates, changed only on evidence. Not the roadmap estimate."
- **no aggregate or average percentage anywhere**

**Mobile (< 900 px)**

1. Section heading: `SYSTEM FEATURE COMPLETION` plus the Arabic subtitle, then `reconciled <age>` from `feature_registry.reconciled_at`.
2. Filter chips in one horizontally scrollable row (inside its own `overflow-x:auto` container, so the page never scrolls sideways): **ALL · TRANSFER · OPERATIONS · COMMERCIAL · CRM · AI · INTEGRATIONS · SECURITY · FRONTEND · RELEASE / PRODUCTION**. Each chip shows its count, which the UI counts itself.
3. Default state (ALL, collapsed): the first **6** modules in sort order (§3.10). Then a button **Show all features (45)**, which expands the full list for the active filter. Selecting a group chip shows all modules of that group, with critical first.
4. Each row, compact (≈ 64 px): the feature name with a `CRITICAL PATH` tag if applicable, a bar, the CURRENT % (or `NOT BASELINED`), the state word, and one line of `status_summary` clamped to 1 line with `dir="auto"`. Example:

   ```
   Vehicle Category Architecture        CRITICAL PATH
   [██████░░░░] 60%   BASELINE   = baseline
   ‏التحليل والقرار انتهوا؛ A1 الآن في البناء/المراجعة.
   ```

5. Tapping the row (a `<details>`, 44 px summary) opens the drill-down:
   - CURRENT % and BASELINE %, with `delta_vs_baseline` as stored
   - `baseline_status` (verbatim, `dir="auto"`) and the full `status_summary`
   - `state`, then `group` with "(proposed)" when `group_assignment` says PROPOSED
   - `last_change_reason`, `updated_at`, `source_refs[]`
   - `reconciliation` {at, proposed_current_pct, proposed_change, basis}
   - **History trail**, newest first: `at · from → to · reason · ref`
   - Source: `registry_ref`

**Desktop (≥ 900 px)**

A matrix in `<table>` (inside its own `overflow-x:auto`) with the same filter chips plus a text filter (`<input id="featFilter">`, matching name and id).

| Column | Notes |
|---|---|
| Module | name + CRITICAL PATH tag |
| Group | "(proposed)" suffix |
| Current | bar + % |
| Baseline % | none |
| Δ vs baseline | stored value |
| State | none |
| Status | `status_summary`, `dir="auto"`, 2-line clamp |
| Updated | age |

- Sortable headers: `<button>` inside `<th aria-sort>`, for Module, Group, Current, Δ and Updated. The default sort is §3.10.
- Each row expands (a disclosure button in the first cell) to the same drill-down as mobile.
- The filter and sort choice per viewer are kept in `localStorage`, wrapped in try/catch, and are a convenience only.

**Bidi.** `feature_name` is LTR. `baseline_status` and `status_summary` mix Arabic and English, so each renders in its own element with `dir="auto"`, `unicode-bidi: plaintext` and `text-align: start`. The font stack is Plex Sans Arabic first, which also covers Latin. Codes such as `A1` and `G3 S1` stay in logical order inside the Arabic runs.

---

## 3. Decision rules (UI renders; first matching row wins; no free-text parsing)

Time base: all times are UTC epoch ms. `now` is the viewer's clock. A timestamp more than **60 s** ahead of `now` is **future-dated**: it is never a fresh basis and never the latest update, and it is shown with a skew tag (§3.8). "Fresh" means `0 ≤ now − t ≤ window`.

### 3.1 PRODUCTION (B3, controller decision e)

Definitions:

- **report** — an event, or a `workstreams.*` record, with `production_mutation === true`.
- **report time** — the event's `at`. For a workstream, `production_mutation_at` if present, otherwise `updated_at`.
- **classified-at** — `production.safety_as_of`. During the transition, `production.updated_at` when `safety_as_of` is absent.
- **unclassified report** — a report whose time is later than classified-at. If classified-at is missing, or a report has no usable time, the report is unclassified (fail-safe).

| # | Condition | Chip | Alert (inside the status block) |
|---|---|---|---|
| P1 | `production.current_unsafe_mutation` is non-null, **or** `production.safety_state === "UNSAFE"` | red **UNSAFE** | red `role="alert"` **CURRENT UNSAFE PRODUCTION MUTATION**: what · detected_at · source · required_action. If `safety_state` is UNSAFE but the object is null, the text is "UNSAFE recorded · details not recorded". |
| P2 | ≥ 1 unclassified report | red **UNCLASSIFIED — CHECK** | red `role="alert"` **UNCLASSIFIED PRODUCTION REPORT — CHECK**: `<lane/event> · <report time>` for each report |
| P3 | `production_lock.authorized_window` is a non-null object | blue **WINDOW OPEN** | none. Subtext: window id / times (never the operator name, §5.3). |
| P4 | `safety_state === "WINDOW_OPEN"` and `authorized_window` is null | amber **CONFLICT** | none. Warnings entry "safety says window open; lock has no window". |
| P5 | `production_lock` missing, or `production_lock.state` ≠ `"NO_MUTATION_IN_PROGRESS"` with no window | amber **LOCK `<verbatim>`** (or **LOCK NOT RECORDED**) | none |
| P6 | `safety_state === "SAFE"` **and** `current_unsafe_mutation === null` (explicit null, not missing) **and** `safety_as_of` is fresh within `freshness.safety_confirm_within_minutes` (default 360) **and** lock is `NO_MUTATION_IN_PROGRESS` with a null window **and** the last read is OK | green **SAFE** | none. Subtext: `T2 <live.t2> · confirmed <age>`. |
| P7 | `safety_state === "SAFE"`, but `safety_as_of` is missing, stale or future-dated | neutral **SAFE · UNCONFIRMED** with an amber age | none |
| P8 | `safety_state` absent (transition) | neutral, showing `production.state` verbatim (e.g. `UNCHANGED`) and the lock state | none |
| P9 | last read failed (≥ 3) | the chip keeps its last value, greyed `LAST KNOWN hh:mm` | none created by the outage |

Additional rules:

- **Approved current state** (`T2 ON`, `proxy PRESENT (458)`, `maintenance ABSENT`, `state UNCHANGED`) is shown as neutral compact text with the word printed, and never as red (owner §6).
- **Live-state verification age.** `production.live.verified_at` older than `live.verify_stale_after_minutes` adds an amber subtext `live state verified <age> ago` but does not change the chip colour. The SAFE basis is the controller's classification (`safety_as_of`); the read-only verification is evidence of the values. *Stricter option for the reviewer:* also require `live.verified_at` to be fresh for green. With 1440 min, the chip would then turn neutral daily between pre-flights.
- **Historical mutations** (workstreams with `production_mutation: true` older than classified-at, and `production.history[]`) appear only in the Evidence / History group "Production history (known / completed)".

Fields Travel OS still has to write before green can ever show:

1. `production.safety_state` (`SAFE | WINDOW_OPEN | UNSAFE`)
2. `production.safety_as_of` (ISO, the same batch as any Production classification)
3. `workstreams.transfer.production_mutation_at = "2026-10-05T21:41:46Z"` and `workstreams.core.production_mutation_at = <W-HOLD-1 close>`. Without these, any routine write to those two workstreams turns into an unclassified report (P2).
4. Optionally, `freshness.safety_confirm_within_minutes`.

### 3.2 CONTROL SYNC (M2, M10; owner §5)

| # | Condition | Chip |
|---|---|---|
| C1 | `local_only_commits` is a non-empty array, **or** `state === "DEGRADED"` | amber **DEGRADED** · `n local-only` · since `<history[last].from where to is null>` |
| C2 | `state === "HEALTHY"`, `local_only_commits` is an empty array, and `updated_at` is fresh within `control_sync.confirm_within_minutes` (default 120) | green **HEALTHY** · `head <remote_head> · <age>` |
| C3 | `state === "HEALTHY"`, but `updated_at` is stale or future-dated | neutral **HEALTHY · as of <age>** (amber age) |
| C4 | anything else, or missing | neutral `NOT RECORDED`, or the state verbatim |

`control_sync.history[]` and `incident` are rendered only under History and Evidence. Today that includes the recovered 15:07–15:31Z DEGRADED period.

### 3.3 PUBLIC BOOKING (L8)

| # | Condition | Chip |
|---|---|---|
| B1 | `production.live.public_booking === "ON"` and `pb107_plan.public_booking_on.state === "AUTHORIZED"` (exact) | green **ON** |
| B2 | `public_booking === "ON"`, with authorization anything else or missing | red **ON · NOT AUTHORIZED**. Travel OS is also expected to set `current_unsafe_mutation`; P1 then shows the alert. |
| B3 | `public_booking === "OFF"` | neutral **OFF** · subtext `public_booking_on.state` verbatim (today `NOT AUTHORIZED`) · `verified <age>` |
| B4 | missing | neutral `NOT RECORDED` |

### 3.4 Owner action

See §4.2 for the field. The UI counts items itself and never reads stored counts (M8).

| # | Condition | Rendering |
|---|---|---|
| O0 | `orchestration.owner_decisions` absent | grey **OWNER ACTIONS NOT RECORDED**. Never green. |
| O1 | ≥ 1 item with `state === "OPEN"` | **NEEDS YOUR DECISION (n)**. Items sorted blocking first, then by `raised_at`. |
| O2 | 0 OPEN, but `owner_decisions_as_of` is missing, stale (> `freshness.owner_confirm_within_minutes`, default 120), future-dated, or older than `open_owner_questions.updated_at` or `orchestration.updated_at` | amber **OWNER ACTIONS NOT CONFIRMED · as of <age>** |
| O3 | 0 OPEN, but some key of `open_owner_questions.transfer_open` is neither an OPEN item id nor an id in `orchestration.owner_decisions_excluded[]` | amber **OWNER ITEMS UNRECONCILED: `<ids>`** |
| O4 | 0 OPEN, fresh, not older than the register, and every `transfer_open` key accounted for | small green **NO OWNER ACTION REQUIRED · confirmed <age>** |
| any | long-term items exist (`waiting` documents with `done !== true`, counted by the UI) | a small link `Long-term Travel OS items: n ▸` into Roadmap. It never changes O1–O4 (controller decision b). |

### 3.5 PATH TO LIVE

- **Source:** `orchestration.path_to_live[]` in array order. The stage ids are kept as written: `A1, PI, REGION-S1, A2, A3, Seats, W-RUNTIME, W-RATES, G4 SHADOW, PUBLIC ON`.
- **Next gate:** the first stage whose `state !== "DONE"`. This is a positional rule on the enum, not inference.
- **Pill colour by `state`:** DONE ok · RUNNING run · READY ok-outline · WAITING neutral · BLOCKED warn. The word is always printed.
- **Freshness:** `path_to_live_updated_at` stale (> `freshness.path_confirm_within_minutes`, default 360) or future-dated gives an amber "as of <age>" on the section heading. Colours stay, because they are recorded values.
- **Unstructured:** a state outside the enum is shown verbatim and neutral. A missing array gives the empty state "Path to live not recorded".

### 3.6 ACTIVE NOW

- **Source:** `orchestration.active_now[]` in array order, showing up to 6 items.
- **Row:** `id · label · state_label (owner vocabulary, e.g. REVIEW, READY AFTER A1) · lane · age(since)`. Colour comes from the `state` enum only, never from `state_label`.
- **Fallback:** if `active_now` is absent, `parallel_now` is shown verbatim and neutral.

### 3.7 DATA FRESHNESS

- **Newest write:** the maximum, **excluding future-dated values**, of `status.updated_at`, `production.updated_at`, `control_sync.updated_at`, `orchestration.updated_at`, and `workstreams.*.updated_at` / `heartbeat_at`.

| # | Condition | Chip |
|---|---|---|
| D1 | db missing | **NOT AVAILABLE** |
| D2 | revoked / not granted | **NOT AVAILABLE · access revoked** |
| D3 | ≥ 3 consecutive failures | red **UNREACHABLE** |
| D4 | 1–2 failures | amber **RETRYING** |
| D5 | newest write older than `freshness.expect_write_within_minutes` (default 360) | amber **AGING** |
| D6 | otherwise | green **LIVE** |

Subtexts: `n future-dated` (B5) and `n critical stale ▸` (§3.9).

### 3.8 Clock skew (B5; owner §9)

- **Tolerance 60 s**, stated in the UI tooltip and in Technical details.
- A future-dated value is excluded from Last data update, from every freshness basis, and from every "as of" check.
- It is shown in place, unaltered, with the tag `FUTURE-DATED +Ns · CLOCK SKEW`, for events and records alike.
- The header gets a `CLOCK SKEW +Ns` tag with the detail "`<source> <recorded ISO>` vs this device `<device ISO>`". Both readings are named because the device clock may be the wrong one.
- One Warnings entry lists every future-dated value.
- Ages: a negative age beyond the tolerance prints `in the future (+Ns)`, never `0s ago`. Within the tolerance it prints `just now`.
- History stays ordered by `at` (desc), so a future-dated event can sit at the top. It carries the tag, and nothing is hidden or re-ordered by the UI.

### 3.9 STALE (M5)

- **Stale** (unchanged from the live page): `now − max(updated_at, heartbeat_at) > window`, where the window is `running_stale_after_minutes` for RUNNING and `stale_after_minutes` (default 360) otherwise. Future-dated values count as missing.
- **Counted in `Stale workstreams (n)`:** stale **and** `tier !== "archived"` **and** not at rest. At rest means `at_rest === true` from data. During the transition, at rest is the status in {HOLD, PASS, REVIEW_PASS, BASELINED, SUPERSEDED, WAITING_OWNER}, labelled in the section as "(UI rule until `tier` / `at_rest` are written)".
- **The at-rest exclusion never applies to `tier === "critical"`.** Critical stale items appear first in Warnings and as DATA FRESHNESS subtext.
- **Count today (version 527, transitional rule):** stale = 13. At rest = 10 (uoi1, theme, content_os, p14j, os2–os4, inquiry, os0, os1). Counted = **3**: transfer, core, geo.

### 3.10 SYSTEM FEATURE COMPLETION rendering rules

| Rule | Behaviour |
|---|---|
| **Value shown** | `progress_pct` (CURRENT) exactly as stored, integer 0–100 |
| null | **NOT BASELINED**: an empty dashed bar and no number. Never 0 %, never estimated. |
| Not an integer in 0–100 | **VALUE INVALID** (amber), no bar, plus a Warnings entry |
| **No computation** | The UI never computes, rounds, averages or estimates a percentage. There is no total and no group roll-up. `delta_vs_baseline` is shown **as stored**. |
| Delta consistency check (display only) | If `progress_pct − baseline_pct ≠ delta_vs_baseline` (both numbers present), add an amber tag `DELTA MISMATCH`. The stored delta is still shown. |
| Trail check | If `history` is empty, or its newest entry's `to` ≠ `progress_pct`, add an amber tag **UNTRACED CHANGE**. A % change must always have a history entry (owner §3). |
| Delta display | `+n vs baseline` ▲ / `−n vs baseline` ▼ / `= baseline`. Always neutral colour, because decreases are legitimate. |
| Bar colour | Neutral accent for every value. It is **not** semantic: no green at 90 %, no red at 25 %. Completion is not a health state. |
| `state` | Shown verbatim as a neutral chip (today `BASELINE` for all 45) |
| **Sort (default)** | `critical_path === true` first, then `order` ascending. The registry has no separate "current" flag; the critical-path set is the current launch scope. |
| Group | Must be one of `feature_registry.groups`. Any other value goes to an `UNGROUPED` bucket with a Warnings entry, and is never silently re-grouped. |
| Mirror completeness | The UI counts the `features` documents. If the count ≠ `feature_registry.count`, show `MIRROR INCOMPLETE n / m` (amber) in the heading. |
| Freshness | Shown as `reconciled <age>` from `feature_registry.reconciled_at`. There is no colour rule, because registry values change on evidence, not on time. Future-dated values follow §3.8. |
| Missing mirror | `feature_registry` absent, or 0 documents: "Feature registry not yet mirrored". No rows. |
| Placement guard | No feature percentage in sections 0–4 or next to PRODUCTION / PUBLIC BOOKING. The module "Public Booking ON readiness" appears only inside this section. |

---

## 4. Data contract — one canonical source per answer

### 4.1 Canonical sources

| Answer | Canonical source | Status |
|---|---|---|
| ① Production safe | `production.{safety_state, safety_as_of, current_unsafe_mutation, live, history}` + `production_lock.{state, authorized_window}` | `current_unsafe_mutation`, `live` exist. **New:** `safety_state`, `safety_as_of`, `history[]`. |
| ② Control sync | `control_sync.{state, local_only_commits, remote_head, updated_at, history}` | exists. **New (optional):** `confirm_within_minutes`. |
| ③ Public Booking | `production.live.public_booking` + `pb107_plan.public_booking_on.state` | exist |
| ④ Active now | `orchestration.active_now[]` + `orchestration.active_now_updated_at` | **New.** Supersedes `parallel_now`. |
| ⑤ Owner decision | `orchestration.owner_decisions[]` + `orchestration.owner_decisions_as_of` + `orchestration.owner_decisions_excluded[]` | **New** (structured) |
| ⑥ Next gate / path | `orchestration.path_to_live[]` (upgraded in place) + `orchestration.path_to_live_updated_at` | exists. **Upgrade.** |
| Data freshness | timestamps listed in §3.7 + `freshness.*` windows | `freshness` **new (optional)** |
| Stale | `workstreams.*` + `workstreams.*.tier` / `at_rest` | `tier` / `at_rest` **new** |
| Roadmap | `phases`, `board/summary`, `waiting`, `log` | unchanged |
| System feature completion | **source of truth:** `docs/control-center/FEATURE-REGISTRY.json` (repo, reviewed history) · **mirror:** collection `features` (one document per `feature_id`) + `status/current.feature_registry` (meta) | exist (16:04Z); §4.6 |

### 4.2 Owner decisions (B1; controller decisions a, b)

```jsonc
"orchestration": {
  "owner_decisions_as_of": "2026-10-07T15:51:00Z",
  "owner_decisions": [            // Transfer / launch decisions only (decision b); [] = none open
    { "id": "OD-LARGE-VEHICLE-INFANTS",
      "title": "Lap infants in large-vehicle totals",
      "question": "Do lap infants count toward Minivan / Minibus / Coach totals 8 / 16 / 40?",
      "options": ["A: no, positions only", "B: yes, persons incl. lap infants"],
      "recommendation": "A",
      "blocking": false,
      "blocks": ["A2"],
      "doc": "docs/control-center/OWNER-CORRECTION-SEDAN-SEATING-DASHBOARD-v1.md §10",
      "raised_at": "2026-10-07T15:51:00Z",
      "state": "OPEN" }           // OPEN | CLOSED (CLOSED items may stay for one cycle; UI shows OPEN only)
  ],
  "owner_decisions_excluded": [   // every other transfer_open key, explicitly classified (no free-text mapping)
    { "id": "D-MAP", "reason": "no action required unless owner wants unmapped locations bookable" },
    { "id": "G3-S1-FOUR-ROWS", "reason": "conditional; becomes an owner decision only if Lane E / Lane F show it is required" },
    { "id": "SEC-1", "reason": "authorization tracked as a pre-PUBLIC-ON gate item" }
  ]
}
```

Deprecated mirrors are kept, written in the same batch, and never read by the UI for state:

- `orchestration.owner_decisions_required[]` (strings) mirrors the OPEN ids.
- `open_owner_questions.transfer_launch` / `transfer_launch_ids` / `count` are stored counts, which the UI never reads.
- `workstreams.*.owner_decision_required` is lane-local context only.

`open_owner_questions.transfer_open` stays as the register, used only for the O3 consistency check.

### 4.3 Path to live (B2; controller decision a), upgraded in place

```jsonc
"orchestration": {
  "path_to_live_updated_at": "2026-10-07T15:51:00Z",
  "path_to_live": [                // same stage ids and order as today; free text moves from state → note in the same batch
    { "stage": "A1", "state": "RUNNING", "note": "REVIEW — Lane E, 71a0d414", "updated_at": "2026-10-07T15:12:00Z" },
    { "stage": "PI", "state": "WAITING", "note": "READY AFTER A1", "updated_at": "…" },
    { "stage": "REGION-S1", "state": "WAITING", "note": "after PI", "updated_at": "…" }
    // … A2, A3, Seats, W-RUNTIME, W-RATES, G4 SHADOW, PUBLIC ON
  ]
}
```

The enum values above are **hypothetical**; Travel OS assigns them. Readers that used the free-text `state` should read `note` from now on. That migration lands in the same controller batch (isolation: additive apart from moving `state` text into `note`).

### 4.4 Active now (B2)

```jsonc
"orchestration": {
  "active_now_updated_at": "2026-10-07T15:51:00Z",
  "active_now": [                  // ≤ 6, display order; supersedes parallel_now (kept as a mirror until retired)
    { "id": "A1", "label": "Vehicle category", "state": "RUNNING", "state_label": "REVIEW",
      "lane": "Lane E", "since": "2026-10-07T15:12:00Z", "note": "71a0d414 (priority)" }
  ]
}
```

### 4.5 Other additive fields

`production.safety_state`, `production.safety_as_of`, `production.history[]` (`{id, at, kind, result, summary, record}`, with no personal names), `workstreams.<k>.production_mutation_at`, `workstreams.<k>.tier` (critical | supporting | archived), `workstreams.<k>.at_rest` (bool), and optionally `freshness.{expect_write_within_minutes, safety_confirm_within_minutes, owner_confirm_within_minutes, path_confirm_within_minutes}` and `control_sync.confirm_within_minutes`.

### 4.6 Feature registry (owner 16:00Z §3; persisted 16:03Z)

**Source of truth.** `docs/control-center/FEATURE-REGISTRY.json` (commit cd7426f), with the human record `SYSTEM-FEATURE-COMPLETION-BASELINE-v1.md` beside it.

- Top level: `registry, version, semantics, baseline, baseline_provenance, change_rule, writer ("Travel OS only"), updated_at, count, features[]`.
- Every change is a reviewed commit, so the git history is the audit trail of the file.

**Dashboard mirror** (written only by Travel OS; read by the page; the page's db rule stays read view / write owner):

| Path | Content |
|---|---|
| `features/{feature_id}` | One document per feature: the file entry verbatim plus `registry_ref` ("FEATURE-REGISTRY.json sha256 … (commit …)") |
| `status/current.feature_registry` | Meta: `title` "SYSTEM FEATURE COMPLETION", `title_ar` "نسبة اكتمال مكونات النظام", `groups[]` (9), `semantics`, `baseline`, `collection` ("features"), `count`, `reconciled_at`, `reconciliation`, `source_of_truth` (file sha256 + commit), `writer`, `updated_at` |

Per-feature record:

| Kind | Fields |
|---|---|
| identity | `feature_id`, `feature_name`, `group`, `group_assignment` ("PROPOSED by controller …"), `order`, `critical_path` |
| values | `baseline_pct`, `baseline_status` (owner text, verbatim), `progress_pct` (CURRENT, integer 0–100 or null), `delta_vs_baseline`, `state` |
| trace | `status_summary`, `last_change_reason`, `updated_at`, `source_refs[]`, `reconciliation {at, proposed_current_pct, proposed_change, basis}`, `history[] {at, from, to, reason, ref}`, `registry_ref` |

**History trail (per change).** Each change of `progress_pct` appends `{at, from, to, reason, ref}` to `history[]`, in the file and the mirror alike, and is never rewritten.

- `from` is the previous value (`null` for the baseline entry).
- `to` is the new value.
- `ref` is the evidence reference (event id or record).

The **same** commit updates `progress_pct`, `delta_vs_baseline`, `last_change_reason`, `updated_at` and `source_refs`. *Proposed additive field (optional):* `evidence_type` ∈ `FREEZE | INDEPENDENT_REVIEW | GATE_ACCEPTANCE | PRODUCTION_EVIDENCE | OWNER_APPROVED | CONTROL_CENTER_RECORD | BASELINE` on each history entry. The drill-down would show it as a label, so the evidence class is visible without parsing `reason`.

**Change rule (Travel OS process, owner §3).**

- A percentage changes only on evidence: implementation freeze, independent review, gate acceptance, verified Production evidence, owner-approved completion, or authoritative Control Center records.
- Decreases are allowed when evidence invalidates an assumption.
- With insufficient evidence, the last evidence-supported value stays.
- Module scope or name never changes silently. A rename or regroup is a history entry with `field` noted in `reason`.

**Write order.**

1. Commit the file.
2. Push it (`control_sync` HEALTHY, i.e. no local-only commits).
3. Write the changed `features/{id}` documents and `status/current.feature_registry` (`updated_at`, `reconciled_at`, `source_of_truth`), in one batch.

The mirror is never ahead of a durable file.

**Page reads (Phase 2).** `db.collection('features').orderBy('order').get()` on the 60 s roadmap cadence, plus `feature_registry` inside the existing `status/current` read. No other new reads. H1 does not read features.

**Groups.** The registry's controller-proposed assignment is used as-is (9 groups: RELEASE / PRODUCTION 8 · TRANSFER 8 · COMMERCIAL 8 · OPERATIONS 5 · SECURITY 5 · INTEGRATIONS 4 · AI 3 · FRONTEND 3 · CRM 1). The drill-down labels it "(proposed)".

v1's top-level `owner_action`, `active_now`, `path_to_live` and `warnings`, and v1's `control_sync.since` / `last_push_attempt_at`, are **withdrawn**. Warnings are assembled by the UI from the rules in §3 (skew, conflicts, unreconciled items, critical stale), and `orchestration.warnings[]` is not needed.

---

## 5. Component map, accessibility, privacy

### 5.1 Components (plain HTML/CSS/JS; shadcn/ui as reference, §6)

| UI element | shadcn pattern | Plain HTML/CSS realisation | Accessibility |
|---|---|---|---|
| Badge `LIVE CONTROL` | Badge outline | `<span class="badge">` | text |
| Status cards | Card + Badge | `<div class="card" role="group" aria-labelledby>`, 2 × 2 grid at < 720 px | word printed; dot `aria-hidden` |
| PRODUCTION alert | Alert destructive | `<div role="alert">` only while P1 or P2 holds | one alert region |
| Next gate line | Card footer link | `<a href="#path">` | focus ring |
| Owner items | Card + Collapsible | per item `<button aria-expanded aria-controls>` (44 px) and a region | heading h2 with count |
| Green / fail-safe owner line | Badge | `<p>` with the word printed | not colour only |
| Active now | Item list | `<ul role="list">`, rows 36 px, non-interactive | natural reading order |
| Path chain | Stepper (custom) | `<ol>` of `<button>` pills, min 44 × 44 target, `aria-expanded` / `aria-controls` on every pill, `aria-current="step"` on the next gate | word in every pill |
| Collapsibles | Accordion | native `<details><summary>` (44 px) | native semantics; no transition under reduced motion |
| Skeleton | Skeleton | fixed-height blocks | `aria-hidden` |
| Refresh | Button outline | `<button>` 44 × 44 | `aria-busy` on the status block while reading |
| Feature filter chips | Toggle Group | `<div role="group" aria-label="Feature group">` of `<button aria-pressed>`, 44 px tall, in an `overflow-x:auto` row | selected state by `aria-pressed` + the printed word, not colour |
| Feature row (mobile) | Card / Collapsible | `<details>` with a 44 px summary (name, bar, %, state, 1-line status) and a drill-down body | summary text reads "Vehicle Category Architecture, 60 percent, BASELINE, critical path" |
| Feature bar | Progress | `<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60" aria-label="…">`. For null: no `aria-valuenow`, `aria-valuetext="not baselined"`. | the % is always printed beside it |
| Feature matrix (desktop) | Table | `<table>` with `<caption>`, `<th scope="col" aria-sort>` containing a `<button>`, a row disclosure `<button aria-expanded>` | sort announced via `aria-sort`; text filter has a `<label>` |
| Show all features | Button | `<button aria-expanded aria-controls>` | count in the label |
| History trail | Table / list | `<ol>` newest first | times as text, UTC + Cairo |

### 5.2 Live-region policy (L12)

- One visually hidden announcer node (`role="status"`, `aria-live="polite"`) receives a message **only when a chip's state word changes** (e.g. "Control sync degraded"). Messages are throttled to at most one per 10 s. Ages, ticks and polls are never announced.
- The single `role="alert"` is the PRODUCTION alert (P1 or P2).

### 5.3 Privacy (M3; controller decision f)

- **Rendering is allow-listed.** Only the fields named in §3–§4 and the existing workstream / event fields (`name, status, current_step, last_result, next_step, blocker, blocker_detail, sha, sha_label, evidence_state, source_mode, updated_at, heartbeat_at, production_mutation, details.facts`) are rendered.
- **Never rendered:**
  - `production_lock.last_window.authorized`, `.holder`, and any `operator` field
  - `lane_sync.*.session`
  - `control_center_repo.repo`
  - `overnight.*`
  - any field not on the allow-list
- Technical details shows `schema`, `updated_by`, `source_modes`, doc paths with sha256, and SHAs only.
- Feature fields on the allow-list: the fields in §4.6 (identity, values, trace) and `feature_registry` meta. Nothing else from those documents is rendered.
- Free text inside allow-listed fields is rendered as Travel OS wrote it. Travel OS's writer rule is to keep personal names and handles out of `status/current`. The Phase 2 PII scan (§8.3) flags violations before publish.

### 5.4 Tokens and fonts

- Brand kept: teal `#0e6f78` / `#4fb7bf`, IBM Plex.
- **Light state text on soft surfaces** (from v1): warn `#8a5508` 5.18:1, ok `#276b3f` 5.36:1, run `#0a6396` 5.34:1.
- **Idle dot** `--idle #74828c`, to be measured in Phase 2 on each surface it sits on (`--muted #e4eaed`, `--bg`, `--card`), with a ≥ 3:1 target (L5).
- **Fonts:** Plex Sans Arabic keeps 400/500/600/700 (the roadmap CSS uses 500 and 700). Plex Sans and Mono are trimmed only to the weights the new LTR CSS uses (L11).
- Tokens live on `:root`, with the guarded dark block, `[data-theme="dark"]`, and an explicit body background.
- **Feature bar:** `--feat-bar` (accent at reduced chroma) on `--muted`, 6 px high, square ends. It is visually distinct from the roadmap's rounded 8 px `--accent` bar, so the two measures never look alike. NOT BASELINED is a dashed `--border` outline.

---

## 6. shadcn/ui — reference only (OD-DUX-SHADCN = A, CLOSED by the owner 16:00Z)

The successor stays a **lightweight single-file HTML/CSS/JS page**, the same architecture as the live dashboard. There is **no React, no Tailwind, no build step and no third-party JS**. shadcn/ui is used as a **reference** for four things, all implemented in plain HTML/CSS:

| shadcn reference | What is taken | Realisation here |
|---|---|---|
| **Component structure** | Card (header / content / footer), Badge variants, Alert (title + description), Accordion / Collapsible, Toggle Group, Table, Progress, Skeleton, Separator anatomy | Semantic HTML with matching class names (`.card`, `.card-header`, `.badge`, `.alert`, `.alert-title`, …) |
| **Accessibility** | Disclosure semantics, a single alert region, the progressbar role, sortable-table `aria-sort`, pressed toggles, visible focus ring | Native `<details>`, `<button aria-expanded / aria-pressed>`, `role="alert"` / `role="progressbar"`, `:focus-visible` with the `--ring` token |
| **State / interaction** | Open/closed, pressed/selected, disabled, loading (skeleton), destructive vs default variants | CSS attribute selectors on `[open]`, `[aria-pressed="true"]`, `[aria-busy="true"]`; variants as modifier classes |
| **Spacing / hierarchy** | Semantic token pairs (`background/foreground`, `card`, `muted`, `border`, `ring`, `destructive`), a 4 px spacing scale, `--radius` (0.5 rem), a restrained shadow scale (one level, owner card only) | `:root` tokens (§5.4) with the guarded dark block |

No shadcn source is copied. If any markup or class string were copied verbatim, the MIT notice would go into an HTML comment. Real shadcn components remain appropriate later for richer React surfaces such as Ops or CRM (owner §1); that is not part of DUX.

### 6.3 Toolchain notes carried from v1 §5 (corrections only)

- **Uiverse.** The Galaxy README describes "a collection of over 3000 unique UI elements" that are automatically curated and uploaded from Uiverse.io, and states "All UI elements in this repository are available under the **MIT License**" ([github.com/uiverse-io/galaxy](https://github.com/uiverse-io/galaxy)). Uiverse is a reference only (L9).
- **GetLayers:** visual principles only, no assets (controller decision c, closed).
- **Labels:** English status words (controller decision c, closed).
- **Three.js:** excluded. Writer note for Travel OS: `orchestration.frontend_toolchain.threejs` ("optional immersive layer later") contradicts the owner's "no Three.js", and the `frontend_toolchain` writer entry predates owner §8.

---

## 7. Wireframes (375 px; data at version 527, 15:51Z)

### 7.1 Before: the current live page today

```
┌───────────────────────────────────────────┐
│ مؤشر Travel OS             [LIVE CONTROL] │
│ LAST DATA UPDATE 18:51:00 · 4m ago        │
│ LAST UI REFRESH ● 18:55:01 · 1s  [Refresh]│
│┌─────────────────────────────────────────┐│
││PRODUCTION MUTATED  T2 ON · Transfer     ││ ← red: T2 ON is an approved
││Step15 reports a Production mutation ·   ││   state; the two reports are
││Travel Hub core closure (Lane C) reports ││   completed history (F1/F2)
││a Production mutation                    ││
│└─────────────────────────────────────────┘│
│┌ STATUS MAY BE STALE … 13 workstreams ───┐│ ← amber paragraph (F7)
│└─────────────────────────────────────────┘│
│ LIVE NOW  Control Center sync · READY     │ ← not "running" (F4)
├──────────────────── fold ─────────────────┤
│ … PRODUCTION UNCHANGED · T2 [ON] red ·    │
│ PROXY [PRESENT (458)] red …               │
└───────────────────────────────────────────┘
```

### 7.2 After: first viewport (15:51Z state, one open owner decision, non-blocking)

```
┌───────────────────────────────────────────┐
│ Travel OS                  [LIVE CONTROL] │
│ Last data update 18:51 · 4m               │
│ Last UI refresh 18:55:01 · 1s     [⟳ 44px]│
├───────────────────────────────────────────┤
│ ┌ PRODUCTION ─────────┐┌ PUBLIC BOOKING ──┐│
│ │ ○ UNCHANGED         ││ ○ OFF            ││ ← P8 until safety_state
│ │ T2 ON · lock idle   ││ NOT AUTHORIZED   ││   is written (then SAFE)
│ └─────────────────────┘└──────────────────┘│
│ ┌ CONTROL SYNC ───────┐┌ DATA FRESHNESS ──┐│
│ │ ● HEALTHY           ││ ● LIVE           ││
│ │ head 4220b34 · 4m   ││ 3 stale · 1 crit▸││
│ └─────────────────────┘└──────────────────┘│
│ NEXT GATE TO LIVE ▸ A1 · REVIEW — Lane E  │
├───────────────────────────────────────────┤
│ NEEDS YOUR DECISION (1)                   │
│ OD-LARGE-VEHICLE-INFANTS · non-blocking · │
│ A2                              [Details▾]│
│ Long-term Travel OS items: 7 ▸            │
├───────────────────────────────────────────┤
│ ACTIVE NOW                                │
│ A1   Vehicle category  REVIEW   Lane E 43m│
│ PI   Permit interim    READY AFTER A1     │
│ G3   S1 rates          REVIEW   Lane E    │
│ G5   Docs S3           FROZEN → REVIEW    │
├──────────────────── fold (≈540 px) ───────┤
│ A2   Seat evidence     RUNNING  Lane V    │
│ PATH TO LIVE                              │
│ (A1 RUNNING) → PI WAITING → REGION-S1     │
│ WAITING → A2 WAITING → A3 WAITING → Seats │
│ WAITING → W-RUNTIME BLOCKED → W-RATES     │
│ WAITING → G4 SHADOW WAITING → PUBLIC ON   │
│ WAITING                                   │
├───────────────────────────────────────────┤
│ ▸ Warnings (2)                            │
│ ▸ Stale workstreams (3)                   │
│ ▸ All workstreams (18)                    │
│ ▸ Evidence                                │
│ ▸ History                                 │
│ ▸ Roadmap · ROADMAP COMPLETION ESTIMATE · │
│   مستني منك (7)                            │
│ ▸ Technical details                       │
└───────────────────────────────────────────┘
```

Notes on 7.2:

- This view shows the 15:51Z state. OD-LARGE-VEHICLE-INFANTS was closed at 16:00Z. At 16:04Z `owner_decisions_required = []` and `transfer_open` = {D-MAP, G3-S1-FOUR-ROWS, SEC-1}. Under §3.4 the owner block would read **OWNER ACTIONS NOT RECORDED** (grey, O0) until `orchestration.owner_decisions` is written. Once Travel OS writes `owner_decisions: []` plus `owner_decisions_excluded` covering those three keys, it reads **NO OWNER ACTION REQUIRED** (O4).
- Active-now labels and path enum states are **hypothetical** until Travel OS writes `active_now` and the upgraded `path_to_live`. The notes shown are the recorded texts (L4). Recorded W-RATES and PUBLIC ON are WAITING.
- Warnings (2): critical stale `transfer` (2h 22m, limit 20m), and the `review` record contradicting `orchestration.lane_e_queue` (written by the UI only if Travel OS flags it; otherwise not shown, since the UI does not infer contradictions).

### 7.3 Variant: green line with fail-safe alternatives

```
│ ● NO OWNER ACTION REQUIRED · confirmed 3m │   O4
│ ◐ OWNER ACTIONS NOT CONFIRMED · as of 3h  │   O2 (stale / older than register)
│ ◐ OWNER ITEMS UNRECONCILED: SEC-1         │   O3 (register key not classified)
│ ○ OWNER ACTIONS NOT RECORDED              │   O0
```

### 7.4 Variant: unclassified lane report (P2) and current unsafe mutation (P1)

```
│ ┌ PRODUCTION ─────────┐                   │
│ │ ■ UNCLASSIFIED—CHECK│                   │
│█ UNCLASSIFIED PRODUCTION REPORT — CHECK  █│
│█ event 18:50 lane_x wrote wp-config      █│
├───────────────────────────────────────────┤
│ ┌ PRODUCTION ─────────┐                   │
│ │ ■ UNSAFE            │                   │
│█ CURRENT UNSAFE PRODUCTION MUTATION      █│
│█ public booking ON without authorization █│
│█ 18:54 · BUILDER direct · stop+rollback  █│
```

### 7.5 Variant: clock skew (B5)

```
│ Last data update 18:51 · 4m  [CLOCK SKEW +240s]       │
│ (1 future-dated: event vehicle-a2-seat-evidence       │
│  2026-10-07T15:59:00Z vs this device 15:55:00Z)       │
│ … History row: 18:59 vehicle  seat evidence           │
│                [FUTURE-DATED +240s · CLOCK SKEW]      │
```

### 7.6 SYSTEM FEATURE COMPLETION (mirror at 16:04Z; below Path to live)

Mobile, default (ALL, collapsed):

```
├───────────────────────────────────────────┤
│ SYSTEM FEATURE COMPLETION                 │
│ نسبة اكتمال مكونات النظام · reconciled 2m │
│ Owner-approved module estimates; changed  │
│ only on evidence. Not the roadmap estimate│
│ [ALL 45][TRANSFER 8][OPERATIONS 5][COMM…▸ │ ← own horizontal scroller
│ ▸ Release / rollback / review governance  │
│   [█████████░] 90%  BASELINE  = baseline  │
│   CRITICAL PATH · Freeze/review/rollback/…│
│ ▸ Core contracts / data boundaries        │
│   [████████░░] 82%  BASELINE  = baseline  │
│ ▸ Transfer Engine — pricing/quote core    │
│   [█████████░] 90%  BASELINE  = baseline  │
│ ▸ T1 Intake / booking-status runtime      │
│   [████████░░] 80%  BASELINE  = baseline  │
│ ▸ Vehicle Category Architecture           │
│   [██████░░░░] 60%  BASELINE  = baseline  │
│   ‏التحليل والقرار انتهوا؛ A1 الآن في البناء…│
│ ▸ Passenger Capacity Model                │
│   [████▌░░░░░] 45%  BASELINE  = baseline  │
│ [ Show all features (45) ]                │
├───────────────────────────────────────────┤
```

Rows are sorted critical-path first, then by `order`. Travel OS / Control Center (order 1, not critical path) therefore appears after the 23 critical modules.

Mobile, drill-down opened (Vehicle Category):

```
│ ▾ Vehicle Category Architecture  CRITICAL │
│   CURRENT 60%   BASELINE 60%   = baseline │
│   State BASELINE · Group TRANSFER (proposed)
│   Baseline status (owner):                │
│   ‏التحليل والقرار انتهوا؛ A1 الآن في      │
│   ‏البناء/المراجعة.                          │
│   Last change: OWNER FEATURE COMPLETION   │
│   BASELINE v1 · 2026-10-07 16:03Z         │
│   Reconciliation 16:03Z · no change ·     │
│   A1 FROZEN 71a0d414 … next evidence =    │
│   Lane E A1 verdict                       │
│   History                                 │
│   16:03Z  — → 60  OWNER FEATURE           │
│           COMPLETION BASELINE v1          │
│           (SYSTEM-FEATURE-COMPLETION-     │
│            BASELINE-v1)                   │
│   Source: FEATURE-REGISTRY.json @ cd7426f │
```

Hypothetical NOT BASELINED row (not possible with today's data):

```
│ ▸ <module>                                │
│   [┄┄┄┄┄┄┄┄┄┄] NOT BASELINED   —          │
```

Desktop (≥ 900 px):

```
SYSTEM FEATURE COMPLETION · نسبة اكتمال مكونات النظام          reconciled 16:04Z
[ALL 45] [TRANSFER 8] [OPERATIONS 5] [COMMERCIAL 8] [CRM 1] [AI 3] [INTEGRATIONS 4] [SECURITY 5] [FRONTEND 3] [RELEASE / PRODUCTION 8]   Filter [________]
┌──────────────────────────────────┬────────────┬──────────────┬──────┬──────┬──────────┬───────────────────────────────┬────────┐
│ Module ▲▼                        │ Group ▲▼   │ Current ▲▼   │ Base │ Δ ▲▼ │ State    │ Status                        │ Upd ▲▼ │
├──────────────────────────────────┼────────────┼──────────────┼──────┼──────┼──────────┼───────────────────────────────┼────────┤
│ ▸ Release / rollback … CRIT      │ RELEASE /… │ ▇▇▇▇▇▇▇▇▇ 90%│ 90%  │ 0    │ BASELINE │ Freeze/review/rollback/…      │ 16:03Z │
│ ▸ Vehicle Category Arch… CRIT    │ TRANSFER   │ ▇▇▇▇▇▇ 60%   │ 60%  │ 0    │ BASELINE │ ‏التحليل والقرار انتهوا؛ A1…   │ 16:03Z │
│ …                                │            │              │      │      │          │                               │        │
└──────────────────────────────────┴────────────┴──────────────┴──────┴──────┴──────────┴───────────────────────────────┴────────┘
```

---

## 8. Phase 2 plan

### 8.1 Steps

| # | Step | Owner | Gate |
|---|---|---|---|
| — | **Owner gate sequence (16:00Z §6):** DUX Phase 1 v2 → independent review → all blocking findings closed → **PHASE 1 PASS** → Phase 2 implementation → independent implementation review → **owner visual preview** → dashboard replacement. The writer never self-approves. Isolated from the Transfer critical path. | none | none |
| 0 | Independent review of this v2. All blocking findings closed → PHASE 1 PASS. | Reviewer | Phase 2 starts only on PASS |
| 1 | Travel OS writes the §4 fields in one controller batch. This includes the in-place `path_to_live` upgrade, the mirrors, and `production_mutation_at` on transfer / core. | Travel OS | none |
| 2 | Lane U builds the successor in plain HTML/CSS/JS (OD-DUX-SHADCN = A). Same db read paths and cadence (10 s / 60 s), plus the `features` read (§4.6). Roadmap logic moved over unchanged, with the B4 labels. | Lane U | none |
| 3 | **Preview**: a separate private artifact without the `db` capability. `window.claude.use('db')` is stubbed with the **same API shape** (`doc(p).get()`, `doc(p).collection(c).orderBy().limit().get()`, `collection(c).orderBy().limit().get()`), replaying the allow-listed snapshot. Fault injection: throw, slow (8 s) and revoked. Scenarios are selected by a bare `#anchor`. | Lane U builds, Travel OS publishes | PII scan passes |
| 4 | Independent implementation review against §8.2 | Lane E or another independent reviewer | GO / CONDITIONAL / NO-GO |
| 4b | **Owner visual preview** of the same preview artifact (mobile and desktop, light and dark, key fixtures) | Owner | owner OK before replacement |
| 5 | Dashboard replacement: republish to the same URL. Contract stays 0.2.66 and capability `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}` stays unchanged. The before/after contract and capability are recorded in the event. | Travel OS | none |
| 6 | **Post-publish check (field by field)**, all within 15 minutes; see the list below. | Travel OS | a mismatch triggers rollback |

Step 6 checks:

1. PRODUCTION chip against `production.*` and `production_lock.*` per §3.1
2. CONTROL SYNC against `control_sync`
3. PUBLIC BOOKING against `production.live.public_booking` and `public_booking_on.state`
4. Owner card count against the count of OPEN items in `orchestration.owner_decisions`
5. Chain against `orchestration.path_to_live`
6. Active rows against `orchestration.active_now`
7. Roadmap percentages against the H1 page values
8. Feature section: rendered row count = `features` document count = `feature_registry.count`; 3 sampled rows' CURRENT / BASELINE / history equal `FEATURE-REGISTRY.json` at the commit in `source_of_truth`

**Rollback:** any mismatch, or any red alert not explained by data, within 15 minutes means republishing the stored previous `index.html` (sha256 recorded at step 5).

### 8.2 Tests and fixtures

Fixtures: `#features`, `#features-null`, `#features-invalid`, `#features-untraced`, `#features-incomplete`, `#normal`, `#owner` (2 items), `#owner-stale`, `#owner-unreconciled`, `#unsafe`, `#reported`, `#conflict`, `#window`, `#sync-degraded`, `#sync-stale`, `#unreachable`, `#revoked`, `#skew`, `#stale`, `#legacy` (new fields absent).

| Area | Check |
|---|---|
| Six questions | At 375 × 560 visible with `#owner` (2 items, the 15:42Z state): all six answered with ≥ 4 Active rows above the fold. At 320 px no horizontal scroll. Header labels in full. |
| Production | P1–P9 each by fixture. T2 ON, proxy present and UNCHANGED stay neutral. History never red. A report older than `safety_as_of` is not an alarm. A report newer than it is P2. A missing `safety_as_of` is never green. A future-dated `safety_as_of` is not a basis. |
| Owner | O0–O4 each by fixture. The long-term count link never changes the state. |
| Path / Active | Next gate = first non-DONE stage. Unstructured state renders verbatim and neutral. Fallbacks use `parallel_now` and the existing path, never `critical_path[]`. |
| Sync | HEALTHY green only when fresh. A non-empty `local_only_commits` is DEGRADED even when state says HEALTHY. `history[]` appears only in History / Evidence. |
| Skew | Excluded from the latest update. Tag on header and row. Warnings names both readings. No "0s ago" for a negative age. |
| Stale | Counts per §3.9. Critical is never excluded. Transitional label shown. |
| Roadmap | Labels per §2.4. No roadmap percentage in sections 0–4. Visual regression of the RTL section against H1, including font weights 500 and 700. |
| Accessibility | Keyboard order equals visual order. `aria-expanded` on every toggle and pill. One alert region. Announcer throttled (≤ 1 per 10 s, state changes only). 200 % text zoom and iOS Dynamic Type at 320 px. VoiceOver iOS and TalkBack. Reduced motion. Contrast pairs on their actual surfaces. |
| Data access | Revoked gives `NOT AVAILABLE · access revoked` and polling stops. Throw ×3 gives UNREACHABLE plus LAST KNOWN, and recovery happens without a reload. Slow reads cause no duplicate polls. |
| Dark / RTL | System dark, explicit dark and explicit light. Arabic section RTL with isolated LTR codes. |
| Feature completion | 45 rows match the registry. Critical first, then `order`. Each group chip shows the right count. Show all toggles. Null → NOT BASELINED (no 0 %, no bar fill). Invalid → VALUE INVALID. Untraced → UNTRACED CHANGE. Mirror count mismatch → MIRROR INCOMPLETE. No total or average anywhere. No feature % in sections 0–4. Bars neutral at every value. Arabic `baseline_status` / `status_summary` render with correct bidi at 320 px. Desktop sort and filter work by keyboard, with `aria-sort` updated. |
| Performance | No third-party JS. The 1 s ticker updates text nodes only. The 45 feature rows render once per 60 s read, not per tick. |

### 8.3 Preview sanitisation (allow-list; M3; controller decision f)

1. The snapshot is generated by a script that **copies only** the allow-listed paths from §5.3 and §4 (plus `phases`, `board/summary`, `waiting.{text, needed_before, done, order}`, `log.{at, text}`, the `features` documents' allow-listed fields and `status/current.feature_registry`). It does not delete from a full copy.
2. Automated scan before publish. Any hit blocks the publish:
   - `session_`
   - `@`-style e-mail patterns
   - the owner's personal name and GitHub handles (list kept by Travel OS outside the repo)
   - `authorized"` keys under `production_lock`
   - `operator`
3. The scan result is recorded in the preview event.

### 8.4 Non-goals

- No change to the runtime path, Production, booking-status, T1, G3 / G5 or lane work.
- No writes from the page. No new capabilities.
- No Three.js, video or paid assets.
- No engineering information removed (all of it stays reachable in the collapsibles).
- No change to roadmap logic or data shapes. Only labels change.

### 8.5 Data defects for Travel OS (M8)

| Field | Defect |
|---|---|
| `production_lock.updated_at` | 2026-10-05T04:24:28Z, older than its own `last_window.closed_at` 21:41:46Z |
| `open_owner_questions.count` | 3, while `transfer_open` has 4 keys (the UI never reads counts) |
| `orchestration.frontend_toolchain` | `threejs` contradicts the owner record; the writer entry predates owner §8 |
| `workstreams.review` | content stale ("Lane E disconnected"); `production_mutation` is the string `"NONE"` and should be boolean |
| `lane_sync` | synced 14:26:48Z, so stale |
| `workstreams.transfer` / `core` | `production_mutation_at` missing (needed by §3.1 and by H1) |
| `production_lock.last_window.authorized` | contains an operator's personal name; move it to a field the UI never reads, or reduce it to a role |

---

## 9. Hotfix H1 for the live page (owner §6; prepared, not published)

Files (scratchpad, not in the repo):

- `dux/hotfix-h1.html`: full copy of the served `index.html` (version `1790996145-d0f7`) with only the changes below. 47,107 bytes, sha256 `5042dcc085538c8aab5ea70126b737aba0e51289093df0129834bd0b5be244e8`.
- `dux/hotfix-h1.diff`: unified diff. 10 hunks, **+43 / −21 lines**.

Unchanged: the same data reads (`status/current`, events, `phases`, `board/summary`, `waiting`, `log`) and polling cadence, no new libraries, the RTL roadmap structure and logic, and all other rendering.

### 9.1 Behaviours changed (exact)

| # | Area | Before | After |
|---|---|---|---|
| H1-1 | `prodMutation()` / `#prodAlert` | Red "PRODUCTION MUTATED" whenever `production.state ≠ UNCHANGED`, `t2 = ON`, `transfer_booking = ON`, `proxy = PRESENT`, any workstream `production_mutation === true`, or any of the last 60 events flagged | Red only when **(a)** `production.current_unsafe_mutation` is non-null, title **CURRENT UNSAFE PRODUCTION MUTATION**, text = what · detected_at · source · required_action; or **(b)** an event (`at`) or workstream (`production_mutation_at`, else `updated_at`) with `production_mutation === true` is **newer than `production.updated_at`**, title **UNCLASSIFIED PRODUCTION REPORT — CHECK**. A missing `production.updated_at`, or a report without a time, counts as newer (fail-safe). T2 ON, proxy present, state UNCHANGED and older history never fire it. |
| H1-2 | Production strip `#pT2`, `#pProxy` | Red for any value other than OFF / ABSENT | Neutral with the word printed (new `cls(v,'prodinfo')`). `#pState` / `#pTb` keep their existing rule. |
| H1-3 | Roadmap `<h2>` | `ROADMAP` | `ROADMAP COMPLETION ESTIMATE` |
| H1-4 | Meter 1 label | `المشروع الكامل (P0 ← P15)` | `تقدير إنجاز خارطة المراحل (P0 ← P15)` + `ROADMAP COMPLETION ESTIMATE` |
| H1-5 | MVP meter | `الـ MVP لترانسفيرات Travel Hub` | `تقدير خارطة المراحل — جزء الـ MVP` + `ESTIMATE`, plus the note `تقدير بس — مش جاهزية الترانسفير · NOT TRANSFER READINESS` |
| H1-6 | Under the meters | none | One footnote: "estimate weighted by planned weeks; not system completion, Transfer, Production or Public Booking readiness" (Arabic + English) |
| H1-7 | Skew tolerance | `FUTURE_SKEW_MS` = 10 min | 60 s |
| H1-8 | Last data update | Values up to 10 min ahead counted as latest; beyond that silently dropped | Values > 60 s ahead are excluded. A `clock skew +Ns` tag plus "(n future-dated, newest: `<source> <ISO>` vs this device `<ISO>`)" is shown next to it. Future-dated events are included in that count. |
| H1-9 | Ages (`ago()`) | `in the future` beyond 10 min; `0s ago` for anything up to 10 min ahead | `in the future (+Ns)` beyond 60 s |
| H1-10 | Events list | none | Rows stamped > 60 s ahead get the tag `FUTURE-DATED +Ns · CLOCK SKEW`. The row itself is unchanged and stays in place. |

### 9.2 Verification

I ran the page's own script in a minimal DOM stub against `status/current` version 527, the 60 events and a fixed clock of 15:55Z:

| Scenario | Original page | H1 |
|---|---|---|
| base (today) | red: "T2 ON · Transfer Step15 … · core closure …"; `ON` / `PRESENT (458)` chips red | no alert; T2 / proxy neutral |
| `current_unsafe_mutation` set | none | red, CURRENT UNSAFE |
| new flagged event (15:50Z) | none | red, UNCLASSIFIED |
| old flagged event (15:40Z, before `production.updated_at` 15:46Z) | none | no alert |
| transfer workstream re-written at 15:52Z | none | **red, UNCLASSIFIED** (see 9.3) |
| same, with `production_mutation_at` set | none | no alert |
| `production.updated_at` missing | none | red, UNCLASSIFIED (fail-safe) |
| event +4 min and record +2.5 min ahead | the record became "Last data update · 0s ago" | excluded; `clock skew +240s (2 future-dated …)` shown |

### 9.3 Precondition and gate for publishing H1

- **Write the timestamps first.** Before H1 is published, Travel OS writes `workstreams.transfer.production_mutation_at` (2026-10-05T21:41:46Z, W-PHASE4-1 close) and `workstreams.core.production_mutation_at` (W-HOLD-1 close). Otherwise the next routine write to either workstream raises "UNCLASSIFIED PRODUCTION REPORT — CHECK". Alternatively, every such write must re-stamp `production.updated_at` in the same batch.
- **Review the hotfix.** The reviewer's v1 note says "does not ask for an unreviewed hot-fix", so H1 needs its own short independent review of the diff before Travel OS republishes it to the same URL, with the contract and capability unchanged.
- **Publish the page source, not the shell.** The H1 file is the served `index.html`, which includes the platform's document shell. If Travel OS's publish path expects page content without the shell, use the content from `<title>` onward; the diff hunks are unaffected.

---

## 10. Owner questions

None open from this design.

- OD-DUX-SHADCN is closed (A, 16:00Z).
- FEATURE-BASELINE was supplied and persisted at 16:03Z (`SYSTEM-FEATURE-COMPLETION-BASELINE-v1.md`).
- Labels (English) and GetLayers (principles only) are closed by controller decision c.
- Green-line scope is closed by controller decision b.
- The registry's group assignment is a controller proposal the owner may re-group. The dashboard labels it "(proposed)" and needs no decision to ship.
