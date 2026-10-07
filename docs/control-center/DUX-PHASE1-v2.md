# DUX — Control dashboard UX successor · Phase 1 (v2)

Track: **DUX**, a separate non-critical frontend track. Writer: Lane U (Claude Code builder, owner-approved). Reviewer: independent (the writer never self-approves).
Supersedes: `DUX-PHASE1-v1.md` (ac88e13). Answers: `DUX-PHASE1-REVIEW-v1.md` (e3d011a, ACCEPT_WITH_CONDITIONS 5 / 11 / 12) and the controller decisions in `DUX-CONTROL-v1.md` (f3c7363).
New owner input folded in: **OWNER DIRECT — TRAVEL OS DASHBOARD / LANE U: Executive Feature Completion Matrix + Final Mobile Control UX** (2026-10-07, received ≈16:00Z; cited below as **owner LU §n**).
Scope: design deliverables only. No artifact publish of the successor, no Phase 2 database writes, no Production contact, no change to the Transfer runtime path (A1 / PI / REGION-S1 / A2 / A3 / seats / G3 / G5 / W-RUNTIME / W-RATES).
Production: NO.

Inputs (pinned, read-only):

| Input | Identity |
|---|---|
| Live page | artifact `N7LJatAD4ohJNrvubti27y`, version `1790996145-d0f7`, contract 0.2.66, capability `db` (read view, write owner) |
| `status/current` | version **528**, `updated_at` 2026-10-07T15:57:00Z, schema `travel-os-live/4` |
| `status/current/events` | latest 40 by `at`, newest `ctl-dux-review-20261007T1557Z` |
| Control record | `DUX-CONTROL-v1.md` @ f3c7363 · review `DUX-PHASE1-REVIEW-v1.md` @ e3d011a · design v1 @ ac88e13 |
| Owner baseline | `dashboard/FEATURES-OWNER-BASELINE-v1.json` (this delivery): 45 rows transcribed verbatim from owner LU §5 |

---

## 0. What v2 changes

### 0.1 Blocking findings

| ID | v1 problem | v2 resolution | Where |
|---|---|---|---|
| **B1** | Second owner-action source; green with no freshness or consistency check | **One register**: `orchestration.owner_decisions_required` upgraded in place to structured items (string `id` kept). `owner_action` is **not** introduced. Green only when the register is an explicit `[]`, written in the same batch as its `owner_decisions_as_of`, within the freshness window, **and** every id in `open_owner_questions.transfer_open` is either in the register or listed in `open_owner_questions.no_action_ids`. Otherwise grey **OWNER ACTIONS NOT CONFIRMED** with the reason. | §2.5, §3.2 |
| **B2** | New `path_to_live` / `active_now` beside existing fields; free-text state mapped by the UI | **Existing paths extended additively**: `orchestration.path_to_live[]` gains `code` (DONE / RUNNING / READY / WAITING / BLOCKED), `label`, `next`, `as_of`; existing `stage` ids and `state` strings untouched. `orchestration.active_now[]` supersedes `parallel_now` (verbatim fallback). Transition fallback renders `orchestration.path_to_live` verbatim and **neutral** — never `critical_path[]`, never a UI mapping of free text. | §2.6, §2.7, §3.2 |
| **B3** | PRODUCTION chip not fail-safe | Rules rewritten exactly as the review proposes (first match wins), adding `production.safety_as_of` and amber **MUTATION REPORTED · UNCLASSIFIED**. Every undefined combination falls to neutral **NOT RECORDED**. The fields Travel OS still has to write are named. | §2.1, §3.2 |
| **B4** | Roadmap metric unlabelled; MVP meter reads as Transfer completion | Every roadmap meter and the track labelled **ROADMAP COMPLETION ESTIMATE** + Arabic (`تقدير اكتمال خارطة المراحل`) + one-line explanation; MVP meter renamed so it cannot be read as Transfer completion. Logic and data shapes unchanged. Check: no roadmap % in the first viewport or next to PRODUCTION / PUBLIC BOOKING. (Already in hotfix H1.) | §1 row 9, §6 |
| **B5** | Future-dated stamps inside a 10-min tolerance become "latest"; skew hidden | Tolerance **60 s**. A stamp later than device clock + 60 s is never Last data update / DATA FRESHNESS; it stays visible, unaltered, tagged **FUTURE-DATED +4m · clock skew**, counted in the DATA FRESHNESS subtext, and named in Warnings with both readings (record time vs this device). A negative age never prints "0s ago". (Already in hotfix H1, except the Warnings line.) | §2.4, §7 |

### 0.2 Medium findings

