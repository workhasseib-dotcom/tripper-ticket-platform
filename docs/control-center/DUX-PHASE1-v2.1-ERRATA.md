# DUX — Phase 1 v2.1 errata (amends `DUX-PHASE1-v2.md`)

Track: **DUX** (separate, non-critical frontend track). Writer: Lane U. Reviewer: independent; the writer never self-approves.
Answers: independent review of v2 (2026-10-07, **ACCEPT_WITH_CONDITIONS**, 2 blocking N1–N2 · 6 medium N3–N8 · 10 low N9–N18).
Rule: where this errata and v2 disagree, this errata wins. Sections not named here are unchanged.
Scope: design only. No artifact publish of the successor, no Phase 2 database writes, no Production contact, no Transfer runtime change. Production: NO.

Data re-checked against `status/current` **v531** (read 2026-10-07 ≈16:20Z, latest 60 events). Changes since v528 that matter here:
- `orchestration.owner_decisions_required` now holds `OD-FEATURE-PCT-METHOD (non-blocking)` and `OD-MARSA-74 (non-blocking, before W-RATES)`.
- `open_owner_questions.transfer_open` keys: `D-MAP`, `OD-FEATURE-PCT-METHOD`, `OD-MARSA-74`, `SEC-1`.
- No event in the latest 60 carries a truthy `production_mutation`. `production.updated_at` = 15:46Z, with no `classified_at` or `safety_as_of`.

---

## Blocking

### E-N1 · OWNER ACTION reconciles the third source (amends v2 §2.5, §3.2)

The owner card has three possible sources:
1. `orchestration.owner_decisions_required` (the register);
2. `open_owner_questions.transfer_open`;
3. `workstreams.*.owner_decision_required`.

In v531, source 3 is non-empty on `booking`, `core`, `os0`–`os4` and `transfer`. These are free strings with no stable ids.

**Chosen resolution: (b) retire, with (a) kept as a fail-safe guard.**

- **(b) Retire.** In the §3.2 batch, Travel OS moves every item in `workstreams.*.owner_decision_required` to exactly one of three places:
  - the register (Transfer / launch decisions, as structured items);
  - `open_owner_questions.no_action_ids`;
  - the long-term list (Roadmap · مستني منك).

  It then sets the field to `[]`, or deletes it. Lanes then report decisions as events; Travel OS alone writes the register (controller default, DUX-CONTROL-v1).
- **(a) Guard.** Rule 2 (green) gains one more clause: every `workstreams.*.owner_decision_required` is absent, `null`, `[]` or `"NONE"`. Otherwise the card falls to grey **OWNER ACTIONS NOT CONFIRMED · n workstreams still list decisions**.

The guard is never removed. A lane that writes a decision into its own workstream after retirement turns the green state grey; it never makes the state green.

v2 §2.5 rule 2 now reads:

> register is an explicit `[]` **and** `orchestration.owner_decisions_as_of` ≥ `open_owner_questions.updated_at` and ≥ `orchestration.updated_at` **and** within `freshness.owner_action_confirm_within_minutes` (default 60) **and** every key of `open_owner_questions.transfer_open` is in the register or in `no_action_ids` **and** no workstream's `owner_decision_required` is non-empty.

### E-N2 · PRODUCTION rule 4 reads events only (amends v2 §2.1 rule 4; aligns with H1 r2)

Rule 4 reads only `status/current/events` documents with `production_mutation === true`. It **never** reads a workstream's `production_mutation` flag or its `updated_at`. Workstream flags are history and render only in Evidence → Production history.

v2 §2.1 rule 4 now reads:

> **MUTATION REPORTED · UNCLASSIFIED**, amber. An event with `production_mutation === true` and no event-level `classified_at` that is
> (i) stamped at or after the watermark;
> (ii) has no or an invalid `at`; or
> (iii) is future-dated (> device clock + 60 s).
>
> **Watermark**, first valid one wins:
> 1. `production.classified_at` (written only by Travel OS);
> 2. `production.safety_as_of`;
> 3. `production.updated_at − 120 s`.
>
> The 120 s tolerance exists because the writer rules let a lane stamp `production.updated_at` in the same batch as its own report. A future-dated watermark counts as missing, which means the event fails towards amber. The amber text names the report time (or `NO TIME`, or the skew tag) and its source.

`production.classified_at` is added to the §3.2 additive fields. Travel OS writes it together with `safety_as_of` whenever it classifies reports. It may also clear a single report by writing `classified_at` on that event.

**New fixtures** (§8.3):
- `#reported-same-batch`: event `at` = `production.updated_at` → amber.
- `#transfer-touch`: the `transfer` workstream (with `production_mutation: true`) is updated after `safety_as_of` → the card stays SAFE.
- `#report-no-time` → amber.
- `#report-future` → amber with a skew tag.
- `#event-classified` → clears.
- `#watermark-future` → amber.

---

## Medium

### E-N3 · The consistency check runs in every state (amends v2 §2.5)

When the register is non-empty, the card still checks the other sources:
- `transfer_open` ids that are neither in the register nor in `no_action_ids`;
- non-empty workstream `owner_decision_required` fields.

