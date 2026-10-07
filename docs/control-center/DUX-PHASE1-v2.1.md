# DUX — Control dashboard UX successor · Phase 1 (v2.1, delta to v2)

**What this is.** A delta document. It lists only the sections of `DUX-PHASE1-v2.md` that change. Every other part of v2 stays in force unchanged, and v2 itself is not edited.

| Item | Detail |
|---|---|
| Base document | `DUX-PHASE1-v2.md`, commit 1396c2d, sha256 `85669d85990ad8615c0033ab6ec9b41ed9c4a34f72132816cae6960f23b20719` |
| Review being answered | `DUX-PHASE1-REVIEW-v2.md`, commit 6491bcb. Verdict ACCEPT_WITH_CONDITIONS: 1 blocking (N1), 4 medium (N2–N5), 5 low (N6–N10). |
| Writer | Lane U |
| Next step | Independent delta check of §3.4 / §4.2 (N1). PHASE 1 PASS follows if that check passes (owner 16:00Z §6). |
| Scope | Design only. Nothing published, no database writes, no git commands, no Production contact. No change to the Transfer runtime path. |

**Data this delta was checked against (read-only)**

- `status/current` document version **532** (`updated_at` 16:17:00Z):
  - `open_owner_questions.transfer_open` = {D-MAP, OD-FEATURE-PCT-METHOD, OD-MARSA-74, SEC-1}
  - `orchestration.owner_decisions_required` = ["OD-FEATURE-PCT-METHOD (non-blocking)", "OD-MARSA-74 (non-blocking, before W-RATES)"]
  - `orchestration.owner_decisions` is not written yet
  - `writer_rules` amended at 16:17Z: the production block is controller-only (H1 review H-B1)
  - `production_mutation_at` is set on the `transfer` workstream (2026-10-05T21:41:46Z) and the `core` workstream (2026-10-04T19:20:06Z)
  - `production.{safety_state, safety_as_of, classified_at}` are not written
  - `production_lock.authorized_window` = null
- `ORCHESTRATION-v3.md` §7 (round 16:10Z)
- `FEATURE-REGISTRY.json` (working tree)

**H1.** H1 is now live, published by Travel OS after its own review. v2.1 states how Phase 2 retires its interim rule (§3.1-b).

---

## 0. How each finding is resolved

| ID | Severity | Resolution | Changed section |
|---|---|---|---|
| **N1** | **BLOCKING** | `orchestration.owner_decisions[]` must hold **every non-parked OPEN owner decision**, whatever its scope. Each item carries a `scope` (TRANSFER_LAUNCH, DASHBOARD, PLATFORM, …) and a `blocking` flag. The card lists all of them. Reconciliation runs against the **whole** open-question register: preferably the new `open_owner_questions.open_ids[]`, plus a generic union of every open section of the register. Green appears only when the full list is empty, fresh and reconciled. Controller decision (b) is narrowed: only parked and long-term items stay off the card. Live check: OD-FEATURE-PCT-METHOD and OD-MARSA-74 render as **NEEDS YOUR DECISION (2)**. | §2.1 row 2, §3.4, §4.2, §7.3 |
| N2 | MEDIUM | The `production.updated_at` fallback is dropped. A new controller-only field, `production.classified_at`, is the report watermark. If it is missing, every report not pinned before it counts as unclassified. H1's interim rule stays valid while `writer_rules` keep the production block controller-only (amended 16:17Z), and it is retired by the Phase 2 replacement under the criteria in §3.1-b. | §3.1, §4.7 |
| N3 | MEDIUM | New rule P1b. A report whose time falls inside an open `production_lock.authorized_window`, and whose window record matches, renders **WINDOW OPEN** in blue (listed as in-window), not red. After the window closes there is a grace period (amber), then red if the report is still unclassified. | §3.1, §4.7 |
| N4 | MEDIUM | `path_to_live[].state` stays the human free text, unchanged. Two fields are added: `code` (DONE \| RUNNING \| READY \| WAITING \| BLOCKED) and `updated_at`. The UI colours by `code` only. The change is strictly additive. | §3.5, §4.3, §8.1 |
| N5 | MEDIUM | Direction is set by script, not by `dir="auto"`. Text containing Arabic script renders with `dir="rtl" lang="ar"`, and other text with `dir="ltr"`. This applies to `baseline_status` and `status_summary` (22 of the 45 baseline texts begin with a Latin word). A 320 px visual check is added. | §2.5 (Bidi), §5.1, §8.2 |
| N6 | LOW | The long-term link moves out of the owner block into the Roadmap summary. The budget is recomputed. Worst case shows 3 Active rows above the fold, and the heading carries the total count. | §2.1 row 2, §2.2 |
| N7 | LOW | O2 now compares `owner_decisions_as_of` with the register's `updated_at` plus a freshness window, and no longer with `orchestration.updated_at`. A writer rule covers when to refresh it. | §3.4, §4.2 |
| N8 | LOW | Optional `field` key on history entries, so status-text changes can be traced too. | §4.6 |
| N9 | LOW | Optional registry field `current: true`, written by Travel OS. Sort order: current first, then critical path, then `order`. The UI never infers it. | §3.10 |
| N10 | LOW | Added to the defect list: `frontend_toolchain.shadcn_ui` still says "component foundation". | §8.5 |