| ID | Resolution |
|---|---|
| M1 | Clause dropped. Unreachable data never raises red: DATA FRESHNESS UNREACHABLE + LAST KNOWN chips; open window reads `WINDOW OPEN · LAST KNOWN hh:mm`. |
| M2 | CONTROL SYNC green needs `control_sync.updated_at` within `control_sync.confirm_within_minutes` (default 720); else neutral `HEALTHY · as of <age>` with amber age. |
| M3 | Never render `production_lock.last_window.authorized`. Preview snapshot built by an **allow-list** of rendered fields; automated pre-publish scan (`session_`, owner name / handle, e-mail, phone, passport-like patterns) must return 0. |
| M4 | Answered by the owner (owner LU §13): see §5 — patterns-only realisation (Option A). |
| M5 | At-rest comes from data (`workstreams.*.tier` = `critical` / `supporting` / `archived`, or `at_rest: true`). Until written, the UI rule is labelled "(UI rule, until tier is written)". At-rest never applies to `tier = critical`. WAITING_OWNER counted like WAITING. |
| M6 | Preview stubs `window.claude.use('db')` with the same API shape replaying the sanitized snapshot, with throw / slow / revoked injectors. `revoked` / `not_granted` → `NOT AVAILABLE · access revoked`. Post-publish check is a listed field-by-field checklist with a 15-minute rollback timebox (§8). Contract and capability unchanged and recorded. |
| M7 | Checklist extended (§8.3) with fixtures `#reported #conflict #sync-stale #revoked #owner-stale #skew #legacy #features-unpublished #features-filter`. |
| M8 | Every green-capable field gets its own `*_as_of` written in the same batch (§3.2). The UI counts items itself and never reads stored counts. Data defects for Travel OS listed in §3.4. |
| M9 | Owner items render one line each (`id · short title · blocks`), at most 2 visible then `+n`; question and recommendation behind the per-item toggle. Verified against the 15:42Z state (2 items) in §1.2. |
| M10 | Vocabulary HEALTHY / DEGRADED; anything else verbatim neutral. `control_sync.history[]` and incidents render only under Evidence / History, never in the chip. No parallel `since` fields: reuse `history[]`. |
| M11 | Owner order adopted exactly; Production history is a labelled group inside Evidence and History; no elevated band between owner action and Active now; Roadmap collapsible sits before Technical details. |

### 0.3 Low findings

L1 inputs pinned by version / commit (table above) · L2 F11 corrected: event results reach 3,989 characters · L3 Lane E activity cited from `orchestration.lane_e_queue` / `work_items`, not `lane_sync` · L4 only recorded values or values marked HYPOTHETICAL · L5 `--pending` → `#74828c` (≥3:1 on `--muted`) · L6 path pills 44 px, ARIA on every pill · L7 full header labels "Last data update" / "Last UI refresh" · L8 exact `=== "AUTHORIZED"`; missing record while ON → red · L9 citations quoted verbatim or unquoted · L10 roadmap summary carries `مستني منك (n)` · L11 Plex Sans Arabic keeps 500 / 700 · L12 one throttled announcer node, ages outside it.

### 0.4 Owner LU directive coverage

| Owner LU § | Requirement | v2 |
|---|---|---|
| 1 | 5-second first mobile viewport: header, 4 compact cards, owner action, active now (4–6), path to LIVE | §1 |
| 2 | **SYSTEM FEATURE COMPLETION** section (Arabic نسبة اكتمال مكونات النظام), different from the roadmap; desktop table, mobile compact rows, expand for evidence, clean with 40+ modules | §4 |
| 3 | Lightweight group filters, critical/current first, "Show all features" | §4.4 |
| 4 | Authoritative feature-progress data model owned by Travel OS; dashboard read-only; traceable previous % → new % with reason, source, timestamp; % may decrease | §3.3, §4.6 |
| 5 | Initial owner baseline, reconciled by Travel OS before publication, meaning of a % never silently reinterpreted | §4.7, baseline file |
| 6 | Row = name · % · small bar · short status; colour = STATE not %; a 25 % module is not an incident | §4.2, §4.3 |
| 7 | Subtle CRITICAL PATH marker; non-critical modules never look blocked because Transfer is the priority | §4.5 |
| 8 | Roadmap kept, labelled ROADMAP COMPLETION ESTIMATE, never merged with system / Transfer / Public Booking metrics | §6 |
| 9 | T2 ON is approved state; red only for a current unexpected, unsafe or unauthorized mutation; history to History / Evidence | §2.1, §2.2 |
| 10 | STALE counter, expand for details, only critical-path stale promoted | §2.8 |
| 11 | Latest 3–5 concise events; View history / evidence / technical details; nothing deleted | §1 row 6, §7 |
| 12 | Phase 2 only after Phase 1 review passes; separate reviewer verifies the 10 listed areas | §8 |
| 13 | shadcn/ui as reference/foundation where appropriate; Uiverse restrained; GetLayers hierarchy; no Three.js; no framework migration for appearance | §5 |
| 14 | Executive control centre feel; reviewed preview/screenshot for owner visual acceptance before the live page is replaced; no Production authorization implied | §8.1 |