When there are any:
- The card adds the line `+n unreconciled ▸`. It links to a Warnings row that lists the ids and the workstream keys verbatim.
- The count in **NEEDS YOUR DECISION (n)** stays the register count, and the unreconciled line stays separate. The UI does not decide whether an unreconciled id needs the owner.

In v531 the card would read **NEEDS YOUR DECISION (2)** with `+2 unreconciled ▸` (`D-MAP`, `SEC-1`) and `8 workstreams still list decisions ▸`, until Travel OS completes the E-N1 retirement.

### E-N4 · PRODUCTION rule 6 contradiction removed (amends v2 §2.1 rule 6)

Rules 1 and 3 stand as written. The clauses "`UNSAFE` text without detail" and "`WINDOW_OPEN` with no lock window" are deleted from rule 6. Rule 6 now reads: "anything else (including `safety_state` missing or `production_lock` missing)".

### E-N5 · Critical stale promotion is visible in the first viewport (amends v2 §1.1 note, §2.8)

- The DATA FRESHNESS subtext becomes `STALE n ▸ · 1 critical: <name> ▸`.
- The critical part appears only for `tier === "critical"` stale items, at most 1 name, then `+n`. It also stays as the first Warnings row.
- **Transition**, while no workstream has `tier`: the subtext reads `STALE n ▸ · critical not classified`. No item is promoted, because the UI never guesses criticality.
- `tier` is part of the §3.2 batch (Phase 2 step 1), so the transition ends before the successor is published.

### E-N6 · "What blocks LIVE" is answered in the first viewport (amends v2 §0.4 row 1, §1.1 row 0, §1.2)

- Row 0 (the header) gains one line, **NEXT GATE `<stage>` · `<code or state>` ▸**. It jumps to PATH TO LIVE.
- The line renders only when exactly one stage has `next: true`.
- Otherwise it reads `NEXT GATE not recorded`, neutral. In the transition (no `next` written), it shows nothing.
- On phones, ACTIVE NOW shows 4 rows, then `+n more ▸`. The owner wrote "about 4–6"; 4 rows keeps rows 0–4 inside 375 × 640.
- The full PATH TO LIVE chain starts at the fold. This placement is listed explicitly for owner visual acceptance (owner LU §14).
- §0.4 row 1 is corrected: the first viewport carries the next gate line; the full chain is the first row below the fold.

### E-N7 · The live publish is gated on reconciliation (amends v2 §4.7, §8.1 step 6, §8.2)

§8.1 step 6 has a precondition. Before the successor is published live, `features_meta/current.reconciled_at` must be set **and** 0 rows may have `evidence_state === "OWNER_BASELINE_UNRECONCILED"`. The only exception is an explicit owner instruction to publish an unreconciled matrix, recorded as an owner decision. §8.2 adds the check "features reconciled (or owner exception id recorded)".

Note: the register now holds **OD-FEATURE-PCT-METHOD**, the owner's decision on how feature percentages are defined.
- This design does not answer it. The page renders whatever `progress_pct` and method Travel OS records.
- If the method changes, rows move through history records (previous → new, with a reason), never through a silent reinterpretation (owner LU §5).
- Reconciliation should follow the owner's answer.

### E-N8 · Privacy on the live page (amends v2 §7, §8.2)

**Technical details** (raw JSON per workstream) and every verbatim text field render through one redaction function. It masks:
- `session_[A-Za-z0-9]+` → `session_…`;
- `owner/repo` GitHub slugs and `@handles` → `‹repo›` / `‹handle›`;
- e-mail addresses → `‹email›`;
- `+` phone patterns → `‹phone›`.

`production_lock.last_window.authorized` is never read. Travel OS should also move session ids and handles out of the display strings (added to the §3.4 data-defect list).

§8.2 adds: **a DOM privacy scan of the published live page must find 0 matches**, using the same patterns as above. The scan runs on the full rendered page with every collapsible expanded.

---

## Low

