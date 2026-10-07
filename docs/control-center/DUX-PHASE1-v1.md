# DUX — Control dashboard UX successor · Phase 1 (v1)

Track: **DUX**, a separate non-critical frontend track. Writer: Lane U. Reviewer: independent (Lane E or a designated reviewer). Committed by: Travel OS.
Scope: design deliverables only. No artifact publish, no database writes, no Production contact, no change to the Transfer runtime
critical path (A1 / PI / REGION-S1 / A2 / A3 / seats / G3 / G5 / W-RUNTIME / W-RATES).
Authority: owner directive recorded in `OWNER-DECISIONS-CAPACITY-LUGGAGE-DASHBOARD-v1.md` §5 (event `ctl-owner-decisions-ux-20261007T1532Z`).

Inputs examined (read-only):

| Input | What | As of |
|---|---|---|
| Live page | `https://claude.ai/artifact/N7LJatAD4ohJNrvubti27y`, version `1790996145-d0f7`, contract 0.2.66, capability `db` (read: view, write: owner) | read 2026-10-07 ~15:40Z |
| `status/current` snapshot | scratch copy `dasha1o/new.json`, schema `travel-os-live/4` | `updated_at` 15:11:00Z |
| `status/current` live re-read | same doc, version 522 (adds top-level `control_sync`, workstream `control_sync`, work item `DUX_dashboard_ux`) | `updated_at` 15:36:12Z |
| `status/current/events` | latest 60 by `at` | 15:11Z back to 2026-10-06 12:29Z |
| `waiting`, `board/summary` | Arabic roadmap owner items and headline | `board/summary` 2026-10-02 |

Severity scale used below: **S1** misleads the owner on one of the four questions · **S2** buries or delays an answer · **S3** quality / accessibility debt · **S4** cosmetic.

---

## 1. Current dashboard UX audit

### 1.1 What a mobile owner sees in the first 5 seconds today (375 × ~640 px visible)

Simulated against the live data with the page's own logic (`prodMutation()`, `isStale()`, `renderNow()`):

1. Arabic title `مؤشر Travel OS` + `LIVE CONTROL` badge; the freshness line wraps to 3–4 lines (`#fData`, `#fDataSrc`, `#fUi`, `#fUiSub`, `#refreshBtn`).
2. **Red banner `#prodAlert` "PRODUCTION MUTATED"** with three reasons: `PRODUCTION PHASE1+2 COMPLETE · Transfer Step15 reports a Production mutation · Travel Hub core closure (Lane C) reports a Production mutation`. All three are known, completed history. Production is not being mutated now (`production_lock.state = NO_MUTATION_IN_PROGRESS`, `pb107_plan.w_runtime.production_writes_authorized = false`).
3. **Amber banner `#staleBanner` "STATUS MAY BE STALE"** listing **13 of 17 workstreams** plus "Roadmap & owner items", as one paragraph of 10–12 lines: transfer, uoi1, p14j, theme, core, geo, os0–os4, inquiry, content_os.
4. Top of the "Live now" card, which shows *Public Transfer Booking (Lane C) · WAITING*. Nothing is running (`lane_sync.running_now = []`), so this is just the most recently touched record.

Answers to the four owner questions within 5 s: **Production safe?** Wrong answer (red alarm). **Running now?** Wrong or absent. **Needs the Owner?** Absent. **Next gate to LIVE?** Absent.

### 1.2 Findings