---

## 1. Information architecture

### 1.1 Order (owner 15:51Z §8 + owner LU §1/§11/§14)

| # | Section | Content | Answers |
|---|---|---|---|
| 0 | **Header** | `Travel OS` · `LIVE CONTROL` badge · **Last data update** `hh:mm · age` · **Last UI refresh** `hh:mm:ss · age` · Refresh (44 × 44) | — |
| 1 | **Status cards** (2 × 2 on phone, 4 columns ≥ 720 px) | **PRODUCTION · PUBLIC BOOKING · CONTROL SYNC · DATA FRESHNESS**: status word, one subtext line, age | safe now? sync? public booking? |
| 2 | **Critical slot** (normally empty) | Red **CURRENT UNSAFE PRODUCTION MUTATION** (`role="alert"`), only per §2.1 / §2.2 | — |
| 3 | **OWNER ACTION** | **NEEDS YOUR DECISION (n)** (one line per item, max 2 + `+n`) · or small green **NO OWNER ACTION REQUIRED · checked hh:mm** · or grey **OWNER ACTIONS NOT CONFIRMED** | needs a decision? |
| 4 | **ACTIVE NOW** | 4–6 rows: code · label · state word · lane · age; `+n more ▸` | running? |
| 5 | **PATH TO LIVE** | A1 → PI → REGION-S1 → A2 → A3 → Seats → W-RUNTIME → W-RATES → G4 SHADOW → PUBLIC ON; next gate outlined (`aria-current="step"`) | what blocks LIVE? |
| 6 | **LATEST** | 3–5 concise event lines (time · workstream · step · status word · source badge); links **View history · View evidence · View technical details** | what just happened? |
| 7 | **SYSTEM FEATURE COMPLETION** · نسبة اكتمال مكونات النظام | Critical-path modules first, filter chips, **Show all features (45)** | platform progress |
| 8 | Collapsibles, in the owner's order | **Warnings (n)** · **Stale (n)** · **All workstreams (n)** · **Evidence** (incl. Production history group) · **History** · **Roadmap — ROADMAP COMPLETION ESTIMATE · مستني منك (n)** · **Technical details** | — |

No roadmap percentage appears in rows 0–7. The STALE counter lives in the DATA FRESHNESS subtext (`STALE 11 ▸` jumps to row 8 Stale); only a critical-path stale item is promoted, as the first row of the Warnings summary, which is then open by default.

### 1.2 First mobile viewport (375 × ~640), recorded data of 2026-10-07 15:57Z

```
┌───────────────────────────────────────────┐
│ Travel OS                   [LIVE CONTROL]│
│ Last data update 18:57 · 4m               │
│ Last UI refresh 19:01:20 · 2s       [⟳]   │
├───────────────────────────────────────────┤
│┌ PRODUCTION ────────┐┌ PUBLIC BOOKING ───┐│
││ ● SAFE             ││ ○ OFF             ││
││ T2 ON · verif. 18h ││ not authorized    ││
│└────────────────────┘└───────────────────┘│
│┌ CONTROL SYNC ──────┐┌ DATA FRESHNESS ───┐│
││ ● HEALTHY          ││ ● LIVE            ││
││ head f3c7363 · 4m  ││ STALE 11 ▸        ││
│└────────────────────┘└───────────────────┘│
├───────────────────────────────────────────┤
│ NEEDS YOUR DECISION (2)                   │
│ OD-LARGE-VEHICLE-INFANTS · A2 interim  ▾  │
│ OD-DUX-SHADCN · dashboard build        ▾  │
├───────────────────────────────────────────┤
│ ACTIVE NOW                                │
│ A1   Vehicle category   REVIEW       46m  │
│ G3   S2 rates           FROZEN        4m  │
│ G5   Docs S3            REVIEW QUEUED     │
├────────────────── fold ───────────────────┤
│ PATH TO LIVE                              │
│ (A1 REVIEW) → PI READY AFTER A1 → …       │
```

PRODUCTION SAFE requires `production.safety_state` (not yet written; until then the card reads **NOT RECORDED** + lock state verbatim). Values in ACTIVE NOW are the recorded `work_items` notes and are HYPOTHETICAL as structured rows until Travel OS writes `orchestration.active_now`. OD-DUX-SHADCN is shown as recorded at 15:57Z; owner LU §13 answers it (§5), so Travel OS is expected to close it.

### 1.3 Desktop (≥ 1024 px)

Status cards in 4 columns; OWNER ACTION and ACTIVE NOW side by side; PATH TO LIVE full width; SYSTEM FEATURE COMPLETION as a table `Feature / Module · Current % · Status` with the bar inside the % cell; collapsibles may sit in two columns; Roadmap open by default.

