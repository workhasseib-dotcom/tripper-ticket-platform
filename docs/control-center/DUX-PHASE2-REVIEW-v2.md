# DUX Phase 2: data-writes v2 delta check (review v2)

**Subject (commit 49c4b03).**

| Item | Detail |
|---|---|
| `dux/phase2/data-writes-v2.json` | sha256 `a39b0a8e…84ff`, verified; identical to the workspace copy |
| `DUX-PHASE2-BUILD-v1.md` | §5-v2 |
| Workspace | `snapshot-v2.json` (`316a3c93…c396`), `preview-target-v2.json` (`1a2c6ca2…765b`), `tools/make_writes_v2.py`, harness |
| Page | unchanged: `f43368e0…1171`, verified |

**Baseline.** `DUX-PHASE2-REVIEW-v1.md` (GO_WITH_CONDITIONS; B1, B2, M1–M8).

**Reviewer.** Independent. Read-only: no publish, no database write, no git. Date 2026-10-07.

**What I checked against (read-only):**

- `status/current` **version 540** (17:02:37Z).
- The real store query `events where production_mutation == true`.
- `OWNER-QUESTIONS-REGISTER.md` rows L156–L164 (16:59Z; the register sha in data says commit 072edbf, pushed).
- `W-PHASE3-4-RESULT-v1.md` and the flagged event records.
- The harness, re-run on a private copy.

---

## Verdict

**WRITE_GO_WITH_CONDITIONS.** Counts: **blocking 0 · medium 2 · low 3.**

- B1, B2 and M1–M8 are resolved.
- The expected render is **NEEDS YOUR DECISION (2)** · PRODUCTION **SAFE** (T2 ON) · next gate **PI**. It is never green.
- The conditions below are **execution rules for the batch**. They do not require changes to the list. Travel OS may write once it follows them.

---

## 1. B1 and B2 (check 1)

| Check | Result |
|---|---|
| 2 OPEN items | ✓ **SEC-1-ORDER** (SECURITY, blocks PUBLIC ON, raised 11:57Z) and **D-AGREE** (TRANSFER_LAUNCH, blocks W-RATES). Both match the register rows L164 and L162 ("OPEN"), and `orchestration.owner_decisions_required` at v540 lists both. |
| Id "SEC-1-ORDER" reconciles | ✓ The live `open_owner_questions.transfer_open` keys at v540 are exactly {D-AGREE, D-MAP, SEC-1-ORDER}; the old key `SEC-1` is gone. The id equals the register key, so O3 matches it exactly. (`work_items.SEC_1` is a work-item name and is not part of the register union.) |
| Every closed item cites a real register row | ✓ DEP-CLASS-1 L156, DEP-CLASS-LANE L157, CHILD-SEATS L158, D-MARSA L159, G3-PACK (split) L160 and OD-7 L163 all exist with the cited sources. OD-4, OQ-GEO-16, OD-GEO-5, PHASE3-FINAL-GO, OD-FEATURE-PCT-METHOD and OD-MARSA-74 are as verified in review v1. G5-ADOPTION is PARKED, matching register "DEFERRED by owner" and `open_owner_questions.deferred`. N1–N7 are PARKED, matching the register's parked rows. |
| D-MAP the only exclusion | ✓ Register L161 rewords it: "DEFAULT REQUEST_ONLY … excluded from the owner card". |
| `open_ids` complete | ✓ `["D-MAP","SEC-1-ORDER","D-AGREE"]` equals the `transfer_open` keys. The page's register union also picks up `deferred.G5-ADOPTION`, which is accounted for by the PARKED item. `conditional`, `pending_not_yet_asked`, `transfer_launch_ids`, `theme.ids` and `content_os.ids` are empty. |
| `ws_refs` | ✓ All 30 texts match live v540 exactly (no difference in either direction). |

## 2. M1–M8 (check 2)

| ID | Result | Note |
|---|---|---|
| M1 | ✓ | 0 occurrences of "UNKNOWN" in the list. Unknown values are `null`. |
| M2 | ✓ | Name-free replacement for `last_window.authorized`, plus a `writer_rules` append (operators by role only; historical texts unaltered). Both are **not live yet** at v540 (`writer_rules` lacks "OPERATOR IDENTITY"; `authorized` still names the operator), so they must be in this batch. |
| M3 | ✓ | Rollback hash, bytes and version are left `null` until replacement time, with the read-before-replace rule. The last observed published content, `30585165…2fa0` (46,557 B), is noted correctly. |
| M4 | ✓ | 7 history entries, checked against the records. PHASE1+2 `transfer-20261003T082700Z` PHASE_2_PASS. 10-04 attempt `phase3-window-result-20261004T195959Z` STOPPED_NOTHING_CHANGED. W-HOLD-1 at 19:20:06Z, record `core-hold-resolve-done-…191253Z`. W-PHASE3-4 at 14:08:30Z STOPPED_SAFE_AFTER_W0 (`W-PHASE3-4-RESULT-v1.md` L6–L8). W-PHASE3-6 STOPPED_AFTER_W0. W-PHASE3-7 PASS. W-PHASE4-1 PASS. No names. W-PHASE3-2/3 are not included; their result events are not flagged `production_mutation`, so leaving them out is consistent (L3). |
| M5 | ✓ | OD-7 cites register L163. |
| M6 | ✓ | `active_now` comes as a rule plus a template and a marked "not to copy" example. Path codes are re-checked at write time. At v540 they are still DONE / RUNNING / WAITING ×4 / BLOCKED / WAITING ×3. |
| M7 | ✓ | `snapshot-v2` and `preview-target-v2` contain **0** owner-handle, operator-name, session or e-mail hits. The repo owner segment appears only as `•••/travel-os`. The handle list sits outside the repo (`scratchpad/dux/private/`). |
| M8 | ✓ | Tiers confirmed (geo → supporting). The `review` record fix and boolean `production_mutation` are in the batch. Execution rule: see W3. |

