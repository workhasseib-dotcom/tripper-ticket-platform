# DUX Phase 1 v2.1: independent delta check (review v2.1)

**Subject.** `docs/control-center/DUX-PHASE1-v2.1.md`, commit dbaba6e. I verified the sha256 `13ae3b65a1d05e91f718b3727dded5193597b6b5aab7cf5a164285df9900e32c` (298 lines). It is a delta over `DUX-PHASE1-v2.md`, which is unchanged (sha256 `85669d85…0719`, verified).

**Baseline.** `DUX-PHASE1-REVIEW-v2.md`: 1 blocking (N1), 4 medium (N2–N5), 5 low (N6–N10).

**Reviewer.** Independent; I did not write the design. Read-only: no publish, no database write, no git. Date 2026-10-07.

**What I checked against (read-only):**

- **`status/current` version 533** (`updated_at` 16:19:00Z):
  - register `transfer_open` = {D-MAP, OD-FEATURE-PCT-METHOD, OD-MARSA-74, SEC-1}
  - `owner_decisions_required` lists both OD items; `owner_decisions` is not written
  - the 16:17Z `writer_rules` amendment is present
  - `production_mutation_at` is pinned on `transfer` and `core`
  - `classified_at`, `safety_*` and `authorized_window` are null
- **The 45 `features` documents**, live, read-only.
- **The live page.** H1 is published as version `1791389844-7b5f`, content-only (one doctype). Its content (46,557 bytes, sha256 `30585165…2fa0`) equals the reviewed H1 plus **one extra trailing blank line**; there is no other difference.
- **Controller and owner documents.** `ORCHESTRATION-v3.md` §7 and the owner texts of 15:32Z, 15:51Z and 16:00Z.

---

## Verdict

**PASS.** No blocking finding is open. **Phase 1 may be declared passed** under the owner sequence in 16:00Z §6.

Counts: **blocking 0 · medium 4 (carried to Phase 2) · low 5.**

The four carried medium items are design clarifications. They do not reopen any v1 or v2 finding, and none can produce a false green or a false "safe" today. Phase 2 must implement them, and the independent implementation review must verify them with the fixtures named below. One of them, C4, is also a data and process rule for the live H1 interim and should land now.

---

## 1. N1: is it closed?

**Yes. CLOSED.**

| Requirement | Result | Evidence |
|---|---|---|
| Green impossible while any non-parked owner decision is open, in any scope | **MET** | `owner_decisions[]` must hold every non-parked OPEN decision with a `scope` (§4.2). O1 fires on any OPEN item. O4 (green) requires D to be empty **and** R ⊆ X **and** fresh **and** not older than the register. Decision (b) is narrowed to parked and long-term items only. A writer rule puts every OWNER DECISION REQUIRED record into `owner_decisions`, `open_ids` and the register in the same round. |
| Reconciliation covers the whole register | **MET** | R is `open_ids[]` plus a defensive union of every structured section: `transfer_open` and `conditional` keys, every `ids[]` (theme, content_os), `transfer_launch_ids`, `pending_not_yet_asked`, and any unknown section, which counts as open. There is an explicit skip list. Checked against today's register keys: every section is either on the skip list or in the union. |
| Missing or ambiguous data never yields green | **MET, with one carried clarification (C1)** | Absent `owner_decisions` gives O0 grey. Stale, future-dated or older-than-register gives O2 amber. Unaccounted ids give O3 amber. An unknown register section gives amber. An item in D but not in R still shows the card plus a warning. **Residual:** an item whose `state` is neither "OPEN" nor "CLOSED" (e.g. "PENDING") is not in D. If its id is also missing from R (register lag), green becomes possible (C1). |
| Today's data: NOT RECORDED before `owner_decisions` is written | **MET** | Version 533 has no `owner_decisions`, so O0 grey **OWNER ACTIONS NOT RECORDED**. |
| Today's data: NEEDS YOUR DECISION (2) once written | **MET** | R = {D-MAP, OD-FEATURE-PCT-METHOD, OD-MARSA-74, SEC-1}. With §4.2 as written, D = {OD-MARSA-74, OD-FEATURE-PCT-METHOD} and X = {D-MAP, SEC-1}, so O1 shows **NEEDS YOUR DECISION (2)**: OD-MARSA-74 · TRANSFER_LAUNCH, then OD-FEATURE-PCT-METHOD · DASHBOARD. Green would require both to close **and** R ⊆ X. |

## 2. N2–N10 and the new rules