| # | Finding | Where (current code) | Evidence (live data) | Sev |
|---|---|---|---|---|
| F1 | **Permanent false Production alarm.** `prodMutation()` raises `#prodAlert` for (a) any `production.state` ≠ `UNCHANGED`, (b) `t2 = ON`, (c) `transfer_booking = ON`, (d) `proxy = PRESENT`, (e) any workstream with `production_mutation === true`, (f) any of the last 60 events with `production_mutation === true`. Rules (a) and (e) fire on completed, accepted history, so the banner never clears. A real unsafe mutation would look identical to today's noise. | `prodMutation()`, `renderProd()`, `#prodAlert`, `#prodAlertText` | `production.state = "PHASE1+2 COMPLETE"`; `workstreams.transfer.production_mutation = true` (Phase 3/4 windows, accepted); `workstreams.core.production_mutation = true` (W-HOLD-1, done 68 h ago). Events: 0 of 60 flagged today, but any future flagged event keeps the alarm up until it scrolls out of the last 60 events. | **S1** |
| F2 | **T2 ON would add a further false reason.** Rule (b) treats the known live state as a mutation, and `cls(v,'prod')` paints every value except `UNCHANGED/OFF/ABSENT` red, so a correct `T2 ON` chip would turn red. | `prodMutation()`, `cls()` with `kind === 'prod'`, `#pT2` | T2 has been ON since W-PHASE4-1 (2026-10-05), and Phase 4 is PRODUCTION_ACCEPTED. | **S1** |
| F3 | **The `production` block is stale and contradicts newer fields.** The page shows it with no age. | `renderProd()`, `#pState #pT2 #pTb #pProxy`, `#nProd` | `production.updated_at = 2026-10-03T08:27Z`, `t2 = "OFF"`, `proxy = "ABSENT"`. Newer sources disagree: `production_lock.last_window.post_state` (2026-10-05) "T2 ON … proxy 458 publish"; `pb107_plan.prep_baseline` (2026-10-06) `t2: "ON"`, `proxy: "458"`; `critical_path[1]` "T2 ON live". The UI must not choose between them (`no_inference_rule`), so Travel OS has to fix the data (see §3). | **S1** (data) |
| F4 | **"Live now" mislabels the most recent record as live.** When no workstream is `RUNNING`, `renderNow()` falls back to the most recently touched one and still titles it "Live now". It renders 10 label/value rows, including SHA, so the card fills a phone screen. The real parallel work is in `orchestration.work_items` / `parallel_now`, which the page never renders: A1 in Lane E review, G3 S1 in review, REGION-S1, Lane B S3. | `renderNow()`, `#now`, `.nowgrid` | `lane_sync.running_now = []`. At 15:11Z the card showed `phase4` (WAITING) with a red blocker chip. At 15:40Z it showed `booking` (WAITING). | **S1** |
| F5 | **Owner actions are not on the first screen.** The only owner list is the Arabic panel `#waiting`, at the very bottom after the roadmap. It is fed by the `waiting` collection, which holds 7 open **long-term Travel OS (P0/P1) items** (hosting/backup, domain, OD-06/OD-19, OD-25A–C …), none of them Transfer-critical. The launch-relevant owner items in `status/current` are never rendered. The page also could not infer them safely: `open_owner_questions.count = 3` while `last_event.result` says "No owner decision open" and `orchestration.owner_decisions_required = []`. | `renderPanels()`, `#waiting` | `open_owner_questions.transfer_open` = {D-MAP, G3-S1-FOUR-ROWS, SEC-1}. D-MAP needs no action, the four-rows item is conditional, and SEC-1 is an authorization that has not been granted. | **S1** |
| F6 | **No path to LIVE.** `critical_path[]`, `pb107_plan.live_delivery_sequence[]`, `pb107_plan.w_runtime` (15 blockers), `w_rates`, `public_booking_on` and `orchestration.t1_serial_queue` are not rendered. Only the collapsed `#tDetails` shows the Step15 gates. | none | Next gate today: A1 (frozen `71a0d414`, Lane E review dispatched 15:12Z). | **S2** |
| F7 | **Stale banner noise.** `renderFreshness()` treats every workstream older than its window as stale, including records that are at rest by design (HOLD, PASS, REVIEW_PASS, BASELINED). All of them go into one undifferentiated amber paragraph, so a critical stale item cannot stand out. | `renderFreshness()`, `isStale()`, `#staleBanner`, `#liveStale` | 13 stale. 8 of them are at rest by status (uoi1, theme, content_os HOLD; p14j BASELINED; os2–os4 REVIEW_PASS; inquiry PASS). 4 are long-idle, non-launch records (core READY 2.9 d; geo WAITING 2.1 d; os0/os1 WAITING_OWNER 3.2 d). Only 1 is on the critical path (transfer). The `board/summary` headline dates from 2026-10-02. | **S2** |
| F8 | **Age is not truth.** A record can be fresh by age and wrong in content, while a correct waiting record shows as stale. | `isStale()`, `limitMs()` | `workstreams.review`: "Lane E disconnected" / BLOCKED (2 h old, default 360 min window, so **not** flagged). `lane_sync.lanes.lane_e` says connected, and Lane E is actively reviewing A1. Meanwhile `transfer` (20 min window) shows as stale while correctly waiting. | **S2** |
| F9 | **No Control Center sync state.** A local-only commit could appear durable. During the 15:07–15:31Z GitHub 500 incident the only trace was free text in `last_event.result`. | none | Top-level `control_sync` exists since 15:35Z: `state: "SYNCED"`, `local_only_commits: []`, `remote_head: "81bba56"`. It is not rendered. | **S2** |
| F10 | **"Source unreachable" ranks below the Production alarm.** `#errBanner` sits after `#prodAlert`. When reads fail, every chip shows last-known data and nothing marks the chips themselves as stale. | `#errBanner`, `renderFreshness()` | Order in the DOM is `#prodAlert`, `#errBanner`, `#liveStale`, `#staleBanner`. | **S2** |
| F11 | **Mobile density.** The workstream strip renders 17 rows, each printing the full `current_step` (2,230 characters in total) with `white-space: normal` at ≤620 px. The events list prints `result` inline (up to ~900 characters per event) for 10 events. The first-screen content is mostly banners. | `renderStrip()` `.strip .step`, `renderEvents()` `.events .what .more`, `@media (max-width:620px)` | Estimated mobile scroll before reaching the roadmap: more than 8 screen heights. | **S2** |
| F12 | **Hard-coded workstream order** puts at-rest items first. New workstreams (`booking`, `control_sync`) sort to the bottom. | `WS_ORDER = ['transfer','uoi1','p14j','theme']`, `wsList()` | uoi1 / p14j / theme are HOLD or BASELINED. | **S3** |
| F13 | **Accessibility gaps.** Banners have no `role="alert"` / `role="status"` / `aria-live`. `#refreshBtn` is about 24 px tall, under the 44 px touch-target guideline. Light-mode chip text falls below 4.5:1: `--wait` on `--wait-soft` **3.98:1**, `--done`/`--done-soft` **4.21:1**, `--prog`/`--prog-soft` **4.49:1**. The `--pending` dot on white is **2.96:1**, under the 3:1 non-text minimum. Labels are 0.64–0.72 rem (≈10–11 px). | `.st.s-*`, `.dot`, `.lbl`, `.srcb`, `.refresh` | Contrast computed with the WCAG 2.x formula on the declared tokens. Dark-mode pairs all pass (≥6.0:1, except `--pending` 4.05:1). | **S3** |
| F14 | **Heading language.** The `h1` is Arabic and RTL (`lang="ar" dir="rtl"`) inside the LTR live section, while the owner specified "Travel OS" / "LIVE CONTROL". | `.topbar h1` | none | **S4** |
| F15 | **Field type drift.** `workstreams.review.production_mutation` is the string `"NONE"`, so `factsList()` prints `UNKNOWN`. | `factsList()` | none | **S4** |

Strengths to keep:

- Status words are always printed next to colour (`.st` chips).
- Native `<details>/<summary>`.
- `prefers-reduced-motion` respected.
- Complete dark-token set with the `data-theme` override.
- `Last data update` taken from recorded writes, never from the poll time.
- Provenance badges (`DIRECT` / `RELAYED`).
- 10 s live / 60 s roadmap polling with a visible failure streak.
- Bilingual split: LTR operational codes with `unicode-bidi: isolate`, RTL Arabic roadmap.

---

## 2. Proposed mobile information architecture

### 2.1 Section order (first screen = executive control surface)