---

## §2.1 row 2 — Owner action (replaces v2 row 2) · N1, N6

| # | Section | Shows | Answers |
|---|---|---|---|
| 2 | **Owner action** | Either **NEEDS YOUR DECISION (n)**, the small green **NO OWNER ACTION REQUIRED**, or one of the fail-safe states in §3.4. The card shows one line per OPEN item: id · short title · `BLOCKING` / `non-blocking` · scope · what it blocks. At most 2 lines are shown, then "+n more". Each line has a 44 px toggle that opens the question, options, recommendation and doc. Items are sorted blocking first, then `scope = TRANSFER_LAUNCH`, then `raised_at`. **No long-term link here** (N6). | ⑤ |

The Roadmap collapsible summary carries the counts instead: `Roadmap · ROADMAP COMPLETION ESTIMATE · مستني منك (7) · parked owner items (7)`.

## §2.2 — First-viewport budget (replaces v2 §2.2) · N6

| Block | Height (px) | Note |
|---|---|---|
| Header: title row with badge and 44 px Refresh button (44), plus two full-wording freshness lines (2 × 20) | 84 | |
| Status 2 × 2 (cards 60 + gap 8) | 128 | |
| NEXT GATE line | 36 | |
| Owner block, worst case on screen (heading 28 + 2 × 44) | 116 | 3+ items add "+n more" inside the 116 (2nd line replaced) |
| Active now: heading `ACTIVE NOW (n)` (24) + 3 × 36 | 132 | |
| Gaps (4 × 8) | 32 | |
| **Total** | **528** | ✓ ≤ 560 |

- **Worst case** (2 owner items): 3 Active rows are visible, and the heading count shows the total. All six questions are answered.
- **Green line instead of the card** (32 px): 84 + 128 + 36 + 32 + 24 + 6 × 36 + 32 = **552**, so all 6 Active rows fit.

The §8.2 test confirms both cases at 375 × 560.

## §2.5 Bidi and §5.1 feature row (replaces the v2 Bidi paragraph) · N5

**Direction by script, not by first character.** The direction of `baseline_status` and `status_summary` is set by a deterministic script test:

- If the text contains any Arabic-script character (`/[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/`), the element gets `dir="rtl" lang="ar"`. The font stack starts with Plex Sans Arabic.
- Otherwise it gets `dir="ltr"`.

Embedded Latin terms and codes (`A1`, `G3 successor`, `Freeze/review/rollback`) form LTR runs inside the RTL paragraph. Each is additionally wrapped in `<bdi>` when the text is split for the 1-line clamp, so a truncated run never swallows the ellipsis.

**Why `dir="auto"` is gone.** `dir="auto"` takes its direction from the first strong character, and 22 of the 45 owner texts begin with a Latin word. Those 22 are rows 1, 2, 12, 13, 14, 18, 19, 22, 24, 25, 26, 28, 30, 31, 32, 33, 34, 35, 36, 38, 40 and 42; for example row 1, "Controller موجود…". Under `dir="auto"` they would render as LTR paragraphs, with reversed clause order and misplaced final punctuation.