| Id | Change |
|---|---|
| E-N9 | All values in the §1.2 wireframe are **ILLUSTRATIVE**, not recorded. The wireframe proves layout only. Recorded v531 values are listed at the top of this errata. `STALE n` will be whatever the §2.8 rule computes; the review counted 5 on v528. |
| E-N10 | §2.6: a missing `next` while `code` is also absent on every stage is the transition state. It renders no outline and adds **no** Warnings line. The warning applies only once `code` exists on any stage. |
| E-N11 | §2.6 / §2.7: when a path stage's `as_of` or an active row's `since` is older than `freshness.path_confirm_within_minutes` (NEW, default 360), the code renders **neutral** with its age (`DONE · 9h`). A stale green never stays green. |
| E-N12 | §2.8: `at_rest` is dropped. At rest = `tier === "archived"` only, plus the labelled transitional UI rule until `tier` is written. |
| E-N13 | §2.2 rule 1: the legacy `production.transfer_booking` is read only when `production.live` is absent. (H1 still ORs both, which errs towards alarm. That is acceptable for the hotfix and is superseded by the successor.) |
| E-N14 | §4.4: The default view is a pseudo-filter, **CRITICAL & CURRENT**, pressed on first load. It shows rows with `critical_path === true` **or** `state` RUNNING / REVIEW ("current" = actively moving, by recorded state only). **ALL** = all rows, the same as **Show all features (n)**, which presses ALL. Group chips are built only from groups present in `features/*`, so PLATFORM appears only if Travel OS confirms it. |
| E-N15 | §4.1 subtitle: "This section as a whole is not the roadmap estimate, Transfer readiness or Public Booking readiness. Individual rows may track readiness modules as named by the owner." |
| E-N16 | The §2.4 60 s skew rule also covers `features_meta.updated_at` / `reconciled_at`, `features.*.updated_at`, history `at`, and "matrix as of <age>". A future-dated stamp is tagged, never shown as "0s ago", and never treated as the latest. |
| E-N17 | Baseline JSON: the 30 `critical_path: false` rows now carry `critical_path_source: "PROPOSED (Lane U) — not among the owner §7 examples; Travel OS to confirm"`. Percentages, names and summaries are unchanged. |
| E-N18 | §3.2 header reworded: "additive; existing keys kept. `owner_decisions_required` items change from strings to structured objects, as sanctioned by review B1, and legacy strings still render verbatim. Travel OS confirms that no lane parses those strings before converting them." |

---

## Relation to H1 r2

H1 r2 (the live-page hotfix, under separate delta review) already applies E-N2's event-only rule with the `classified_at` → `updated_at − 120 s` watermark. It does not read `safety_as_of`, which is absent today, so H1 stays strictly more alarm-prone than v2.1. That difference is acceptable.

## Gate

Phase 1 passes when an independent delta check confirms that E-N1 and E-N2 close N1 and N2. E-N7 and E-N8 must hold before any live publish of the successor. Phase 2 data writes (Travel OS) follow only after that confirmation.

---

## Addendum after delta check (R1–R7)

Delta check result (independent reviewer, 2026-10-07): **PHASE 1: PASS.** E-N1 closes N1 and E-N2 closes N2, both checked against v531. Travel OS may start the §3.2 data writes (Phase 2 step 1). The items below amend the errata. R1 and R2 must be closed **before the Phase 2 build**, and R3 before the live publish.

| Id | Sev | Change |
|---|---|---|
| R1 | MEDIUM | **Every watermark gets the tolerance.** E-N2 watermark = (first valid of `production.classified_at` → `production.safety_as_of` → `production.updated_at`) **− 120 s**.<br>New Travel OS writer rule: never move `classified_at` or `safety_as_of` past the `at` of a `production_mutation: true` event that has no event-level `classified_at`. Classify that event first, by writing its `classified_at`.<br>Fixture `#race`: the event's `at` is 30 s before `classified_at` and the event is unclassified → amber. |
| R2 | MEDIUM | **No roll-off.** Rule 4 runs a separate read of events where `production_mutation == true`. That read is not limited by `at` order or by the 60-event window, so events with a missing `at` are included.<br>If the platform query cannot filter this way, Travel OS mirrors every unclassified report in `production.unclassified_reports[]` (`{event_id, at, workstream}`) and removes an entry only when it classifies it. The card goes amber while that list is non-empty.<br>Fixture `#rolled-off`: an unclassified report older than the 60 newest events → still amber. |
| R3 | MEDIUM | **Privacy patterns narrowed (supersedes E-N8's list).** Only these are masked: `session_[A-Za-z0-9]+`, `github.com/<x>` URLs, `@handle`, e-mail, `+`-prefixed phone numbers, and an explicit list of known personal handles kept **outside** the page source (supplied to the scan, not to the page).<br>Repository paths, branch names and doc paths stay visible as evidence (owner LU §11). The DOM scan uses exactly these patterns and must find 0 matches. |
| R4 | LOW | **Legacy register id** = the string up to the first space or `(` (`"OD-MARSA-74 (non-blocking, before W-RATES)"` → `OD-MARSA-74`). With that rule, v531 gives `+2 unreconciled` (D-MAP, SEC-1). The rule falls away once E-N1 makes the register structured. |
| R5 | LOW | The first-viewport budget is not asserted. The §8.3 preview at 375 × 640 is checked against the v531 owner-card state: 2 items, `+2 unreconciled` and `8 workstreams still list decisions`. The result is shown to the owner for §14 acceptance. |
| R6 | LOW | **E-N6 placement corrected.** NEXT GATE is not in the header. It renders as the footer line of ACTIVE NOW (`NEXT GATE <stage> · <code> ▸`), directly above PATH TO LIVE, so the owner's §1 order is kept. |
| R7 | LOW | `active_now` gets one `orchestration.active_now_as_of`, which is used for staleness; `since` stays display-only. `freshness.path_confirm_within_minutes` (default 360) is added to the §3.2 field list. |

Live-publish conditions for the successor:
1. E-N7: matrix reconciled, or an owner exception is recorded.
2. R3 privacy scan finds 0 matches.
3. R1 and R2 fixtures pass.
4. R5 viewport check, then owner visual acceptance (§14).