| # | Section | Shows | Answers |
|---|---|---|---|
| 0 | **Header** | `Travel OS` · `LIVE CONTROL` badge · `Last data update hh:mm · age` · `Last UI refresh hh:mm:ss · age` · Refresh button (44 px target) | none |
| 1 | **Status row** | 2 × 2 compact cards: **PRODUCTION · PUBLIC BOOKING · CONTROL SYNC · DATA FRESHNESS**, each with a status word, a one-line subtext and an age. Below them, one full-width line: **NEXT GATE TO LIVE ▸ `<stage>` · `<what>`** | Q1, Q4 |
| 2 | **Critical slot** (empty almost always) | Large red **CURRENT UNSAFE PRODUCTION MUTATION** alert. It renders only when `production.current_unsafe_mutation` is non-null, or when Production state is unknown because the source is unreachable during an open window. | Q1 |
| 3 | **Owner action** | Either a prominent **NEEDS YOUR DECISION (n)** card (each item: id, one-line question, recommendation, what it blocks, a details toggle), or a small green line **NO OWNER ACTION REQUIRED · checked hh:mm** | Q3 |
| 4 | **Elevated warnings** (0–2 rows) | Only warnings marked `elevate` and **critical-path stale** items, one row each, amber or red, with a status word | none |
| 5 | **ACTIVE NOW** | 4–6 rows: code · label · state chip (owner vocabulary such as REVIEW, READY AFTER A1, READY / ADOPTION, WAITING) · lane · age. Overflow shows "+n more ▸", which opens All lanes. | Q2 |
| 6 | **PATH TO LIVE** | Wrapping chain A1 → PI → REGION-S1 → A2 → A3 → SEATS → W-RUNTIME → W-RATES → G4 SHADOW → PUBLIC ON. Each pill shows the stage code and a state word (DONE / RUNNING / READY / WAITING / BLOCKED). The next gate is outlined. Tapping a pill reveals its note. | Q4 |
| 7 | **Secondary (collapsed)** | **STALE: n** · **Warnings (n)** · **Production history** · **Evidence** · **History** (events) · **All lanes** · **Technical details** | none |
| 8 | **Roadmap (Arabic, RTL)** | Existing P0–P15 meters, track, phases, `مستني منك` and `آخر التحديثات`, with logic unchanged. Collapsed by default on mobile, open on ≥ 900 px. | none |

Above the fold at 375 px (sections 0–3, plus the first rows of section 5) all four questions are answered, with no banner noise.

### 2.2 Chip state rules (UI never infers beyond these)

| Chip | State → colour (word always printed) | Rule (first match wins) |
|---|---|---|
| **PRODUCTION** | `UNSAFE` red | `production.current_unsafe_mutation` is a non-null object |
| | `WINDOW OPEN` blue | `production_lock.authorized_window` is non-null **or** `production_lock.state` ≠ `NO_MUTATION_IN_PROGRESS` (an authorized change in progress is not unsafe) |
| | `SAFE` green | `production.safety_state === "SAFE"` (explicit) **and** `current_unsafe_mutation === null` (explicit null) |
| | `NOT RECORDED` grey italic | the new fields are absent. Transitional display: the lock state verbatim, e.g. `NO MUTATION IN PROGRESS`, neutral. |
| | subtext | `T2 <production.live.t2> · verified <age of production.live.verified_at>`. If the age exceeds `production.live.verify_stale_after_minutes`, append amber `UNVERIFIED <age>`. The chip does not turn red for this. |
| **PUBLIC BOOKING** | `ON` green | `production.live.public_booking = ON` and `pb107_plan.public_booking_on.state = AUTHORIZED` |
| | `OFF` neutral | `production.live.public_booking = OFF` (expected pre-launch). Subtext: `public_booking_on.state` verbatim, e.g. `not authorized` |
| | `ON · NOT AUTHORIZED` red | ON without authorization. Travel OS must also write `current_unsafe_mutation`, and the UI shows both. |
| | `NOT RECORDED` grey | missing |
| **CONTROL SYNC** | `SYNCED` green | `control_sync.state = SYNCED` **and** `local_only_commits` is empty |
| | `DEGRADED` amber | `control_sync.state = DEGRADED` **or** `local_only_commits.length > 0` (guard: never green while local-only commits exist). Subtext: `n local-only · since <age>` |
| | `NOT RECORDED` grey | missing |
| **DATA FRESHNESS** | `LIVE` green | last read OK **and** age of the newest recorded write ≤ `freshness.expect_write_within_minutes` (UI default 360 until the field exists) |
| | `AGING` amber | last read OK, but the newest write is older than the window |
| | `RETRYING` amber | 1–2 consecutive failed reads |
| | `UNREACHABLE` red | ≥ 3 consecutive failed reads (≥ 30 s). Every other chip gets a `LAST KNOWN hh:mm` suffix and is greyed. |
| | `NOT AVAILABLE` grey | `window.claude.use('db')` absent, e.g. signed out |
| **Owner action** | card | `owner_action.items` has ≥ 1 item with `state = OPEN` |
| | green line | `owner_action.items` is an **explicit empty array** |
| | grey line `OWNER ACTIONS NOT RECORDED` | `owner_action` absent. Never shown green because data is missing. |
| **Path stage** | DONE / RUNNING / READY / WAITING / BLOCKED | `path_to_live.stages[i].state` verbatim. WAITING means waiting on an earlier stage in the chain. BLOCKED means waiting on something outside the chain (owner authorization, window, external). |
| **STALE: n** | count | Workstreams where `isStale()` is true **and** `tier ≠ archived`. At-rest statuses (HOLD, PASS, REVIEW_PASS, BASELINED, SUPERSEDED) are listed but not counted. `tier = critical` items are also elevated individually in section 4. |

### 2.3 Degraded and empty states

