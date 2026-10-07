# DUX hotfix H1 (live page): independent review (v1)

**Subject.** I verified both hashes:

| File | sha256 | Size |
|---|---|---|
| `docs/control-center/dux/hotfix-h1.html` | `5042dcc085538c8aab5ea70126b737aba0e51289093df0129834bd0b5be244e8` | 47,107 bytes |
| `docs/control-center/dux/hotfix-h1.diff` | `b4a9942b2a9850df6746704537ec894c462178f0b177df91a2eae41d9b257849` | 10 hunks, +43 / −21 |

**Baseline.** The live page is artifact `N7LJatAD4ohJNrvubti27y`, version `1790996145-d0f7`, contract 0.2.66, capability `db` (read view, write owner). I fetched its served `index.html` (sha256 `f9d0962c…d760d7`).

**Owner basis:**

- 15:51Z §6: the red PRODUCTION MUTATED alarm is only for a CURRENT unexpected, unsafe or unauthorized mutation, and T2 ON is the approved current state.
- 15:51Z §7: the roadmap is labelled ROADMAP COMPLETION ESTIMATE.
- 15:51Z §9: clock skew is handled explicitly.
- 16:00Z §6: H1 is published only after its own independent review.

**Reviewer.** Independent. This review was read-only: no publish, no database write, no git. Date 2026-10-07.

---

## Verdict

**APPROVE_WITH_CONDITIONS.** Counts: **blocking 1 · medium 2 · low 6.**

The blocking item (H-B1) does not require a code change. It is closed by the data and writer-rule write listed in §4 below, which must land **before** the publish.

The code is correct as a diff:

- It is exactly the live page plus the diff.
- It removes today's false alarm.
- It keeps every data read and the RTL roadmap logic.
- It adds no library and no personal data.

**The problem is the alarm's "classified-at" time.** It is `production.updated_at`, and today's `writer_rules` let lanes write that field in the same batch as their own Production-mutation report. Until that rule changes, a lane that reports a real mutation by the book suppresses its own alarm.

---

## 1. Integrity (check 1)

- **H1 equals live plus diff, exactly.** I applied `hotfix-h1.diff` to the fetched live `index.html` with `patch`. The result is byte-identical to `hotfix-h1.html` (same sha256 `5042dcc0…44e8`). `diff` shows 43 added and 21 removed lines, with no other change.
- **Same data reads.** The 7 `db` read call sites are unchanged: `status/current`, its `events` (latest 60), `phases`, `board/summary`, `waiting`, `log`. There is no `features` read. Polling cadence is unchanged.
- **No new libraries.** The only external resource is the existing Google Fonts stylesheet. There is no `<script src>`.
- **RTL roadmap intact.** Only label text changes inside `<div dir="rtl" lang="ar">`. The added English runs use the existing `.code-en` class (`direction: ltr; unicode-bidi: isolate`). Roadmap JS is untouched.
- **No personal data.** I scanned for personal names, handles, `session_` and e-mail patterns: no hits. The new skew text prints only event workstream / step and timestamps.

## 2. Alarm logic (check 2)

I ran the H1 `prodMutation()` from the file, in node, against live `status/current` version 527/530 data and synthetic scenarios:

| Scenario | H1 result | Correct? |
|---|---|---|
| Live state today: T2 ON, proxy `PRESENT (458)`, state `UNCHANGED`; `transfer` and `core` with `production_mutation: true`, older than `production.updated_at` 15:46Z; 0 flagged events in the latest 60 | no alert. `#pT2` / `#pProxy` neutral. `#pState UNCHANGED` neutral. | yes |
| `current_unsafe_mutation` set (object) | red, CURRENT UNSAFE PRODUCTION MUTATION | yes |
| New lane event with `production_mutation: true` at 16:30, production block untouched | red, UNCLASSIFIED PRODUCTION REPORT — CHECK | yes |
| `transfer` routine write at 16:20 without `production_mutation_at` | red, UNCLASSIFIED (false alarm) | **needs the §4 write** |
| Same, with `production_mutation_at` set | no alert | yes |
| `production.updated_at` missing | transfer and core both flagged (fail-safe) | yes |
| **A lane following `writer_rules`: production block + event in one batch, event `at` = `production.updated_at`** | **no alert** | **no: H-B1** |
| `production.updated_at` future-dated (2026-10-08) and a new flagged event | no alert | no (H-L1) |
| `current_unsafe_mutation: false` | red, "false" | edge (H-L2) |

T2 ON, proxy, `UNCHANGED` and older history never fire. Missing times fail safe. The alert title switches correctly between UNSAFE and UNCLASSIFIED.

## 3. Precondition (check 3)

The writer's precondition is sufficient for the current records and correct as far as it goes, but it is incomplete: H-B1 needs the writer-rule change as well.

**Workstreams.** Only two workstreams have `production_mutation === true`:

| Workstream | `updated_at` | `heartbeat_at` | `production_mutation_at` |
|---|---|---|---|
| `transfer` | 2026-10-07T13:28:48Z | 2026-10-05T21:39:32Z | missing |
| `core` | 2026-10-04T19:12:53Z | 2026-10-04T19:12:53Z | missing |

`review` holds the string `"NONE"`, which is not `=== true`, so it does not fire. No other workstream is flagged.

**Events.** 11 events carry `production_mutation: true` among the latest 200. All are dated 2026-10-05, at 21:39:32Z or earlier, and none is among the latest 60 that the page reads. None would fire.

**Proposed values.**

- `transfer.production_mutation_at = 2026-10-05T21:41:46Z` is the W-PHASE4-1 close (`production_lock.last_window.closed_at`). Correct.
- `core.production_mutation_at = 2026-10-04T19:20:06Z` is the W-HOLD-1 close. Verified in `FINAL-PHASE3-GOPACK-v1.md` L57 and `SESSION-CAPSULE.md` L29.

Both are window-close upper bounds, which is the conservative choice. Without them, the next routine or heartbeat write to `transfer`, the critical-path workstream that is written often, raises a false UNCLASSIFIED alarm.

**Ordering.** The write cannot be "the same batch as the publish", because a publish is not a database write. It should land **before** the publish. The old page ignores `production_mutation_at`, so writing first is harmless.

## 4. Data writes required before publish (exact)

Apply these in one Travel OS batch on `status/current`, pinned with `if_version`, before publishing H1.

**1. `writer_rules`: amend the Production sentence (closes H-B1).**

Replace "Production changes go to status/current.production {state, t2, transfer_booking, proxy, updated_at, source} in the same batch, with production_mutation true." with:

> "Lanes never write status/current.production (it is controller-only, including updated_at). A lane that changes Production writes, in one batch, its workstream {production_mutation: true, production_mutation_at: <UTC>} and an event with production_mutation: true. The controller re-stamps production.updated_at only as a classification act, after reviewing every report since the previous value."

Also brief BUILDER and every lane that can touch Production on this rule before the next window.

**2. Pin the two historical reports.**

- `workstreams.transfer.production_mutation_at = "2026-10-05T21:41:46Z"`
- `workstreams.core.production_mutation_at = "2026-10-04T19:20:06Z"`

**3. Do not re-stamp `production.updated_at` in this batch.** Keep `2026-10-07T15:46:00Z`. Do not write `current_unsafe_mutation` as anything other than `null` or an object.

**4. Event.** Record `ctl-dux-h1-…` with the batch, the before and after page content hashes (see §6), the contract (0.2.66, unchanged) and the capability (unchanged).

**Alternative to item 1 (code).** Replace `ts(p.updated_at)` with a controller-only `production.classified_at`, written as `2026-10-07T15:46:00Z` in the same batch, compare with `>=`, and treat a future-dated `classified_at` as missing. This changes the reviewed code and needs a delta re-check of the `prodMutation()` hunk. The data route above needs none.

## 5. Skew and labels (check 4)

**Skew.** It matches owner 15:51Z §9.

- `FUTURE_SKEW_MS` is 60 s.
- Values more than 60 s ahead are excluded from Last data update, and events are included in the skew count.
- An amber `clock skew +Ns` tag shows the newest skewed source, its recorded ISO time and this device's ISO time, so both readings are named.
- Event rows keep their place and content, with a `FUTURE-DATED +Ns · CLOCK SKEW` tag. Nothing is hidden or altered.
- `ago()` prints `in the future (+Ns)` beyond the tolerance.

Remaining gaps are in H-L3.

**Labels.** They match owner 15:51Z §7.

- Section `<h2>` is "ROADMAP COMPLETION ESTIMATE".
- Meter 1 reads "تقدير إنجاز خارطة المراحل" + ROADMAP COMPLETION ESTIMATE.
- The MVP meter is renamed ("… جزء الـ MVP" + ESTIMATE) with "NOT TRANSFER READINESS".
- A footnote in Arabic and English says the figure is not system completion, Transfer, Production or Public Booking readiness.
- The metric and its computation are kept.

Remaining gaps are in H-L4.

## 6. Served shell vs content (check 5)

**This matters, but only mildly.** The fetched `index.html` (and therefore `hotfix-h1.html`) has three parts:

1. The platform's document shell on line 1: `<!doctype html><html><head>…<style>:root{color-scheme:light;…}body{…background:#faf9f5…}</style></head><body>`.
2. The page content, from `<title>` on.
3. The shell's closing `</body></html>`.

The shell line is byte-identical in both files. A publish wraps the page in the shell again. Publishing the full file would nest a second doctype / html / head / body inside the body. Browsers tolerate this: inner structural tags are dropped and the shell `<style>` still applies. However, the stored source would no longer match the original, and the shell CSS would be duplicated.