`feature_name` stays `dir="ltr"`. The same rule applies to any other owner free text rendered in an LTR section, such as an owner decision's `question`.

Additions to the §5.1 component table:

| UI element | Realisation | Accessibility |
|---|---|---|
| Owner text in feature rows / drill-down | `<p dir="rtl" lang="ar">` or `<p dir="ltr">` chosen by the script test; `text-align: start` | screen readers switch to Arabic voice via `lang="ar"` |

## §3.1 PRODUCTION (replaces v2 §3.1 definitions, inserts P1b, revises P2) · N2, N3

### 3.1-a Definitions

| Term | Meaning |
|---|---|
| report | An event, or a `workstreams.*` record, with `production_mutation === true`. Per `writer_rules` (16:17Z), lanes report only through workstream + event and never write `production`. |
| report time | For an event, its `at`. For a workstream, `production_mutation_at` (required by `writer_rules` since 16:17Z). A workstream report without `production_mutation_at` has **no usable time**. |
| classified-at | **`production.classified_at`** (new, controller-only, §4.7). There is **no fallback** to `production.updated_at` or `safety_as_of`. |
| unclassified report | Report time is later than classified-at; **or** classified-at is missing; **or** the report has no usable time; **or** the report time is future-dated (§3.8). Equality (`time === classified_at`) counts as classified. Classification is controller-only, so equality is a controller act. |

### Rule table, first match wins

P1 and P3–P9 are as in v2.

| # | Condition | Chip | Alert |
|---|---|---|---|
| P1 | `current_unsafe_mutation` is non-null, or `safety_state === "UNSAFE"` | red **UNSAFE** | red CURRENT UNSAFE PRODUCTION MUTATION |
| **P1b** (new, N3) | Every unclassified report is **in-window**: `production_lock.authorized_window` is a non-null object with `from ≤ report time ≤ to`, **and** the window record matches. "Matches" means: the report's `window_id` equals `authorized_window.id`; or, if the report has no `window_id`, its time is inside the window and `production_lock.state ≠ "NO_MUTATION_IN_PROGRESS"`. | blue **WINDOW OPEN** · `n in-window reports` | **None.** The reports are listed under the chip as "in-window · awaiting classification". A missing `window_id` adds an amber note "window id not recorded". |
| **P1c** (new, N3) | The window has closed (`authorized_window` null, or now > `to`), and the only unclassified reports are in-window reports, with now ≤ window `to` + `freshness.classify_after_window_minutes` (default 15) | amber **WINDOW CLOSED · CLASSIFYING** | none |
| P2 (revised) | Any other unclassified report. That covers reports outside a window, reports with a mismatched `window_id`, and in-window reports still unclassified after the grace period. | red **UNCLASSIFIED — CHECK** | red UNCLASSIFIED PRODUCTION REPORT — CHECK |
| P3 | `authorized_window` is non-null (and no unclassified report) | blue **WINDOW OPEN** | none |
| P4–P9 | as in v2 | as v2 | as v2 |

P6 (green SAFE) additionally requires `classified_at` to be present, not future-dated, and no unclassified report.

### 3.1-b H1 interim rule: coexistence and retirement (N2)

- **What H1 does now.** The live page (H1) compares report times with `production.updated_at`. That is safe only while `writer_rules` keep the production block controller-only (amended 16:17Z), and while `production_mutation_at` is pinned on every workstream that carries `production_mutation: true` (done for `transfer` and `core`).
- **Interim rule for Travel OS until replacement.** Whenever the controller classifies reports, it re-stamps `production.updated_at`. From Phase 2 step 1 onward it **also** writes `classified_at` with the same value. The two then coexist without conflict.
- **Retirement.** H1's rule disappears when the Phase 2 successor replaces the page (§8.1 step 5). The successor reads `classified_at` only.
- **Retirement criteria:**
  1. `classified_at` is present in live data for at least one classification round before the owner's visual preview.
  2. The `#reported`, `#window-report`, `#window-closed` and `#no-classified-at` fixtures pass in the implementation review.
  3. After replacement, the controller may stop re-stamping `production.updated_at` for classification purposes. It stays the block's general write time.