| ID | Status | Check |
|---|---|---|
| N2 classified_at | **CLOSED** (C4 carried) | Uses `production.classified_at`, controller-only, with **no fallback**. A missing value makes every report unclassified, so the successor cannot ship before Phase 2 step 1 writes it; §8.1 step 1 and retirement criterion 1 both require it. Equality counts as classified, which is sound because only the controller writes it. Future-dated report times count as unclassified. **H1 coexistence:** the 16:17Z `writer_rules` amendment is live, and both pins are written. H1's `production.updated_at` and the successor's `classified_at` are written together from step 1 on, and retirement is defined. Sound. Gap: see C4. |
| N3 window grace | **CLOSED in direction** (C2, C3 carried) | P1b gives blue only when *every* unclassified report is in-window and matches. P1c gives amber for at most 15 minutes after close, then red (P2). A mismatched `window_id` is red. The fail-safe direction holds: it ends red unless the controller classifies. Two matching and data-source gaps are carried (C2, C3). |
| N4 path code | **CLOSED** | Strictly additive. `state` keeps its meaning (live values now read e.g. "DONE (REVIEW_GO 15:41Z)", "RUNNING (code dispatched 16:12Z)"). The new `code` and `updated_at` fields drive colour and next gate. No `code` means NOT STRUCTURED, with no guessed next gate. |
| N5 bidi | **CLOSED** | Direction comes from a script test (any Arabic-script character → `dir="rtl" lang="ar"`), not `dir="auto"`. **Spot-check on the live `features` documents:** all 22 Latin-leading `baseline_status` texts contain Arabic and resolve to RTL. I checked rows 1 ("Controller موجود…"), 2 ("Freeze/review/rollback…"), 12, 14, 25, 30 and 42. In an RTL paragraph the leading Latin run sits at the start (right), and the final Arabic full stop lands at the paragraph end. The 5 English `status_summary` texts updated at 16:10Z resolve to LTR. |
| N6 budget | **CLOSED** | The long-term link has moved to the Roadmap summary. 84 + 128 + 36 + 116 + 132 + 32 = **528 px** with 3 Active rows plus a heading count (worst case). The green-line case is **552 px** with 6 rows. Both are ≤ 560. The owner's six questions are answered in the first viewport. |
| N7 as-of comparison | CLOSED | O2 compares with the register's `updated_at` plus a 120-minute window. The writer rule covers the refresh. |
| N8 history `field` | CLOSED | Text changes are traceable. UNTRACED CHANGE uses only the % entries. |
| N9 `current` | CLOSED | Optional registry field, never inferred. |
| N10 shadcn defect | CLOSED | Added to §8.5. |

## 3. Owner requirements still hold

| Requirement | Result |
|---|---|
| Six-question first viewport (15:51Z §8) | Holds (N6 budget). Order unchanged from v2. |
| Section order and names (15:51Z §8) | Holds. v2 §2.1 is unchanged except owner row 2. |
| ROADMAP COMPLETION ESTIMATE (15:51Z §7) | Holds. v2 §2.4 is unchanged, and the labels are live in H1 (verified on the published page). |
| SYSTEM FEATURE COMPLETION (16:00Z §3) | Holds. v2 §2.5 / §3.10 plus N5, N8 and N9 refinements. Registry-driven, no computed %, null shows NOT BASELINED, ten filters, show-all. |
| No React / Tailwind (OD-DUX-SHADCN = A) | Holds. v2 §6 is unchanged. |
| Phase 2 gate sequence (16:00Z §6) | Holds (§8.1): PASS → implementation → independent implementation review → owner visual preview → replacement. |
| Isolation | Holds. All new fields are controller-only and additive. No lane-read field changes meaning (N4). |

---

## 4. Carried items for Phase 2 (implementation must satisfy; the implementation review verifies)

| ID | Severity | Item | Required in Phase 2 |
|---|---|---|---|
| C1 | MEDIUM | §3.4 owner set D: an ambiguous item `state`, or a non-array `owner_decisions` | D = every item whose `state !== "CLOSED"`, so an unknown state counts as open. Alternatively an unknown state gives amber "OWNER DECISION STATE UNKNOWN". A non-array `owner_decisions` is treated as absent (O0). Fixture `#owner-bad-state`. |
| C2 | MEDIUM | §3.1 P1b, a report without `window_id` | As written, *any* lane's report inside an open window, without a `window_id`, renders blue. That would hide a non-window lane mutating during someone else's window. Until the `window_id` writer rule is adopted, match on the report's workstream equal to the window holder / scope workstream. After adoption, a missing `window_id` is P2 red. Fixture `#window-foreign-lane`. |
| C3 | MEDIUM | §3.1 P1c and §4.7, window bounds after close | After close, `authorized_window` is null, and the only record is `production_lock.last_window`. Its times are free text (`authorized`, which also contains a personal name) and must not be parsed. Add structured, name-free `last_window.{id, from, to, closed_at}` to §4.7. If the bounds are unavailable, P1b and P1c do not apply, so the result is P2 red. Fixture `#window-closed-no-bounds`. |
| C4 | MEDIUM | §3.1-b H1 interim (also a data rule now) | The 16:17Z `writer_rules` amendment says lanes never write `production`. It does **not** say that the controller may re-stamp `production.updated_at` *only* as a classification act. While H1 is live, a non-classification write to `production` (e.g. refreshing `live.verified_at`) while a report is pending would silently classify that report. **Now:** add to `writer_rules`: "the controller re-stamps production.updated_at only after classifying every report since its previous value". **Successor:** `classified_at` keeps the same rule ("moves forward only after classification", §4.7). |

## 5. Lows

| ID | Item | Suggestion |
|---|---|---|
| L1 | §3.4 R: the ids of an *unknown* object section are not defined (its keys or its name). Either way the result is amber, which is fail-safe. | Define it: an unknown section contributes a pseudo-id `SECTION:<name>`, so the amber state names it. |
| L2 | §3.1-a: a future-dated `classified_at` is covered only by the generic v2 §3.8 rule. | State it in §3.1-a: a future-dated `classified_at` counts as missing. |
| L3 | §2.5 script rule: an English-majority text with a single Arabic word would render RTL. All of today's texts render correctly. | Optional: majority-script rule. Keep the 320 px check. |
| L4 | The published H1 content has one extra trailing newline compared with the reviewed file. This is benign. | Record the actual published content sha256 (`30585165…2fa0`, 46,557 bytes) in the H1 publish event, for rollback integrity. |
| L5 | `open_owner_questions.count` = 3 while 4 keys are open. `transfer_open` holds a DASHBOARD-scoped decision. The UI never reads counts, and `scope` in `owner_decisions` is authoritative. | Travel OS data hygiene (§8.5). |

## 6. Owner questions

None.