**Publish the content only:** the bytes between the end of line 1 and the final `</body></html>`.

| Version | Content sha256 | Content bytes | Use |
|---|---|---|---|
| H1 | `235dca04c4f1a77944ee0d65ffb6b0c765ad8100a2e4c49f5dff3b53745b348c` | 46,556 | publish |
| Live (rollback) | `22995120a88f93fd4df2ab28ad61be81e5a26228d26a413e814ef35a3a5a7c6d` | 43,608 | rollback |

Keep the contract (omit `contract`) and the capabilities (omit `capabilities`) on republish. Record both content hashes in the event.

## 7. Findings

| ID | Severity | Location | Finding | Expected correction |
|---|---|---|---|---|
| H-B1 | **BLOCKING** (closed by §4 item 1, no code change) | `prodMutation()`: `classifiedAt = ts(p.updated_at)`, `newer = t > classifiedAt` | Today's `writer_rules` let lanes write `status/current.production` (including `updated_at`) in the same batch as their own `production_mutation: true` event. A by-the-book report is therefore never newer than classified-at, and the alert never fires. I demonstrated this in node: event `at` = `production.updated_at` gives no alert. This defeats the alarm for exactly the case owner §6 keeps it for: an unexpected or unauthorized mutation. | Before publish: the writer-rule amendment in §4 item 1 (controller-only production block; lanes report via workstream and event). Or the code alternative in §4, with a delta re-check. |
| H-M1 | MEDIUM | `prodMutation()` | The alert does not know about authorized windows. During an owner-authorized window, BUILDER's reports raise red UNCLASSIFIED until the controller re-stamps `production.updated_at`. Those are expected mutations (owner §6). This is acceptable for the interim only with a procedure. | Controller procedure: at window close, set `production_mutation_at` on the window's workstream and re-stamp `production.updated_at` (classification). Tell the owner that a red UNCLASSIFIED during an open window means reports are awaiting classification. The successor handles this properly (v2 review N3). |
| H-M2 | MEDIUM | `ts(w.production_mutation_at) \|\| ts(w.updated_at)` | Once pinned, `production_mutation_at` masks a *later* mutation recorded only in the workstream: the flag is sticky and the old pin wins. Coverage then depends on the lane also writing a flagged event. | Covered by the §4 item 1 wording (workstream **and** event, with a fresh `production_mutation_at`). Add it to the lane briefs. |
| H-L1 | LOW | `classifiedAt` | A future-dated `production.updated_at` silently classifies every report up to that future time. No skew guard is applied to it. | Successor: treat a future-dated classification time as missing (v2 P7 does this for `safety_as_of`). For H1, the controller stamps from `date -u` only. |
| H-L2 | LOW | `u != null` | Any non-null, non-object value (e.g. `false`, `""`) raises red with that text. | Data rule: `current_unsafe_mutation` is `null` or an object, never anything else. |
| H-L3 | LOW | `isStale()` / `lastTouch()` / `renderNow()` / `ago()` | Future-dated workstream times still count as fresh in the stale logic and the "Live now" pick. Ages up to 60 s ahead print "0s ago". The owner requirement (exclusion from the latest update and explicit identification) is met; these are side paths. | Successor §3.8 / §3.9 already covers them. No H1 change needed. |
| H-L4 | LOW | Roadmap | The current-phase meter (`المرحلة الحالية`) and the track heading `المشروع كله على شريط واحد` ("the whole project on one bar") are not individually relabelled. The section heading and footnote cover them. | Successor: label the track "ROADMAP COMPLETION ESTIMATE · by planned weeks". |
| H-L5 | LOW | `prodMutation()` | `transfer_booking = ON` no longer raises the alert; the `#pTb` chip stays red. Public Booking ON without authorization relies on the controller writing `current_unsafe_mutation`. This is consistent with owner §6 (classified by the controller). | None for H1. The successor rule B2 (red chip plus P1) stands. |
| H-L6 | LOW | `#prodAlert` | There is no `role="alert"` on the alert. The gap predates H1. | Successor (v2 §5.1). Optional in H1. |

## 8. Regression risk (check 6)

Low.

- Every new DOM id (`fSkew`, `fSkewText`, `prodAlertTitle`) exists in the markup.
- `cls(v,'prodinfo')` returns the neutral class.
- `renderEvents` reuses the existing in-scope `t`.
- `prodMutation()` has one caller (`renderProd`), which was updated to the new return shape.
- `#nProd` and `#pState` / `#pTb` keep the old `'prod'` rule.
- The roadmap computation, `renderPanels`, polling and failure handling are unchanged.

**Post-publish check, within 15 minutes:**

1. There is no red alert with live data.
2. The T2 and proxy chips are neutral.
3. The roadmap labels and percentages equal the pre-publish values.
4. The `Last data update` source is not future-dated.

Any mismatch means republishing the live content (sha256 `22995120…7c6d`).