**Harness.** Re-run on a private copy: **58 / 58 cases, 110 / 110 checks.** The single "v2 privacy" check failed at first only because my copy could not reach the handle list at `../private/`. With that path linked, it passes, and the result matches the builder. New cases checked:

- `target-v2`: O1 (2) and P6.
- `target-v2-synced`: HEALTHY with O1 (2).
- `target-v2-sec-excluded-wrong`: amber O3 naming both open items, never green.
- `live-v538`: P2, O0, sync C1.
- `ws-report-no-time`: P2. This closes review v1 L2.

## 3. Expected render (check 3)

After the batch, against live v540:

| Element | Render |
|---|---|
| PRODUCTION | **SAFE · T2 ON** (P6). The real query returns the same 22 flagged events (newest 2026-10-05T21:39:32Z); all are covered by `classified_at = WRITE_TIME`. |
| Owner action | **NEEDS YOUR DECISION (2)**: D-AGREE, then SEC-1-ORDER. |
| Next gate | **PI** |
| Public booking | OFF · NOT AUTHORIZED |
| Data freshness | LIVE |
| Control sync | The builder's DEGRADED (16:59Z, v538) is **superseded by live**. At v540 `control_sync` is HEALTHY again: `history[]` records the DEGRADED period 16:59–17:01Z as recovered. The real render is therefore **HEALTHY** (case `target-v2-synced`). This is not a defect. |

## 4. Production-block scope (check 4)

- The batch writes only controller-only fields:
  - `production.classified_at`, `safety_state`, `safety_as_of` and `history`
  - `production_lock.window_id_rule_adopted`, `last_window.from` / `.to` and the name-free `.authorized`
  - a `writer_rules` append
- Under the 16:17Z `writer_rules` the production block is controller-only, and Travel OS is the controller.
- **H1 coexistence (C4):** H1 is still live until replacement, and it treats `production.updated_at` as its classification watermark. Re-stamping it in this batch is a legitimate classification act only because there are 0 unclassified reports (verified). See W2.

## 5. Repo path in `ws_refs` (check 5)

**Acceptable.** The `ws_refs` text "REPO A (grant access to …/travel-os) …" must equal `workstreams.os0.owner_decision_required` exactly, and that text already sits in `status/current`. Writing it into `orchestration` adds no new exposure.

- **Live page.** The page never renders `ws_refs`; it shows the workstream text only in an O3 warning, which cannot occur while D is non-empty. The live page is the owner's private dashboard, and repo paths are kept there by design (input 4).
- **Preview.** The preview snapshot masks the owner segment.
- **Git.** The same repo-path form already appears throughout the Control Center records. It is a repository / organization path, not a personal name. No action needed. If the owner prefers, Travel OS can re-word the os0 text, and `ws_refs` in the same batch, to "REPO A (grant access to the Travel OS repo)".

---

## 6. Conditions (execution rules for the batch)

| ID | Severity | Rule |
|---|---|---|
| W1 | MEDIUM | **Re-verify at `WRITE_TIME`, in the same batch:** (a) run `where(production_mutation == true)`; every report must be ≥ 120 s before `WRITE_TIME`, otherwise do not write `classified_at`, `safety_*` or `production.updated_at`; (b) re-derive `active_now` and the path codes per the rule; (c) stamp `owner_decisions_as_of` last, so it is ≥ `open_owner_questions.updated_at` (17:00Z). After the batch, read `status/current` back and confirm the expected render (§3). |
| W2 | MEDIUM | **Workstream and production merge discipline.** Use `update` (merge), never `set`, on `status/current`. On `transfer` and `core`, keep `production_mutation: true` and the pinned `production_mutation_at` (2026-10-05T21:41:46Z / 2026-10-04T19:20:06Z) unchanged. Otherwise H1 and the successor show red UNCLASSIFIED. If `production.updated_at` is written, set it **equal to `classified_at`**: that is H1's watermark (C4), and it must not land past an unclassified report. |
| W3 | LOW | **"Refresh critical records" means a genuine re-confirmation** (status / `current_step` checked against the work items), not a bare timestamp bump. Age is not truth (F8). `transfer` has `stale_after_minutes: 20` while it is WAITING, so it will show CRITICAL STALE 20 minutes after every write. Either set a realistic `stale_after_minutes` for `transfer` (e.g. 360) in this batch, or accept the recurring amber subtext. |
| W4 | LOW | Optional: give the two OPEN items the drill-down fields the page can show. `options` and `recommendation` for D-AGREE: the register / status text gives "rec. A (close as superseded by OD-MARSA-74 — do not import)". For SEC-1-ORDER, give them only if a recommendation is recorded; do not invent one. |
| W5 | LOW | Optional: W-PHASE3-2 and W-PHASE3-3 (STOP results, not flagged) may be added to `production.history` for completeness, only if their records show a Production write. |

After the batch: rebuild the preview snapshot (`build_snapshot_v2.py`, privacy scan 0 hits). Then comes the owner visual preview. Replacement follows the build §7 plan, with the rollback hash read at replacement time.