| Condition | Header / status row | Body |
|---|---|---|
| Normal, nothing running | as specified | ACTIVE NOW shows "Nothing running · next: `<next gate>`" |
| Control Center commits local-only | CONTROL SYNC `DEGRADED · 2 local-only · since 24m` (amber) | Warnings section lists the commit SHAs. Nothing is presented as durable. |
| Status source unreachable | DATA FRESHNESS `UNREACHABLE` (red). Other chips show `LAST KNOWN hh:mm` and are greyed. | A thin red line under the status row: "Showing last successful read at hh:mm:ss · n failed reads". It sits above the owner card because it qualifies everything below it. |
| Data aging (no write within window) | DATA FRESHNESS `AGING · 7h` (amber) | none |
| Signed out / no db | DATA FRESHNESS `NOT AVAILABLE` | One line: "Sign in to read live status". No chips are coloured. |
| First load (before the first read) | All chips `—` with skeleton tone. No colour. | Section skeletons with fixed heights, so the layout does not jump |
| New fields not yet written (transition) | The chips fall back as listed in §2.2 (`NOT RECORDED` or verbatim lock state) | ACTIVE NOW falls back to `orchestration.parallel_now` as plain neutral rows. PATH TO LIVE falls back to `critical_path[]` as a neutral text list with no state colours. |
| Current unsafe mutation | PRODUCTION `UNSAFE` (red) | Critical slot alert at the top of the body: what, detected at, source, required action. `role="alert"`. |
| Known / completed mutation | PRODUCTION `SAFE` | One compact line inside **Production history**, e.g. `W-PHASE4-1 · 2026-10-05 · PASS · 74 s 503`. Never red. |

---

## 3. Data contract

### 3.1 Existing fields → UI elements (read as-is)

| UI element | Existing source (`status/current` unless noted) |
|---|---|
| Last data update | max of `updated_at`, `production.updated_at`, `control_sync.updated_at`, `workstreams.*.updated_at` / `heartbeat_at` (current rule kept; future timestamps beyond the skew limit are ignored) |
| PRODUCTION (transitional) | `production_lock.state`, `production_lock.authorized_window`, `production_lock.holder` |
| PUBLIC BOOKING (transitional) | `pb107_plan.public_booking_on.state`; legacy `production.transfer_booking` shown with its own age |
| CONTROL SYNC | `control_sync.{state,label,local_only_commits,remote_head,updated_at,incident}` (exists since 15:35Z) |
| Production history (fallback) | `production_lock.last_window.{id,authorized,result,customer_visible_outage,record}`, `workstreams.*.production_mutation === true` (listed as history only) |
| ACTIVE NOW (fallback) | `orchestration.parallel_now[]`, `orchestration.work_items.*.state` |
| PATH TO LIVE (fallback) | `critical_path[]`, `orchestration.t1_serial_queue` |
| STALE | `workstreams.*.{status,updated_at,heartbeat_at,stale_after_minutes}`, `running_stale_after_minutes` |
| All lanes | `workstreams.*` (existing strip and facts), `lane_sync.lanes.*.category` |
| Evidence | `transfer.{gates,evidence,live,source}` (existing `renderTransfer()`), `pb107_plan.g1_review/g2_review/...` |
| History | `status/current/events` (desc by `at`, limit 60), `last_event` |
| Technical details | `schema`, `updated_by`, `source_modes`, `orchestration.doc*`, SHAs, `writer_rules` |
| Roadmap (RTL) | `phases`, `board/summary`, `waiting`, `log` collections (unchanged) |

### 3.2 Minimal additive fields (Travel OS writes; existing fields stay untouched)

All timestamps are ISO-8601 UTC from the runtime clock (existing `timestamp_policy`). `null` means NOT RECORDED. An explicit empty array means "none".

```jsonc
{
  "production": {                       // existing keys state / t2 / transfer_booking / proxy / source / updated_at stay
    "safety_state": "SAFE",             // SAFE | WINDOW_OPEN | UNSAFE  (controller-decided; UI renders verbatim)
    "current_unsafe_mutation": null,    // null, or { "detected_at", "what", "source", "required_action", "record" }
    "live": {                           // single fresh truth for the status row
      "t2": "ON", "public_booking": "OFF", "proxy": "<as verified>", "maintenance": "ABSENT",
      "verified_at": "2026-10-06T22:08:48Z", "source": "w-runtime-prep-baseline-20261006T220848Z",
      "verify_stale_after_minutes": 2880
    },
    "history": [                        // known / completed Production changes, newest first; UI shows compactly
      { "id": "W-PHASE4-1", "at": "2026-10-05T21:07:45Z", "kind": "WINDOW", "result": "PASS",
        "summary": "T2 OFF→ON; 74 s 503 total", "record": "w-phase4-1-result-pass-20261005T213932Z" }
    ]
  },
  "control_sync": {                     // exists; add only:
    "since": null,                      // ISO when the current DEGRADED period began; null when SYNCED
    "last_push_attempt_at": "2026-10-07T15:31:00Z"
  },
  "owner_action": {
    "updated_at": "2026-10-07T15:35:00Z",
    "items": []                         // [] = NO OWNER ACTION REQUIRED (explicit)
    // item: { "id": "OD-SEAT-LIMIT", "title": "Seat-limit source", "question": "...", "recommendation": "B",
    //         "blocks": ["A2"], "needed_before": "A2 freeze", "doc": "docs/control-center/....md",
    //         "raised_at": "...", "state": "OPEN" }
  },
  "active_now": {
    "updated_at": "2026-10-07T15:35:00Z",
    "items": [                          // 0–6 items, controller-curated, display order
      { "id": "A1", "label": "Vehicle category", "state": "RUNNING", "state_label": "REVIEW",
        "lane": "Lane E", "since": "2026-10-07T15:12:00Z", "note": "71a0d414 in review (priority)" }
    ]
  },
  "path_to_live": {
    "updated_at": "2026-10-07T15:35:00Z",
    "next_gate": "A1",
    "next_gate_label": "Lane E review of A1 71a0d414",
    "stages": [                         // fixed order; state ∈ DONE | RUNNING | READY | WAITING | BLOCKED
      { "id": "A1", "label": "Vehicle category", "state": "RUNNING", "note": "Lane E review", "lineage": "T1" },
      { "id": "PI", "label": "Permit interim", "state": "WAITING", "note": "ready after A1 accepted", "lineage": "T1" },
      { "id": "REGION-S1", "label": "Marsa region", "state": "WAITING", "note": "on PI freeze", "lineage": "T1" }
      // … A2, A3, SEATS, W-RUNTIME, W-RATES, G4-SHADOW, PUBLIC-ON
    ]
  },
  "warnings": {
    "updated_at": "2026-10-07T15:35:00Z",
    "items": []                         // { "id", "severity": "info|warn|critical", "text", "since", "elevate": true|false }
  },
  "freshness": { "expect_write_within_minutes": 360 },
  "workstreams": { "<key>": { "tier": "critical" } }   // critical | supporting | archived (per workstream, additive)
}
```