---

## 2. Normative state rules (first match wins; the UI never infers beyond these)

### 2.1 PRODUCTION card

| Order | Word / colour | Rule |
|---|---|---|
| 1 | **UNSAFE** red + critical-slot alert | `production.current_unsafe_mutation` is non-null, **or** `production.safety_state === "UNSAFE"` |
| 2 | **UNSAFE** red + critical-slot alert | public booking is ON (§2.2 rule 1) without an exact `AUTHORIZED` record — an unauthorized mutation (owner LU §9) |
| 3 | **WINDOW OPEN** blue | `production_lock.authorized_window` is non-null, **or** `production.safety_state === "WINDOW_OPEN"` |
| 4 | **MUTATION REPORTED · UNCLASSIFIED** amber | an event or workstream report with `production_mutation === true` stamped after `production.safety_as_of` (or after `production.updated_at` while `safety_as_of` is absent), not future-dated. Shows the report time and source. Neither red nor green. |
| 5 | **SAFE** green | `safety_state === "SAFE"` **and** `current_unsafe_mutation === null` (explicit) **and** `safety_as_of` within `freshness.safety_confirm_within_minutes` (default 1440) **and** rule 4 did not fire |
| 6 | **NOT RECORDED** neutral italic | anything else (including `safety_state` missing, `UNSAFE` text without detail, `WINDOW_OPEN` with no lock window, `production_lock` missing). Transitional subtext: `production_lock.state` verbatim, e.g. NO MUTATION IN PROGRESS. |

Subtext (all states): `T2 <production.live.t2> · verified <age of production.live.verified_at>`; if older than `production.live.verify_stale_after_minutes`, append amber `UNVERIFIED <age>`. T2 ON, proxy PRESENT and maintenance ABSENT are **current state words, neutral** — never alarms. Known / completed windows (`production_lock.last_window`, `workstreams.*.production_mutation` history) render only inside Evidence → Production history and History (§7).

### 2.2 PUBLIC BOOKING card

| Order | Word / colour | Rule |
|---|---|---|
| 1 | **ON · NOT AUTHORIZED** red (also raises §2.1 rule 2) | `production.live.public_booking === "ON"` (or legacy `production.transfer_booking === "ON"`) and `pb107_plan.public_booking_on.state !== "AUTHORIZED"` (exact; missing counts as not authorized) |
| 2 | **ON** green | ON and `public_booking_on.state === "AUTHORIZED"` |
| 3 | **OFF** neutral | OFF; subtext = `public_booking_on.state` verbatim (`NOT AUTHORIZED` today) |
| 4 | **NOT RECORDED** neutral | missing |

### 2.3 CONTROL SYNC card

| Order | Word / colour | Rule |
|---|---|---|
| 1 | **DEGRADED** amber | `control_sync.state === "DEGRADED"` **or** `local_only_commits.length > 0`; subtext `n local-only` (never presented as durable) |
| 2 | **HEALTHY** green | `state === "HEALTHY"`, `local_only_commits` an explicit empty array, `control_sync.updated_at` within `control_sync.confirm_within_minutes` (default 720) |
| 3 | **HEALTHY · as of <age>** neutral, age amber | HEALTHY but older than the window |
| 4 | verbatim, neutral | any other value; missing → NOT RECORDED |

Subtext: `head <remote_head> · <age>`. `control_sync.history[]` (e.g. the 15:07–15:31Z DEGRADED period) is rendered only in History / Evidence.

### 2.4 DATA FRESHNESS card and clock skew

| Order | Word / colour | Rule |
|---|---|---|
| 1 | **NOT AVAILABLE** neutral | `claude.use('db')` resolves null, or a read rejects `revoked` / `not_granted` (`· access revoked`) |
| 2 | **UNREACHABLE** red-text, no alert | ≥ 3 consecutive failed reads; every other card greyed with `LAST KNOWN hh:mm` |
| 3 | **RETRYING** amber | 1–2 failed reads |
| 4 | **AGING** amber | newest valid record older than `freshness.expect_write_within_minutes` (default 360) |
| 5 | **LIVE** green | otherwise |

Valid record = any `updated_at` / `heartbeat_at` / event `at` that is **not later than device clock + 60 s**. Future-dated records are excluded, counted (`1 future-dated record`), kept visible and unaltered, tagged `FUTURE-DATED +4m · clock skew`, and named in Warnings as "record 15:44:00Z vs this device 15:40:12Z". Ages of future stamps print `FUTURE +4m`, never "0s ago". Subtext also carries `STALE n ▸` (§2.8).

### 2.5 OWNER ACTION (B1)

Source: `orchestration.owner_decisions_required` — the one register. Items: `{id, title, scope, blocks, recommendation, question, doc, raised_at, state}`; legacy string items render verbatim as `id`.