- **If replacement is rolled back.** H1 comes back, together with the re-stamp duty.

## §3.4 Owner action (replaces v2 §3.4) · N1, N7

**Register open set (R).** The union of open owner-question ids, taken from the register's structured sections only. No free text is parsed.

1. `open_owner_questions.open_ids[]`, **new**: Travel OS's complete list of open, non-parked ids across every section. This is the preferred source (§4.2).
2. **Plus**, defensively:
   - the keys of `transfer_open` and of `conditional`
   - the `ids[]` of every object-valued section that has `ids` (today `theme`, `content_os`)
   - `transfer_launch_ids[]`
   - `pending_not_yet_asked[]` (ids)
   - the ids of any **other** top-level array or object section not on the skip list below. Such a section counts as open, so an unknown new section fails safe.
3. **Skip list**, sections that are not open questions: `closed_latest`, `not_counted`, `parked_non_transfer_critical`, `count`, `transfer_launch`, `path`, `repo_path`, `sha256`, `updated_at`.

**Decision set (D).** The ids of `orchestration.owner_decisions[]` with `state === "OPEN"`.
**Excluded set (X).** The ids of `orchestration.owner_decisions_excluded[]`, each with a reason.

| # | Condition | Rendering |
|---|---|---|
| O0 | `orchestration.owner_decisions` absent | grey **OWNER ACTIONS NOT RECORDED**. Never green. **This is the live state at version 532.** |
| O1 | D is not empty | **NEEDS YOUR DECISION (n)**, all scopes, sorted as in §2.1 row 2. If any id in D is not in R, the card still shows, and Warnings adds "owner decision not in register: `<id>`". |
| O2 | D is empty, and `owner_decisions_as_of` is missing, future-dated, older than `open_owner_questions.updated_at`, or older than `freshness.owner_confirm_within_minutes` (default 120) | amber **OWNER ACTIONS NOT CONFIRMED · as of <age>** |
| O3 | D is empty, but some id in R is neither in D nor in X | amber **OWNER ITEMS UNRECONCILED: `<ids>`** |
| O4 | D is empty, fresh, not older than the register, and R ⊆ X | small green **NO OWNER ACTION REQUIRED · confirmed <age>** |

What is not on the card:

- Parked ids (`parked_non_transfer_critical.ids`) and the long-term `waiting` list never reach the card. They appear only as counts in the Roadmap summary. This is the narrowed form of controller decision (b): parked and long-term items stay off; every other open owner decision is on.
- `orchestration.owner_decisions_required[]` (free-text strings) remains a declared mirror and is never parsed.

**Live example.** At version 532, R = {D-MAP, OD-FEATURE-PCT-METHOD, OD-MARSA-74, SEC-1}.

- Today the block shows **O0** (grey), because `owner_decisions` is not written.
- When Travel OS writes the field as in §4.2, the block shows **O1 · NEEDS YOUR DECISION (2)**:
  - `OD-MARSA-74 · non-blocking · TRANSFER_LAUNCH · before W-RATES`
  - `OD-FEATURE-PCT-METHOD · non-blocking · DASHBOARD`
- D-MAP and SEC-1 are accounted for in X.
- Under v2's Transfer-only scope, OD-FEATURE-PCT-METHOD could have been excluded and the line could have turned green. That gap is closed.

## §3.5 PATH TO LIVE (replaces v2 §3.5 colour / next-gate rules) · N4

- **Colour and next gate** come from `path_to_live[].code` only (DONE \| RUNNING \| READY \| WAITING \| BLOCKED). The next gate is the first stage whose `code !== "DONE"`.
- **`state` is free text** (unchanged field). It is shown verbatim as the pill's note.
- **Stage with no `code`, or a code outside the enum:** neutral pill showing `state` verbatim, and the chain is tagged `NOT STRUCTURED`. If no stage has a code, the next-gate line reads "Next gate not structured" and no position is guessed.

## §3.10 Feature sort (replaces v2's sort row) · N9

- **Default sort:** `current === true` first (optional registry field, written by Travel OS only), then `critical_path === true`, then `order` ascending.
- **Without `current`:** critical path, then order (as in v2).
- The UI never derives "current" from events or status text.