Writer notes for Travel OS:

- **Fix F3 first.** Write `production.live` from the newest verified read-only baseline. Leave the legacy `production.t2 / proxy` keys as they are; the UI stops reading them for state.
- `production.current_unsafe_mutation` is the only field that can raise the red alert. Leave it `null` unless a mutation is current **and** unexpected or unauthorized.
- `workstreams.*.production_mutation` keeps its meaning ("this workstream has mutated Production") and is rendered only as history.
- `owner_action.items` holds launch-relevant owner decisions only. Long-term Travel OS items stay in the `waiting` collection (see open question Q1).
- When `path_to_live` and `active_now` change, update them in the same write as `orchestration`, so the two never disagree.

---

## 4. Component map

Realisation: **one HTML file with hand-written CSS and vanilla JS**, the same as today. No React, Tailwind runtime, Radix or Base UI. shadcn/ui is adopted as **anatomy, semantic token vocabulary and interaction patterns**, re-expressed in plain HTML (see §5 for the reasons).

| UI element | shadcn/ui pattern | Single-file realisation | Accessibility |
|---|---|---|---|
| Header badge `LIVE CONTROL` | Badge (outline) | `<span class="badge badge-outline">` | text, not an image |
| Status cards (4) | Card (compact) + Badge | `<section aria-label="Status"><div class="card card-sm" role="group" aria-labelledby>`, 2 × 2 CSS grid at < 480 px, 4 columns at ≥ 720 px | status word printed. Dot is `aria-hidden`. Age as text. Card is not interactive; its detail lives in Technical details. |
| NEXT GATE line | Card footer / inline link | `<a href="#path">` to the path section | visible focus ring |
| Unsafe-mutation alert | Alert (destructive) | `<div role="alert" class="alert alert-destructive">` with title, description and a required-action line | `role="alert"` only while the condition is current; never left at `opacity:0` |
| Source-unreachable line | Alert (inline, destructive) | `<p role="status" class="alert-inline">` | `aria-live="polite"` |
| NEEDS YOUR DECISION | Card (emphasis) + Collapsible per item | `<section aria-labelledby="oa-h">` and, per item, `<button aria-expanded aria-controls>` toggling a details region | heading level 2. Count in the heading text. |
| NO OWNER ACTION REQUIRED | Badge (success) | one line, `role="status"` | word printed; green is not the only signal |
| Elevated warnings | Alert (warning) compact | `<ul class="alert-list">` | severity word as a prefix (`WARN`, `CRITICAL`) |
| ACTIVE NOW rows | Table rows / Item | `<ul role="list">` with rows in a 3-column grid (code, label + note, chip), age right-aligned with `tabular-nums` | row text order reads naturally: "A1 Vehicle category, REVIEW, 23 minutes" |
| PATH TO LIVE chain | Breadcrumb / Stepper (custom) + Tooltip → replaced by Collapsible | `<ol class="chain">` of `<li><button aria-expanded aria-controls aria-current="step">` pills joined by CSS arrows, wrapping. The note opens below the chain (no hover tooltip on touch). | `aria-current="step"` on the next gate. State word inside each pill. Ordered-list semantics carry the sequence. |
| Secondary sections | Accordion / Collapsible | native `<details><summary>` (keyboard, `open` state and find-in-page come free). Summary text carries counts, e.g. `STALE: 5`. | Summaries are 44 px tall with a focus ring. A chevron rotates via CSS, with no transition under reduced motion. |
| Separators | Separator | `<hr class="sep" aria-hidden="true">` or `border-block-start` | none |
| All lanes / History lists | Table (stacked on mobile) | existing strip and events markup restyled: `current_step` clamped to 2 lines with full text in the body; event `result` behind a per-event toggle | `line-clamp` only with a visible "more" toggle; nothing becomes unreachable |
| Refresh | Button (outline, sm) | `<button id="refreshBtn" class="btn btn-outline">` min 44 × 44 | disabled state announced via `aria-busy` on the status row |
| Skeletons | Skeleton | fixed-height blocks with the `--muted-bg` token; no shimmer under reduced motion | `aria-hidden="true"` |
| Roadmap (RTL) | none (existing) | existing markup and logic inside `<div dir="rtl" lang="ar">`. Operational codes inside it wrapped in `<bdi>` / `.code-en`. | logical properties (`margin-inline-*`) kept |

**Tokens.** The brand stays: teal accent `#0e6f78` (dark `#4fb7bf`), IBM Plex Sans / Plex Sans Arabic / Plex Mono. Token names are mapped onto shadcn's semantic pairs (`--background/--foreground`, `--card`, `--muted/--muted-foreground`, `--border`, `--ring`, `--destructive`) plus state pairs `--ok`, `--warn`, `--run`, `--crit`, each with a `-soft` surface. Light-mode state-text values are darkened to reach ≥ 4.5:1 on their soft surface:

| Token | Current | Proposed | Ratio on soft surface |
|---|---|---|---|
| `--wait` / warn | `#a2650c` (3.98) | `#8a5508` | 5.18 |
| `--done` / ok | `#2f7d4a` (4.21) | `#276b3f` | 5.36 |
| `--prog` / run | `#0b6fa8` (4.49) | `#0a6396` | 5.34 |
| `--pending` (dots, non-text) | `#8a98a2` (2.96 on white) | `#7a8892` | 3.64 |

The dark-mode values already pass and stay. Colours remain CSS tokens on `:root`, with the `prefers-color-scheme` block guarded by `:root:not([data-theme="light"])` and repeated under `:root[data-theme="dark"]`. `body` gets an explicit background.