| Order | Display | Rule |
|---|---|---|
| 1 | **NEEDS YOUR DECISION (n)** card | ≥ 1 item with `state` OPEN (or a legacy string item). Count computed by the UI. One line per item (`id · title · blocks`), max 2 then `+n`; toggle shows question + recommendation + doc. |
| 2 | small green **NO OWNER ACTION REQUIRED · checked hh:mm** | register is an explicit `[]` **and** `orchestration.owner_decisions_as_of` ≥ `open_owner_questions.updated_at` and ≥ `orchestration.updated_at` **and** within `freshness.owner_action_confirm_within_minutes` (default 60) **and** every key of `open_owner_questions.transfer_open` is in the register or in `open_owner_questions.no_action_ids` |
| 3 | grey **OWNER ACTIONS NOT CONFIRMED · <reason>** | anything else (register missing, stale, or `transfer_open` lists ids neither in the register nor in `no_action_ids`) |

Scope (controller default §2.2): the card counts Transfer / launch decisions (including non-blocking ones). Long-term Travel OS items stay in the Arabic list and appear as a count link `+ 7 long-term items ▸` (link to Roadmap · مستني منك).

### 2.6 PATH TO LIVE (B2)

Source: `orchestration.path_to_live[]` in its recorded order. Each stage renders `stage` + state word from `code` (DONE green · RUNNING blue · READY green-outline · WAITING neutral · BLOCKED red-text with reason) and `state` as the note. Next gate = item with `next: true` (exactly one; if zero or more than one → no outline + Warnings line). **Transition**: while `code` is absent, the chain renders each `stage` with its `state` string verbatim, neutral, no colour. `critical_path[]` is never used.

### 2.7 ACTIVE NOW (B2)

Source: `orchestration.active_now[]` (`{id, label, code, note, lane, since}`; max 6 shown). Transition fallback: `orchestration.parallel_now[]` verbatim, neutral rows. Empty explicit array → "Nothing running · next: <next gate>".

### 2.8 STALE (M5, owner LU §10)

Count = workstreams whose last touch is older than their window and that are not at rest. At rest = `tier === "archived"` or `at_rest === true` (data). Until `tier` is written: HOLD, PASS, REVIEW_PASS, BASELINED, SUPERSEDED are at rest — labelled "(UI rule, until tier is written)". `tier === "critical"` is never at rest. Display: `STALE n ▸` in DATA FRESHNESS; the Stale section lists CRITICAL PATH · SUPPORTING · AT REST (not counted). Only `tier === "critical"` stale items are promoted (first row of Warnings). No paragraph banners.

### 2.9 Feature state colours (owner LU §6)

| `features.*.state` | Word | Colour |
|---|---|---|
| DONE / ACCEPTED | as written | green |
| RUNNING / REVIEW | as written | blue |
| WAITING | WAITING | amber |
| BLOCKED | BLOCKED | red text + `blocker` short name |
| PLANNED / DEFERRED | as written | neutral |
| null / anything else | NOT RECORDED (or verbatim) | neutral italic |

The progress bar is always the same neutral accent tone. Colour never depends on the percentage; a low % is never red.

---

## 3. Data contract

### 3.1 One canonical source per answer

| Answer | Canonical path (existing unless marked NEW) |
|---|---|
| Production state | `production.live.*` (+ `production.safety_state`, `safety_as_of` NEW) |
| Current unsafe mutation | `production.current_unsafe_mutation` (exists, `null` today) |
| Public booking | `production.live.public_booking` + `pb107_plan.public_booking_on.state` |
| Sync | `control_sync.*` |
| Owner action | `orchestration.owner_decisions_required` (upgraded in place) + `owner_decisions_as_of` NEW |
| Active now | `orchestration.active_now[]` NEW (supersedes `parallel_now`) |
| Path to LIVE | `orchestration.path_to_live[]` (extended in place) |
| Latest / History | `status/current/events` |
| Feature completion | collection `features` NEW (§3.3) — never inside `status/current` (already 145 KB of a 256 KB limit) |
| Roadmap | `phases`, `board/summary`, `waiting`, `log` (unchanged) |

### 3.2 Additive writes by Travel OS (after Phase 1 passes; single controller batch; existing keys and string values untouched)