## §4.2 Owner decisions (replaces v2 §4.2) · N1, N7

```jsonc
"orchestration": {
  "owner_decisions_as_of": "2026-10-07T16:10:00Z",
  "owner_decisions": [            // EVERY open owner decision that is not parked, any scope
    { "id": "OD-MARSA-74",
      "title": "Legacy RMF → Marsa (post 74) rows",
      "question": "Keep, deactivate in W-RATES, or tag post 74 to one Marsa side?",
      "options": ["A: keep the 4 rows", "B: deactivate in W-RATES", "C: tag post 74 to a side"],
      "recommendation": "B",
      "scope": "TRANSFER_LAUNCH",  // TRANSFER_LAUNCH | DASHBOARD | PLATFORM | CONTENT_OS | THEME | SECURITY | OPERATIONS | … (shown verbatim)
      "blocking": false,
      "blocks": ["W-RATES"],
      "doc": "docs/control-center/ORCHESTRATION-v3.md §7",
      "raised_at": "2026-10-07T16:10:00Z",
      "state": "OPEN" },
    { "id": "OD-FEATURE-PCT-METHOD",
      "title": "Method for feature % changes",
      "question": "Confirm each proposed % change, or approve a per-module milestone scale?",
      "options": ["A: owner confirms each change", "B: approved milestone scale applied automatically"],
      "recommendation": "B",
      "scope": "DASHBOARD",
      "blocking": false,
      "blocks": [],
      "doc": "docs/control-center/ORCHESTRATION-v3.md §7",
      "raised_at": "2026-10-07T16:10:00Z",
      "state": "OPEN" }
  ],
  "owner_decisions_excluded": [   // every register id that is open but not an owner decision, with a reason
    { "id": "D-MAP", "reason": "no action required unless owner wants unmapped locations bookable" },
    { "id": "SEC-1", "reason": "authorization tracked as a pre-PUBLIC-ON gate item" }
  ]
},
"open_owner_questions": {
  "open_ids": ["D-MAP", "OD-FEATURE-PCT-METHOD", "OD-MARSA-74", "SEC-1"]   // new: every open, non-parked id across all sections
}
```

Writer rules for Travel OS:

1. Any **OWNER DECISION REQUIRED** recorded in a controller document is written to `owner_decisions` (state OPEN), to `open_owner_questions.open_ids`, and to the existing register section, all in the **same round**.
2. When a decision closes: set `state: "CLOSED"` or remove the item, remove its id from `open_ids`, and update the mirrors.
3. `owner_decisions_as_of` is refreshed **whenever `open_owner_questions` or `owner_decisions` is written**. Re-stamping it on unrelated orchestration batches is not required (N7).

Mirrors are unchanged from v2: `owner_decisions_required[]`, `transfer_launch*`, `count` and `workstreams.*.owner_decision_required`. The UI never reads them for state.

## §4.3 Path to live (replaces v2 §4.3) · N4

The change is strictly additive. Existing `stage` and `state` keep their meaning and values. Each stage gains two fields:

```jsonc
"orchestration": {
  "path_to_live_updated_at": "2026-10-07T16:12:00Z",
  "path_to_live": [
    { "stage": "A1", "state": "REVIEW_GO (Lane E 15:41Z)", "code": "DONE", "updated_at": "2026-10-07T15:41:12Z" },
    { "stage": "PI", "state": "BUILDING (Lane C, on 71a0d414)", "code": "RUNNING", "updated_at": "2026-10-07T16:12:00Z" }
    // … REGION-S1, A2, A3, Seats, W-RUNTIME, W-RATES, G4 SHADOW, PUBLIC ON: `code` added; `state` text untouched
  ]
}
```

The `code` values and the `state` texts above are hypothetical illustrations; Travel OS assigns them. Lanes that read `state` see no change.

## §4.6 Feature registry history (addition) · N8

History entries may carry an optional **`field`** key. It is absent, or `"progress_pct"`, for percentage changes. Other values (`"status_summary"`, `"group"`, `"feature_name"`) record text, regroup or rename changes. For those, `from` and `to` hold the old and new text, or a short summary.

The drill-down shows them as text changes, with no percentage. The UNTRACED CHANGE check (v2 §3.10) uses only entries where `field` is absent or `"progress_pct"`.