**Accessibility rules (Phase 2 acceptance):**

- Every state is printed as a word; colour is never the only signal.
- Visible `:focus-visible` ring using `--ring`.
- `aria-expanded` on every custom toggle; native `<details>` elsewhere.
- One `role="alert"` region, used only for a current unsafe mutation.
- `role="status"` for freshness and sync changes, with a polite announcement that throttles to one message per state change (no 1 s tick announcements).
- Touch targets ≥ 44 px.
- Body text ≥ 15 px and labels ≥ 12 px.
- `prefers-reduced-motion: reduce` disables the RUNNING pulse and the chevron transitions.
- No horizontal scroll at 320 px.
- Heading order h1 → h2 per section.
- `lang` / `dir` set on every Arabic block.

---

## 5. Toolchain adoption check

Checked 2026-10-07 from this session. `ui.shadcn.com`, `uiverse.io`, `tailwindcss.com` and `cdn.jsdelivr.net` are blocked by the session's egress proxy. Official material was therefore read from the projects' GitHub repositories where possible. Items that could not be verified are marked **NOT VERIFIED**.

| Tool | Current official material (cited) | Licence | What DUX adopts | Footprint | A11y / perf implications |
|---|---|---|---|---|---|
| **shadcn/ui** | The repo README: "A set of beautifully designed components that you can customize, extend, and build on" ([github.com/shadcn-ui/ui](https://github.com/shadcn-ui/ui)). The docs index: "This is not a component library. It is how you build your component library." and "Open Code" ([docs index source](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/(root)/index.mdx)). The changelog "July 2026 – Base UI as the Default" (2 July 2026) says Base UI is now the default and "Radix is not being deprecated" ([source](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx)). The changelog directory also lists entries for React Aria (2026-07), Toast (2026-07) and others through 2026-09 ([listing](https://github.com/shadcn-ui/ui/tree/main/apps/v4/content/docs/changelog)); their contents were not read. Theming uses semantic CSS variables with background/foreground pairs, `:root` and `.dark` blocks, and OKLCH defaults ([theming source](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/(root)/theming.mdx)). The Accordion is built on a primitive library and follows the WAI-ARIA pattern ([accordion source](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/components/radix/accordion.mdx)). | **MIT**, © shadcn ([LICENSE.md](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md)) | **Pattern and token vocabulary only**: component anatomy (Card, Badge, Alert, Accordion/Collapsible, Separator, Skeleton), semantic token naming, variant names. No shadcn source is copied. If Phase 2 copies any class strings or markup verbatim, the MIT notice goes into an HTML comment. | **0 KB third-party JS.** shadcn components are React + Tailwind with Base UI / Radix / React Aria primitives. They would need React UMD plus a primitive library; UMD availability of the primitives on the allowed CDNs is **NOT VERIFIED**. A build step would also conflict with the single-file artifact. | Native `<details>` and `button[aria-expanded]` cover the disclosure patterns we need. A keyboard and screen-reader test replaces the guarantee the primitives would give (§7). |
| **Tailwind (CDN)** | `cdn.tailwindcss.com` is on the artifact CSP allow-list. The official Play CDN page could not be fetched (blocked), so its production-use guidance is **NOT VERIFIED** here. | MIT (per repo badge; not re-read) | **Not adopted.** | It would add a runtime CSS compiler script to every load, plus a flash of unstyled content on slow mobile connections. Hand-written CSS is a few KB and already exists. | Removes a third-party runtime dependency from a monitoring page |
| **Uiverse** | The Galaxy repo is "an automated archive of over 3,000 community-created UI elements" from Uiverse.io. "All UI elements in this repository are available under the MIT License"; attribution to the creator and Uiverse.io is encouraged but not required ([github.com/uiverse-io/galaxy](https://github.com/uiverse-io/galaxy)). uiverse.io itself: **NOT VERIFIED** (blocked). | **MIT** (collection statement); per-element provenance varies by community author | **Reference only** for 2–3 restrained interactions: pressed state of accordion summaries, focus ring offset, chip hover on desktop. No snippet is planned. Any copied snippet gets a comment naming its creator and Uiverse, plus the MIT notice, and must pass reduced-motion and contrast checks. | 0 KB (CSS written from scratch) | Community elements often ship animation without reduced-motion handling or with `div` buttons, so every reference is re-implemented accessibly |
| **GetLayers** | The official site could not be identified or reached: `getlayers.io` does not resolve, and the directory and extension listings are blocked. Search-result summaries (third-party, **NOT VERIFIED**) describe a paid design-resource library of landing pages, sections, Three.js scenes, video backgrounds and AI prompts, with source files on "eligible plans" and "licensed layers". | **NOT VERIFIED** (appears plan-dependent) | **Visual-hierarchy principles only**: layered surfaces (page → card → emphasis card), strong scale contrast between status words and metadata, restrained depth (1 shadow level, used only on the owner-decision card). **No** assets, prompts, scenes or video, which also respects "no Three.js". | 0 KB | Avoids heavy media, WebGL and motion on a phone-first monitoring page |
| **IBM Plex fonts** (existing) | Google Fonts stylesheet already loaded by the live page | SIL OFL as published on Google Fonts (not re-read in this session) | Kept. Weights trimmed to those used: Sans 400/600, Sans Arabic 400/600, Mono 500/600 | Reduces font payload against today's 400/500/600/700 × 2 + Mono × 3 | `display=swap`, with system fallbacks kept |
| **Three.js** | none | none | **Excluded** (owner) | none | none |

---

## 6. Before / after wireframes (≈ 375 px)

### 6.1 Current first screen (live data, 2026-10-07 ~18:40 Cairo)

```
┌───────────────────────────────────────────┐
│ مؤشر Travel OS             [LIVE CONTROL] │
│ LAST DATA UPDATE 18:36:12 · 4m ago        │
│ (status/current)                          │
│ LAST UI REFRESH ● 18:40:03 · 2s ago       │
│ every 10s  [Refresh]                      │
│┌─────────────────────────────────────────┐│
││PRODUCTION MUTATED  PRODUCTION PHASE1+2  ││  ← red, permanent (F1)
││COMPLETE · Transfer Step15 reports a     ││
││Production mutation · Travel Hub core    ││
││closure (Lane C) reports a Production    ││
││mutation                                 ││
│└─────────────────────────────────────────┘│
│┌─────────────────────────────────────────┐│
││STATUS MAY BE STALE  Transfer Step15 (2h ││  ← amber, 14 items (F7)
││ 11m, limit 20m) · UOI-1 (4d, limit 120m)││
││ · P14-J (4d, …) · Theme Reskin (1d …) · ││
││ Travel Hub core closure (2d …) · Hotel  ││
││ geo … (2d …) · Travel OS OS-0 … · OS-1 …││
││ · OS-2 … · OS-3 … · OS-4 … · Inquiry …  ││
││ · Content & Search OS … · Roadmap &     ││
││ owner items (4d, limit 360m)            ││
│└─────────────────────────────────────────┘│
│┌ LIVE NOW ───────────────────────────────┐│  ← nothing is running (F4)
││WORKSTREAM   Public Transfer Booking …   ││
├┴──────────────── fold ──────────────────┴┤
   CURRENT STEP / STATUS / SOURCE / LAST RESULT / NEXT STEP /
   BLOCKER / PRODUCTION STATE / CURRENT SHA / UPDATED …
   Production strip · 17 workstream rows · 10 events …
   … Arabic roadmap … مستني منك (7 long-term items, F5)
```

### 6.2 Proposed first screen (same moment; owner action absent)

```
┌───────────────────────────────────────────┐
│ Travel OS                  [LIVE CONTROL] │
│ Data 18:35 · 5m ago    UI 18:40:03 · 2s ⟳ │
├───────────────────────────────────────────┤
│ ┌ PRODUCTION ─────────┐┌ PUBLIC BOOKING ──┐│
│ │ ● SAFE              ││ ○ OFF            ││
│ │ T2 ON · verif. 17h  ││ not authorized   ││
│ └─────────────────────┘└──────────────────┘│
│ ┌ CONTROL SYNC ───────┐┌ DATA FRESHNESS ──┐│
│ │ ● SYNCED            ││ ● LIVE           ││
│ │ head 81bba56 · 5m   ││ last write 5m    ││
│ └─────────────────────┘└──────────────────┘│
│ NEXT GATE TO LIVE ▸ A1 · Lane E review    │
├───────────────────────────────────────────┤
│ ● NO OWNER ACTION REQUIRED · 18:35        │
├───────────────────────────────────────────┤
│ STALE  Transfer Step15 record · 2h 11m    │  ← elevated: critical-path stale
├───────────────────────────────────────────┤
│ ACTIVE NOW                                │
│ A1   Vehicle category   [REVIEW]     28m  │
│ PI   Permit interim  [READY AFTER A1]     │
│ G3   S1 rates           [REVIEW]     32m  │
│ G5   Docs S3       [READY / ADOPTION]     │
│ A3   Luggage            [WAITING]         │
├──────────────────── fold ─────────────────┤
│ PATH TO LIVE                              │
│ (A1 RUNNING)→ PI WAITING → REGION-S1      │
│ WAITING → A2 WAITING → A3 WAITING →       │
│ SEATS WAITING → W-RUNTIME BLOCKED →       │
│ W-RATES BLOCKED → G4 SHADOW WAITING →     │
│ PUBLIC ON BLOCKED                         │
├───────────────────────────────────────────┤
│ ▸ STALE: 5                                │
│ ▸ Warnings (1)                            │
│ ▸ Production history (3)                  │
│ ▸ Evidence                                │
│ ▸ History (60)                            │
│ ▸ All lanes (17)                          │
│ ▸ Technical details                       │
├───────────────────────────────────────────┤
│ ▸ خارطة المراحل P0 ← P15            (RTL) │
└───────────────────────────────────────────┘
```
`( )` marks the next gate, which gets an outline and `aria-current="step"`. STALE: 5 applies the fallback rule to today's data: 13 age-stale minus 8 at rest. Once Travel OS sets `tier`, items marked archived (e.g. os0/os1) drop out of the count. Warnings (1) is the `review` record contradicting `lane_sync` (F8); Travel OS writes it to `warnings`, because the UI does not infer contradictions. All state values shown are illustrative until Travel OS writes `active_now` / `path_to_live`.

### 6.3 Variant: owner decision present (card replaces the green line)

```
├───────────────────────────────────────────┤
│ ┏ NEEDS YOUR DECISION (1) ━━━━━━━━━━━━━━┓ │
│ ┃ OD-SEAT-LIMIT · blocks A2 freeze      ┃ │
│ ┃ Which source sets the per-category    ┃ │
│ ┃ seat limit?                           ┃ │
│ ┃ Recommended: B           [Details ▾]  ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
├───────────────────────────────────────────┤
│ ACTIVE NOW …                              │
```

### 6.4 Expanded section example: `STALE: 5` opened

```
│ ▾ STALE: 5                                │
│   CRITICAL PATH        (also elevated)    │
│   Transfer Step15   WAITING   2h 11m      │
│     limit 20m · G3 FROZEN 15c7ea19 → E    │
│   SUPPORTING                              │
│   Hotel geo (Lane F)   WAITING     2d 3h  │
│   Core closure (Lane C) READY      2d 20h │
│   OS-0 close P0     WAITING_OWNER  3d 5h  │
│   OS-1 P1 decisions WAITING_OWNER  3d 5h  │
│   ▸ AT REST · not counted (8)             │
│     uoi1 HOLD · theme HOLD · content_os   │
│     HOLD · p14j BASELINED · os2–os4       │
│     REVIEW_PASS · inquiry PASS            │
│   ▸ Roadmap headline (board/summary) 5d   │
```
Each row expands to the existing facts list (`factsList()`). Ages are shown as text with `tabular-nums`.

### 6.5 Variant: current unsafe mutation (the only red banner)

```
│ ┌ PRODUCTION ─────────┐┌ PUBLIC BOOKING ──┐│
│ │ ■ UNSAFE            ││ ■ ON · NOT AUTH. ││
├───────────────────────────────────────────┤
│█ CURRENT UNSAFE PRODUCTION MUTATION      █│
│█ Public booking ON without authorization █│
│█ detected 18:41 · source BUILDER direct  █│
│█ Required: stop + rollback per runbook   █│
├───────────────────────────────────────────┤
│ NEEDS YOUR DECISION …                     │
```

A static HTML version of 6.2 (light and dark, wrapping chain, native disclosure) is in the scratchpad at `dux/wireframe.html`. It is for review only and is not published.

---

## 7. Phase 2 plan (separate reviewed successor)

### 7.1 Steps

| # | Step | Owner | Output |
|---|---|---|---|
| 1 | Travel OS writes the additive fields in §3.2 (data only; no UI change). It fixes F3 (`production.live`) first. | Travel OS | fields present in `status/current` |
| 2 | Lane U builds `dux-successor.html`: the same single file, the same `db` read paths and poll cadence, a hand-written token CSS, and the existing Arabic roadmap code moved over unchanged. Fallbacks follow §2.2–2.3. | Lane U | local file |
| 3 | **Preview build**: the same file with `window.claude.use('db')` stubbed by an embedded **static, sanitized snapshot**. The snapshot drops session ids, operator names and free-text personal references; `production_lock.last_window.authorized` currently contains an operator name and must be redacted. It ships as a **separate private preview artifact**, without the `db` capability. | Lane U → Travel OS publishes | preview URL |
| 4 | Scenario fixtures: the same preview, switched by a bare `#scenario` anchor (`#normal`, `#owner`, `#unsafe`, `#degraded`, `#unreachable`, `#stale`, `#legacy` = new fields absent) | Lane U | same preview |
| 5 | **Independent review** against the checklist in §7.2 and the accessibility rules in §4 | Reviewer | review record (GO / CONDITIONAL / NO-GO) |
| 6 | After GO: Travel OS republishes the successor to the **same artifact URL** (`N7LJatAD4ohJNrvubti27y`), keeping the declared capability `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}` unchanged. The page stays read-only. | Travel OS | live version id recorded |
| 7 | Post-publish check: one live read, with the chips matching `status/current` by eye. Rollback means republishing the previous HTML, which is kept in the repo as `docs/control-center/dashboard/LIVE-<version>.html`. | Travel OS | event `ctl-dux-live-…` |

### 7.2 Test checklist

| Area | Check |
|---|---|
| Mobile 375 px | The four questions are answered above the fold. No horizontal scroll at 320 / 375 / 414 px. 16 px side gutter. Touch targets ≥ 44 px. |
| Desktop ≥ 1024 px | The status row is 4 columns. Secondary sections may sit in two columns. The roadmap is open by default. |
| Dark mode | System dark, explicit `data-theme="dark"`, and explicit light on a dark OS. All state pairs ≥ 4.5:1 (text) and ≥ 3:1 (dots and borders). |
| RTL section | The Arabic roadmap renders RTL with Plex Sans Arabic. Embedded codes (`P0`, `MVP`, SHAs) are isolated and keep LTR order. The page as a whole stays LTR. |
| db unreachable | 1–2 failures → `RETRYING`. ≥ 3 → `UNREACHABLE` plus `LAST KNOWN hh:mm` on every chip. Recovery clears it without a reload. |
| Stale | `STALE: n` counts only non-archived, non-at-rest items. Critical stale items are elevated individually. At-rest items are listed but not counted. |
| Sync degraded | `local_only_commits` non-empty → `DEGRADED` even if `state` says `SYNCED`. Commit SHAs are listed in Warnings. |
| Owner action | Present → card with count. Explicit `[]` → green line. Absent → grey `NOT RECORDED` (never green). |
| Production | Known history (`workstreams.*.production_mutation`, `production.history`) never turns anything red. `current_unsafe_mutation` non-null → red chip plus `role="alert"`. `T2 ON` is neutral. An open authorized window → `WINDOW OPEN` (blue). |
| Legacy data | With the new fields absent, the page still renders: verbatim lock state, `parallel_now`, the `critical_path` list, no false alarms. |
| Signed out | `NOT AVAILABLE` and no coloured chips |
| Keyboard / SR | Tab order follows the visual order. `aria-expanded` toggles. One alert region. Announcements are throttled. VoiceOver iOS and TalkBack pass. |
| Reduced motion | No pulse and no transitions |
| Performance | No third-party JS. Fonts are the only external request. The first render needs no data read (skeletons). The 1 s ticker updates text nodes only. |
| No-inference | The UI never derives SAFE, PASS, SHA or review verdicts from other fields (`no_inference_rule`). |

### 7.3 Non-goals

- No change to the Transfer runtime path, Production, booking-status, T1, G3 / G5 artifacts, or any lane's work. DUX never blocks A1 / PI / REGION-S1 / A2 / A3 / seats / W-RUNTIME / W-RATES.
- No writes from the page. No new capabilities (`user`, uploads, assistant questions). No interactive owner approvals in the UI.
- No Three.js, WebGL, video backgrounds, or paid template assets.
- No removal of engineering information: every current field remains reachable under Evidence, All lanes, History or Technical details.
- No change to the Arabic roadmap logic or the `phases` / `waiting` / `log` / `board` data shapes.

### 7.4 Open questions for the owner (new product decisions only)

1. **Owner-action scope.** Should the long-term Travel OS items in the Arabic list `مستني منك` (hosting/backup, domain, OD-06/OD-19, OD-25A–C …) count toward **NEEDS YOUR DECISION** on the home screen? Or should they stay in the roadmap section only? Proposed: roadmap only, with the card limited to launch-relevant items.
2. **Bilingual first screen.** Should status words carry short Arabic secondary labels (e.g. `SAFE · آمن`), or stay English-only above the roadmap?
3. **GetLayers reference.** Its licence and official site could not be verified. Should DUX use a specific GetLayers layer or account the owner already holds as the visual reference? Otherwise it proceeds on principles only, with no assets.