```jsonc
{
  "production": {
    "safety_state": "SAFE",                     // SAFE | WINDOW_OPEN | UNSAFE
    "safety_as_of": "2026-10-07T16:10:00Z"      // written with safety_state, every time it is confirmed
  },
  "freshness": {
    "safety_confirm_within_minutes": 1440,
    "owner_action_confirm_within_minutes": 60,
    "expect_write_within_minutes": 360
  },
  "control_sync": { "confirm_within_minutes": 720 },
  "open_owner_questions": { "no_action_ids": ["D-MAP"] },   // ids in transfer_open that need no owner action
  "orchestration": {
    "owner_decisions_as_of": "2026-10-07T16:10:00Z",
    "owner_decisions_required": [
      { "id": "OD-LARGE-VEHICLE-INFANTS", "title": "Lap infants vs large-vehicle totals", "scope": "TRANSFER",
        "blocks": ["A2 (interim fails closed)"], "recommendation": "A", "question": "…", "doc": "…", "raised_at": "…", "state": "OPEN" }
    ],
    "path_to_live": [
      { "stage": "A1", "state": "REVIEW", "code": "RUNNING", "label": "Vehicle category", "next": true, "as_of": "…" }
      // … keep every existing stage and its state string; add code / label / next / as_of
    ],
    "active_now": [
      { "id": "A1", "label": "Vehicle category", "code": "RUNNING", "note": "71a0d414 · Lane E review", "lane": "Lane E", "since": "…" }
    ]
  },
  "workstreams": { "<key>": { "tier": "critical" } }    // critical | supporting | archived
}
```

### 3.3 Feature-progress model (owner LU §4) — NEW collection, Travel OS writes only

`features/<feature_id>`:

| Field | Type | Meaning |
|---|---|---|
| `feature_id` | string | stable slug (never renamed; a rename is a new id + `superseded_by`) |
| `feature_name` | string | display name |
| `group` | enum | TRANSFER · OPERATIONS · COMMERCIAL · CRM · AI · INTEGRATIONS · SECURITY · FRONTEND · RELEASE / PRODUCTION · PLATFORM (PLATFORM proposed for Control Center, contracts, monitoring, reporting) |
| `progress_pct` | integer 0–100 | Travel OS's current figure |
| `state` | enum | DONE · ACCEPTED · RUNNING · REVIEW · WAITING · BLOCKED · PLANNED · DEFERRED (null = NOT RECORDED) |
| `status_summary` | string | short line, any language |
| `blocker` | string \| null | short name when BLOCKED |
| `critical_path` | boolean | on the path to Public Transfer LIVE |
| `order` | integer | display order inside its group |
| `updated_at` | ISO UTC | time of this value |
| `source_refs` | string[] | docs / events / commits supporting the figure |
| `evidence_state` | enum | OWNER_BASELINE_UNRECONCILED · RECONCILED · EVIDENCED |
| `confidence` | enum \| null | HIGH · MEDIUM · LOW |
| `history_count` | integer | for the "changes" link (UI also counts itself) |

`features/<feature_id>/history/<event_id>` (append-only; one per change):

`{ at, previous_pct, new_pct, previous_state, new_state, reason, source_event, source_refs, decided_by, source_mode }`

Write rules for Travel OS:
1. A % changes only on: frozen implementation, independent review result, accepted gate, verified Production evidence, owner-approved scope completion, or authoritative Control Center evidence (owner LU §4). Never because something "looks nearly finished".
2. Every change = one batch: update `features/<id>` + add one `history` doc with previous and new values, reason, source and timestamp. A decrease is valid and must carry its reason.
3. Lanes never write `features`; lanes report events, Travel OS decides.
4. `features_meta/current` holds `{ updated_at, reconciled_at, row_count, schema }`; the UI shows `Feature matrix as of <age>` and warns when `reconciled_at` is missing.

### 3.4 Data defects Travel OS should correct (from the review, M8)

- `production_lock.updated_at` (2026-10-05T04:24:28Z) predates its own `last_window.closed_at` (21:41:46Z).
- `open_owner_questions.count` disagrees with `transfer_open` (the UI will count itself).
- `orchestration.frontend_toolchain.threejs` says "optional immersive layer later"; owner record is "no Three.js" for the dashboard (owner LU §13: "Three.js = NOT required here").
- `orchestration.frontend_toolchain.qwen3_max` says "preferred writer"; owner LU §12: "No Qwen dependency exists" for this track.
- `production_lock.last_window.authorized` contains a personal name — move to a field the UI never reads, or reduce to a role.

---

## 4. SYSTEM FEATURE COMPLETION (owner LU §2–§7)

### 4.1 Purpose

Answers "how complete is each actual product / module?". It is **not** the roadmap (§6), not Transfer readiness, not Public Booking readiness. The section header carries the subtitle `Module completion · Travel OS evidence · not the roadmap estimate`.

### 4.2 Row anatomy

Mobile (no table):
```
Vehicle Category Architecture        CRITICAL PATH
████████░░ 60%                         REVIEW
A1 frozen · independent review running        ▾
```
- name (wraps), subtle `CRITICAL PATH` badge (outline, small caps, no colour fill)
- bar (neutral accent, 6 px, `role="img"` with `aria-label="60 percent"`) + `60%` (tabular) + state word (§2.9)
- one-line status summary, clamped to 2 lines, `▾` toggle opens: full summary, evidence state, source refs, last change `72% → 60% · reason · 2026-10-08 10:12Z`, `View changes (n)`.