## §4.7 Production classification and window record (new) · N2, N3

All fields below are **controller-only**, per `writer_rules` (16:17Z). Lanes never write `production` or `production_lock`.

| Field | Meaning |
|---|---|
| `production.classified_at` | ISO time up to which the controller has classified every Production report (the watermark). It moves forward only. It is written in the same batch as any classification and as `current_unsafe_mutation` / `safety_*`. |
| `production.safety_state`, `production.safety_as_of` | as in v2 |
| `production_lock.authorized_window` | `null`, or `{ "id": "W-…", "from": ISO, "to": ISO, "scope": "<change set>", "granted_at": ISO }`. **No person names.** An operator is recorded only as a role, e.g. `"operator": "named operator confirmed"`. |
| lane report during a window | Required `window_id` (= `authorized_window.id`) on both the workstream and the event, in addition to `production_mutation_at`. This is a `writer_rules` addition for Travel OS to adopt with the first window after Phase 2. |
| `freshness.classify_after_window_minutes` | Optional. Default 15. |

## §8.1 Phase 2 steps (amends step 1) · N2, N4, N1

**Step 1**, one controller batch on `status/current`:

- `orchestration.owner_decisions` (all scopes), `owner_decisions_excluded` and `owner_decisions_as_of`
- `open_owner_questions.open_ids`
- `orchestration.active_now`
- `path_to_live[].code` and `.updated_at` (additive), plus `path_to_live_updated_at`
- `production.classified_at`, `safety_state` and `safety_as_of`
- `freshness.*` (optional)

The owner gate sequence is unchanged (v2 §8.1): v2 / v2.1 → independent review → blocking findings closed → PHASE 1 PASS → implementation → independent implementation review → owner visual preview → replacement.

## §8.2 Tests (additions) · N1, N2, N3, N5, N6

| Fixture / check | Expectation |
|---|---|
| `#owner-all-scopes` | D = {OD-MARSA-74 (TRANSFER_LAUNCH), OD-FEATURE-PCT-METHOD (DASHBOARD)} → NEEDS YOUR DECISION (2); never green |
| `#owner-register-new-section` | an unknown register section with `ids: ["X-1"]`, D empty, X without X-1 → amber UNRECONCILED: X-1 |
| `#owner-not-in-register` | D holds an id missing from R → card shown, plus a Warnings entry |
| `#owner-parked` | only parked ids open → green possible; Roadmap summary shows the parked count |
| `#no-classified-at` | `classified_at` absent, one report pinned in the past → red UNCLASSIFIED (no fallback) |
| `#window-report` | open window, in-window report with matching `window_id` → blue WINDOW OPEN, report listed, no red |
| `#window-report-mismatch` | in-window report with a different `window_id` → red UNCLASSIFIED |
| `#window-closed` | window closed 5 min ago, in-window report unclassified → amber WINDOW CLOSED · CLASSIFYING. At 20 min → red. |
| `#path-code` | stages with `code` → colours from `code`, `state` shown as note. No `code` anywhere → NOT STRUCTURED, no next gate guessed. |
| Bidi 320 px | feature rows 1, 2, 14, 25 and 30 (Latin-first Arabic texts) render RTL with correct clause order and final punctuation. English-only `status_summary` renders LTR. |
| Budget | 375 × 560 with 2 owner items → ≥ 3 Active rows plus heading count visible. With the green line → 6 rows. |

## §8.5 Data defects for Travel OS (addition) · N10

| Field | Defect |
|---|---|
| `orchestration.frontend_toolchain.shadcn_ui` | "component foundation (adapted, accessible)" contradicts OD-DUX-SHADCN = A ("reference only"). Align it together with the `threejs` entry already listed. |
| `open_owner_questions.transfer_open` | Holds OD-FEATURE-PCT-METHOD, which is a dashboard decision. That is harmless under §3.4 (R covers all sections), but `scope` in `owner_decisions` is the authoritative classification. |

## §10 Owner questions (unchanged)

None from this design. OD-FEATURE-PCT-METHOD and OD-MARSA-74 are controller-raised owner decisions that the dashboard must display (N1); they are not questions from this design.