Desktop: table `Feature / Module · Current % · Status` (bar inside the % cell), sticky header, group sub-headings.

Unreconciled rows show a small neutral tag `OWNER BASELINE` until Travel OS sets `evidence_state` to RECONCILED or EVIDENCED.

### 4.3 Colour semantics

State only (§2.9). The bar never changes colour. 25 % PLANNED is neutral; 90 % BLOCKED shows red text. A section-level note: "Colour shows state, not completion."

### 4.4 Filters and first load

- Chips (single-select, wrapping, 44 px, `aria-pressed`): **ALL · TRANSFER · OPERATIONS · COMMERCIAL · CRM · AI · INTEGRATIONS · SECURITY · FRONTEND · RELEASE / PRODUCTION · PLATFORM**, each with its count.
- First load: **Critical path** rows only (15 in the baseline), ordered by `order`, then a button **Show all features (45)**. Selecting a group shows all rows of that group (critical first). Selection kept per viewer in `localStorage` (try/catch; page works without it).
- No tabs, no animation beyond a 150 ms height change (none under reduced motion).
- Section summary line: `45 modules · 15 on the critical path · matrix as of <age>`. No average is shown; an average across unlike modules would be a new metric nobody approved.

### 4.5 Critical path

`critical_path: true` → outline badge **CRITICAL PATH** only. Non-critical rows never inherit Transfer urgency: no blocker styling unless their own `state` is BLOCKED. Baseline proposal (owner LU §7 examples, Travel OS confirms): T1 intake / booking-status, Vehicle category, Passenger capacity, Luggage, R3 rates, W-RATES package, G4, Permit / Security, Secure passport, Secure permit export, Seat add-ons, SEC-1, W-RUNTIME readiness, W-RATES readiness, Public Booking ON readiness (15).

### 4.6 Traceability

Every row links to its change history: `previous % → new %`, `previous state → new state`, reason, source event, timestamp, decided by, source mode. History is append-only; the UI never computes a % or a delta it was not given (it may display `new − previous` arithmetic from two stored numbers).

### 4.7 Baseline and reconciliation

`FEATURES-OWNER-BASELINE-v1.json` is a verbatim transcription (45 rows, percentages and Arabic status text unchanged; `state = null`; group and critical-path flags marked PROPOSED). Before publication Travel OS reconciles each row against current evidence (several Transfer tracks moved during 2026-10-07), sets `state`, and writes one history doc per row (`previous_pct = baseline`, `reason = "reconciliation 2026-10-xx: <evidence>"`). A row whose meaning would change ("% of what?") is not silently reinterpreted: Travel OS records the question instead.

### 4.8 Empty / transitional states

- `features` collection empty → section shows "Feature matrix not yet published by Travel OS" (neutral); nothing is rendered from the baseline file in the live page.
- Row missing `progress_pct` → `— %`, no bar.
- `features_meta.reconciled_at` missing → section note `OWNER BASELINE · not yet reconciled`.

---

## 5. Realisation and toolchain (owner LU §13 answers OD-DUX-SHADCN)

Owner LU §13: "shadcn/ui = component reference/foundation where technically appropriate … Do not migrate frameworks merely for appearance. If the current dashboard architecture is better served by lightweight existing components, preserve it." This is **Option A (patterns-only)**: one HTML file, hand-written CSS and vanilla JS; shadcn anatomy (Card, Badge, Alert, Collapsible, Separator, Skeleton, Toggle group for filters), semantic token names and accessibility patterns rebuilt; 0 KB third-party JS. Uiverse: restrained interaction reference only. GetLayers: hierarchy principles only (layered surfaces, strong status-word scale, one shadow level for the owner-decision card), no assets. No Three.js. No Qwen dependency (owner LU §12). Travel OS records OD-DUX-SHADCN as answered.

Tokens (v1 §4 kept) with L5 `--pending #74828c`; IBM Plex Sans 400/600, Plex Sans Arabic 400/500/600/700 (L11), Plex Mono 500/600.

Accessibility (Phase 2 acceptance): status words always printed; `:focus-visible` ring; 44 px targets incl. path pills and filter chips; `aria-expanded` / `aria-controls` on every custom toggle; one `role="alert"` (critical slot only); one throttled polite announcer for state changes (ages outside it); body ≥ 15 px, labels ≥ 12 px; reduced motion honoured; no horizontal scroll at 320 px; 200 % text zoom usable; `lang` / `dir` on Arabic blocks.

---

## 6. Roadmap (owner LU §8, B4)

Kept: P0–P15 meters, effort track, phases, `مستني منك`, `آخر التحديثات`, with logic and data unchanged. Labels:
- section: `خارطة المراحل P0 ← P15 · ROADMAP COMPLETION ESTIMATE` + line "تقدير اكتمال خارطة المراحل، محسوب بالأسابيع المخططة لكل مرحلة. مش نسبة اكتمال النظام، ولا جاهزية الترانسفير، ولا حالة Production، ولا جاهزية الحجز العام."
- meters: `تقدير اكتمال الخارطة (P0 ← P15)`, `تقدير مراحل الـ MVP في الخارطة` ("P0 ← P6 + part of P7, by planned weeks. Not Transfer completion."), `تقدير المرحلة الحالية`.
- collapsible summary: `Roadmap — ROADMAP COMPLETION ESTIMATE · مستني منك (7)`; collapsed on phone, open ≥ 1024 px.
Check: no roadmap percentage in rows 0–7 or next to PRODUCTION / PUBLIC BOOKING / feature rows.

---

## 7. Evidence and event density (owner LU §11)

- LATEST: 3 on phone, 5 on desktop; each line `hh:mm · workstream · step · STATUS · DIRECT/RELAYED`; `result` hidden behind the line's toggle (results reach 3,989 characters).
- History: the full events list (latest 60, then "older") with results behind toggles, skew tags, source badges.
- Evidence: Transfer release details (existing card), **Production history** group (last window: id, result, customer-visible outage, record, times — never `authorized`), `pb107_plan` review records, `control_sync.history[]`.
- Technical details: schema, writer rules, source modes, docs and SHAs, raw JSON per workstream behind toggles.
- Nothing is deleted; everything visible today stays reachable.

---

## 8. Phase 2 plan (only after Phase 1 passes)

### 8.1 Steps

| # | Step | Who | Output |
|---|---|---|---|
| 1 | Travel OS writes §3.2 fields; reconciles the feature baseline and writes `features/*` + history + `features_meta/current` | Travel OS | data present |
| 2 | Lane U builds `dux-successor.html` (single file, same `db` read paths, 10 s live / 60 s roadmap + features) | Lane U | local file |
| 3 | **Preview**: same file with `window.claude.use('db')` stubbed by the same API shape over an allow-listed, sanitized snapshot; fixture switch by bare `#anchor` | Lane U | private preview artifact (no `db` capability) + screenshots |
| 4 | Independent implementation review: data correctness · mobile usability · accessibility · Production-state semantics · owner-decision visibility · feature-progress semantics · no loss of evidence · responsive behaviour · stale handling · clock-skew handling (owner LU §12) | reviewer ≠ writer | review record |
| 5 | **Owner visual acceptance** of the reviewed preview / screenshots (owner LU §14) | owner | decision |
| 6 | Publish to the same URL; capability `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}` and contract 0.2.66 unchanged; previous HTML kept as `docs/control-center/dashboard/LIVE-<version>.html` | Travel OS / Lane U on instruction | version id recorded |
| 7 | Post-publish checklist (§8.2) within 15 minutes; any mismatch → republish previous HTML | Lane U + Travel OS | event |

### 8.2 Post-publish checklist

Each card against its named field (§3.1) · owner card count = register count · chain = `orchestration.path_to_live` order and codes · features row count = collection size, sample of 5 rows field-by-field · roadmap numbers identical to previous version · no red alert unless `current_unsafe_mutation` / unauthorized booking · no console errors · capability and contract unchanged.

### 8.3 Fixtures and checks (adds to v1 §7.2)

`#normal #owner #owner-stale #unsafe #unauthorized-booking #reported #conflict` (two `next: true`; register vs `transfer_open`) `#window #sync-degraded #sync-stale #unreachable #revoked #skew #legacy` (new fields absent) `#features-unpublished #features-baseline #features-reconciled #features-filter #features-decrease` (history shows 72 → 60 with reason).
Checks: 320 / 375 / 414 / 768 / 1024 / 1440 px, light + dark + explicit theme, 200 % zoom, keyboard only, VoiceOver / TalkBack, reduced motion, no third-party JS, privacy scan = 0, Arabic roadmap visual regression vs previous version.

---

## 9. Relation to hotfix H1

H1 is a narrow patch to the current live page (separately reviewed): red only for `current_unsafe_mutation` or unauthorized public booking; unclassified newer event reports amber; Production chips neutral; ROADMAP COMPLETION ESTIMATE labels; 60 s skew rule with FUTURE-DATED tags. It implements §2.1 rules 1–2 and 4 (event-based), §2.4 skew and §6, ahead of Phase 2. It does not implement SAFE, owner action, path, active now, stale counter or features.

## 10. Questions

None for the owner. For Travel OS: confirm the PLATFORM group and the 15 critical-path rows; record OD-DUX-SHADCN as answered (A) by owner LU §13; choose `no_action_ids` for `transfer_open`.
