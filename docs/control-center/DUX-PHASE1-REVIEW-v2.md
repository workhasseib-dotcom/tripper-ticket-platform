# DUX Phase 1 v2: independent delta re-check (review v2)

**Subject:** `docs/control-center/DUX-PHASE1-v2.md`, commit 1396c2d. I verified the sha256 `85669d85990ad8615c0033ab6ec9b41ed9c4a34f72132816cae6960f23b20719` (866 lines).
**Baseline:** `DUX-PHASE1-REVIEW-v1.md` (findings B1–B5, M1–M11, L1–L12).
**Reviewer:** independent. I did not write the design. This re-check was read-only: no publish, no database write, no git.
**Date:** 2026-10-07.

### Sources checked

I checked every closure against the sources below, not only against the writer's §0 table.

- **Owner text:**
  - `OWNER-DECISIONS-CAPACITY-LUGGAGE-DASHBOARD-v1.md` §5 (15:32Z)
  - `OWNER-CORRECTION-SEDAN-SEATING-DASHBOARD-v1.md` §5–§9 (15:51Z)
  - `OWNER-DECISIONS-DUX-V2-FEATURES-v1.md` §1, §3, §5, §6 (16:00Z)
  - `SYSTEM-FEATURE-COMPLETION-BASELINE-v1.md` (16:03Z)
- **Live page:** artifact `N7LJatAD4ohJNrvubti27y`, version `1790996145-d0f7`. The served `index.html` sha256 is `f9d0962c…d760d7`, which matches the v2 pin.
- **Live data, read-only:**
  - `status/current` version 530 (`updated_at` 16:04:00Z)
  - the 45 `features` documents
  - the latest 200 events
- **Registry and controller record:**
  - `FEATURE-REGISTRY.json` in the working tree
  - `ORCHESTRATION-v3.md` §7 (round 16:10Z)

---

## Verdict

**ACCEPT_WITH_CONDITIONS. Not yet PASS.** Counts: **blocking 1 · medium 4 · low 5.**

v2 is a substantial, careful revision. B2, B3 (target state), B4 and B5 are closed, as are M1–M8, M10, M11 and all twelve lows. The SYSTEM FEATURE COMPLETION section meets the owner's 16:00Z §3 specification, with one bidi correction (N5).

**One blocking item remains: N1, a residual of B1.** The owner card is scoped to Transfer / launch decisions, and it is reconciled only against `open_owner_questions.transfer_open`. Under those rules the page can show green **NO OWNER ACTION REQUIRED** while an owner decision is open. A live example exists: `ORCHESTRATION-v3.md` §7 (16:10Z) raises **OD-FEATURE-PCT-METHOD** and **OD-MARSA-74**. OD-FEATURE-PCT-METHOD is about this very dashboard, and the rules would exclude it. This contradicts two owner texts:

- 15:32Z: "NEEDS YOUR DECISION card only when an owner decision exists".
- 16:00Z §5: the green line only when the list is "reconciled with the open-question register". That means the register as a whole, not its Transfer subsection.

**Path to PASS.** A v2.1 (or an erratum) that corrects N1 in §3.4 / §4.2. This is a document-only change. A delta check of that section by this reviewer is then enough for **PHASE 1 PASS**, under the owner sequence in 16:00Z §6.

Medium items N2–N5 can become Phase 2 acceptance criteria. N2 shares its root cause with the H1 blocking item, so its data-rule part should land now, with H1 (see `DUX-H1-REVIEW-v1.md`).

---

## 1. Closure of the v1 findings

| ID | v1 finding | Status | Verification (not just the writer's table) |
|---|---|---|---|
| B1 | Owner action: duplicate source, unguarded green | **PARTIAL, open** (see N1) | Single structured list `orchestration.owner_decisions[]`. The old fields are declared mirrors that the UI never reads for state. O0–O4 are fail-safe for missing, stale and unreconciled `transfer_open` keys, and the UI counts items itself: all sound. **Gap:** scope is Transfer-only (decision b), and O3 checks only `transfer_open`. Non-transfer and newly raised owner decisions can therefore leave the line green (N1). |
| B2 | `path_to_live` / `active_now` duplicates | **CLOSED** (medium N4) | It now uses the existing `orchestration.path_to_live` with the same stage ids. The fallback is verbatim and neutral; `critical_path[]` is never used. `active_now` supersedes `parallel_now`, which is kept as a declared mirror. v1's top-level fields are withdrawn (§4.6 end). N4 is about how the upgrade is done. |
| B3 | PRODUCTION not fail-safe | **CLOSED for the target state** (mediums N2, N3) | P1–P9 cover every case I raised: an UNSAFE signal in either field is red; SAFE needs explicit null, a fresh and non-future `safety_as_of`, an idle lock and an OK read; an unknown lock is amber; an unclassified report is red. The fields Travel OS still has to write are named (§3.1). The residuals are in the transitional fallback and the window case (N2, N3). |
| B4 | Roadmap label | **CLOSED** | §2.4. I verified the H1 hunks: `<h2>` "ROADMAP COMPLETION ESTIMATE", meter 1 relabelled, MVP meter renamed with "NOT TRANSFER READINESS", footnote in Arabic and English. No roadmap % in sections 0–4. Logic unchanged. |
| B5 | Clock skew | **CLOSED** | §3.8: 60 s tolerance; future-dated values excluded from latest, freshness and as-of checks; tagged in place, unaltered; both readings named; no "0s ago" beyond the tolerance. This matches owner 15:51Z §9. H1 implements the header and event part (verified). |
| M1 | Critical-slot clause | CLOSED | Dropped. An outage creates no alert (§2.3, P9). |
| M2 | Sync freshness | CLOSED | C2 / C3 with `confirm_within_minutes` (default 120). |
| M3 | Privacy | CLOSED | `last_window.authorized` / `.holder` / operator are never rendered. Rendering is an allow-list (§5.3). The preview is copy-only, followed by a PII scan (§8.3). I found no personal data in v2, the registry or H1. |
| M4 | shadcn reading | CLOSED (owner) | OD-DUX-SHADCN = A, 16:00Z §1. §6 matches it. `orchestration.frontend_toolchain.shadcn_ui` still says "component foundation" (N10). |
| M5 | Stale classification | CLOSED | `tier` and `at_rest` come from data. Critical is never excluded. The transitional rule is labelled. I reproduced the count for version 527: 13 stale, 10 at rest, 3 counted (transfer, core, geo). |
| M6 | Live read path | CLOSED | API-shaped stub, fault injection, revoked state, a field-by-field post-publish list with a 15-minute rollback, contract and capability recorded. |
| M7 | Checklist gaps | CLOSED | Fixtures and checks added (§8.2). |
| M8 | Block-level `updated_at` | CLOSED | Per-field `*_as_of` values, UI-side counting, and a defect list (§8.5). |
| M9 | Above-the-fold budget | **MOSTLY CLOSED** (low N6) | One-line owner items, 36 px Active rows, a 540 px budget. The budget omits two items; see N6. |
| M10 | Sync vocabulary | CLOSED | HEALTHY / DEGRADED / verbatim. `history[]` and `incident` appear only in History / Evidence. This matches live data (`state HEALTHY`, `history[]`). |
| M11 | Section order | CLOSED | Owner 15:51Z order and names used exactly. No band. Production history sits inside Evidence and History. Roadmap comes before Technical details. |
| L1–L12 | Lows | CLOSED | L2/L3 corrected. L4 uses recorded values. L5 is `#74828c`, measured per surface in Phase 2 (acceptable). L6 has 44 px pills with ARIA on every pill. L7 uses full labels. L8 uses exact equality. L9 is quoted verbatim. L10 adds the count link. L11 keeps Arabic weights 500 and 700. L12 adds a dedicated, throttled announcer. |

---

## 2. SYSTEM FEATURE COMPLETION: check against owner 16:00Z §3

| Requirement | Result | Note |
|---|---|---|
| Separate from ROADMAP COMPLETION ESTIMATE | **MET** | Different title (EN/AR), placement (after Path to live), bar style and note. No aggregate anywhere. No feature % in sections 0–4 (§2.5, §3.10, §5.4). |
| Authoritative registry, never hard-coded | **MET** | Rows come from `features/*`. Groups come from `feature_registry.groups`. Counts are made by the UI. I verified that the 45 mirror documents equal `FEATURE-REGISTRY.json` at commit cd7426f (`de96347e…`) field by field, apart from `registry_ref`. The baseline table matches the MD verbatim on all 45 rows: names, %, Arabic status text, group and critical flag. |
| Evidence-only changes, with history | **MET** | §4.6 covers the change rule, an append-only `history[]` with `from`/`to`, write order (commit → push → mirror) and an optional `evidence_type`. The UI flags `UNTRACED CHANGE` and `DELTA MISMATCH`. |
| UI never computes or estimates a % | **MET** | It shows the stored value and the stored delta. The delta check is display-only. There are no roll-ups. |
| null → NOT BASELINED | **MET** | Dashed empty bar, no number, `aria-valuetext`. Today all 45 values are integers. |
| Mobile cards / desktop sortable matrix | **MET** | `<details>` rows on mobile. On desktop, `<table>` with `aria-sort` buttons and a text filter. Sort and filter are kept in localStorage behind try/catch, as a convenience only. |
| Ten group filters | **MET** | ALL plus the 9 registry groups, in the owner's order, with UI-counted totals (8/8/8/5/5/4/3/3/1). |
| Critical / current first | **MET (interpretation)** | Critical-path first (23 modules), then `order`. "Current" is equated with critical path (N9, low). |
| Show all | **MET** | "Show all features (45)". |
| Arabic bidi | **PARTIAL** (N5) | `dir="auto"` mis-renders 22 of the 45 owner status texts. |

---

## 3. New findings

| ID | Severity | Location | Finding | Expected correction |
|---|---|---|---|---|
| N1 | **BLOCKING** | §3.4 O1–O4, §4.2 (`owner_decisions` comment "Transfer / launch decisions only (decision b)"), §10 | **Residual of B1.** The green **NO OWNER ACTION REQUIRED** line can show while an owner decision is open. The applicable list is limited to Transfer / launch decisions, and O3 reconciles only `open_owner_questions.transfer_open`. The other open sections of the register (e.g. `theme.ids`, `content_os.ids`, `conditional`, `pending_not_yet_asked`, and any new section) are never checked. Live example: at 16:10Z the controller recorded **OWNER DECISION REQUIRED — OD-FEATURE-PCT-METHOD**, about this dashboard's feature percentages, and **OD-MARSA-74** (`ORCHESTRATION-v3.md` §7). Under decision b, OD-FEATURE-PCT-METHOD would never reach the card. Owner 15:32Z says the card appears "only when an owner decision exists", and owner 16:00Z §5 requires reconciliation "with the open-question register". | (1) `owner_decisions[]` holds **every OPEN owner decision** in the register that is not explicitly parked, with `scope: LAUNCH \| OTHER` and `blocking`. The card lists all of them, LAUNCH first. Parked items (`parked_non_transfer_critical`) and the long-term `waiting` list stay behind the count link, consistent with decision b's intent. (2) O3 reconciles against **all** open id lists of the register, not only `transfer_open`. A simpler alternative: Travel OS keeps one `open_owner_questions.open_ids[]` covering every section, and O3 checks that list. (3) Writer note: an "OWNER DECISION REQUIRED" record in any controller document is written to `owner_decisions` in the same round. |
| N2 | MEDIUM | §3.1 definitions ("classified-at … during the transition, `production.updated_at`") | **The transitional classification time is writable by lanes.** `status/current.writer_rules` tells lanes: "Production changes go to status/current.production {state, t2, transfer_booking, proxy, updated_at, source} in the same batch, with production_mutation true." A lane that reports a mutation therefore re-stamps classified-at in the same batch, and its own report is never later than it. I demonstrated this with the H1 code: event `at` equal to `production.updated_at` gives no alert. The writer rules also do not reserve `safety_state`, `safety_as_of` or `current_unsafe_mutation` to the controller. | Drop the `production.updated_at` fallback. Without `safety_as_of`, every report not pinned by `production_mutation_at` is unclassified. Alternatively keep the fallback only after the writer-rule change below, and compare with `>=`. Amend `writer_rules`: the `production` block, including `updated_at`, `safety_*` and `current_unsafe_mutation`, is controller-only. Lanes report a Production change through their event and workstream (`production_mutation: true`, `production_mutation_at`). The same amendment is the data condition for H1. |
| N3 | MEDIUM | §3.1 rule order (P2 before P3) | **Expected mutations inside an authorized window raise a red alert.** During an owner-authorized window, every lane report is "unclassified" until the controller re-stamps, so P2 shows red **UNCLASSIFIED — CHECK** above WINDOW OPEN. Owner 15:51Z §6 says the red alert is only for an *unexpected, unsafe or unauthorized* mutation. | Add a rule between P1 and P2: a report whose time falls inside a non-null `production_lock.authorized_window` → blue **WINDOW OPEN**, with the reports listed as in-window. Red P2 applies only to reports outside a window, or to reports still unclassified after the window has closed. Add a `#window-report` fixture. |
| N4 | MEDIUM | §4.3, §8.1 step 1 | **The path upgrade changes the meaning of an existing field.** It moves the free text out of `orchestration.path_to_live[].state` into `note` and puts an enum in `state`. Critical-path lanes read `orchestration`. The document itself admits this is "additive apart from moving state text into note", so it is not strictly additive, and isolation from the Transfer path depends on every reader switching fields. | Keep `state` as the human text. Add `code` (DONE \| RUNNING \| READY \| WAITING \| BLOCKED) and `updated_at` per stage. The UI colours by `code` only and shows `state` as the note. The same applies to `active_now` (already new, so it is fine). |
| N5 | MEDIUM | §2.5 Bidi, §5.1 feature row | **`dir="auto"` mis-renders the owner's Arabic status texts.** `dir="auto"` takes the direction from the first strong character. **22 of the 45** `baseline_status` strings start with a Latin word ("Controller موجود…", "Freeze/review/rollback…", "workflow محدد…", "Orders/pricing موجودة…"). They would render as LTR paragraphs, which reverses the clause order of Arabic sentences and misplaces the final punctuation. | Render `baseline_status`, which is the owner's Arabic text, with `dir="rtl" lang="ar"`. Embedded Latin terms and codes stay isolated by the bidi algorithm or `<bdi>`. Use `dir="auto"` only for `status_summary`; in the working-tree registry it is now English for 5 modules. Add a 320 px visual check of rows 1, 2, 14, 25 and 30 to §8.2. |
| N6 | LOW | §2.2 budget | The 540 px budget leaves out the `Long-term Travel OS items: 7 ▸` line (≈ 24 px), which §2.1 row 2 and wireframe §7.2 place under the owner block. It also fits two full-wording freshness lines plus a 44 px button into a 60 px header. A realistic total is ≈ 564–580 px, so the 4th Active row falls below the fold at 560 px. | Move the long-term link into the Roadmap summary only. It is already there as `مستني منك (7)`. Alternatively, accept 3 Active rows above the fold. The §8.2 test will confirm either way. |
| N7 | LOW | §3.4 O2 | Comparing `owner_decisions_as_of` with `orchestration.updated_at` means `owner_decisions_as_of` must be re-stamped in **every** orchestration batch, which happens every round. Otherwise the line stays amber NOT CONFIRMED most of the time. This fails safe but is noisy. | Add a writer rule that `owner_decisions_as_of` is refreshed in every orchestration batch, or compare only with the register's `updated_at` plus a freshness window. |
| N8 | LOW | §4.6, live state | **Mirror lag (information, consistent with the write order).** The working-tree `FEATURE-REGISTRY.json` (`updated_at` 16:10Z, sha256 `a857514d…`) differs from commit cd7426f and the mirror (`de96347e…`, reconciled 16:04Z) in `status_summary`, `reconciliation` and `updated_at` for 5 modules. There are no % changes, and the mirror is behind, never ahead. These `status_summary` edits have no history entry. That is acceptable, because the owner's traceability rule concerns percentages and the git history covers the file. | None required. Optionally, add a `history` entry with a `field` note for status-text changes too, so the drill-down shows them. |
| N9 | LOW | §3.10 sort | "Critical / current first" is read as critical-path first. The 23 critical modules are not distinguishable from the "current" ones, meaning the modules with live gate activity today (Vehicle Category, R3, Permit / Security, T1). | Optional registry field `current: true`, or a sort key written by Travel OS. Do not infer it in the UI. |
| N10 | LOW | §6.3, §8.5 | `orchestration.frontend_toolchain` still says `shadcn_ui: "component foundation (adapted, accessible)"` and `threejs: "optional immersive layer later"`. Both contradict OD-DUX-SHADCN = A and the owner's "no Three.js". §8.5 lists only the Three.js entry. | Add the shadcn entry to the §8.5 defects. Travel OS aligns both entries. |

---

## 4. Duplicate truth sources and inference introduced by v2 (check 3)

- **Owner decisions.** `orchestration.owner_decisions[]` is canonical. `owner_decisions_required[]` and the register counts are declared mirrors the UI never reads, and `transfer_open` is used only as a consistency check. This is sound as a reconciliation pattern: two hand-kept lists, with a fail-safe cross-check in the UI. Its coverage is incomplete (N1).
- **`active_now` vs `parallel_now`.** Declared canonical plus mirror. Acceptable.
- **`path_to_live`.** Single source. The upgrade method is a concern (N4).
- **`feature_registry.count` and `delta_vs_baseline`.** These are stored derived values. The UI uses them only for display or consistency checks (`MIRROR INCOMPLETE`, `DELTA MISMATCH`), never as a source. Acceptable.
- **Next gate.** "First stage whose code is not DONE" is a positional rule on a recorded enum, not inference. Acceptable.
- **Remaining inference risk.** I found none in the new rules, beyond the transitional fallback (N2).

## 5. Isolation

The plan touches no runtime, Production or lane work (§8.4). Phase 2 step 1 is a controller batch on `status/current`. N4 asks that it stay strictly additive for the fields lanes read. The H1 hotfix is reviewed separately in `DUX-H1-REVIEW-v1.md`.

## 6. Owner questions

None from this design. N1 is a correction to the design, not a question. OD-FEATURE-PCT-METHOD and OD-MARSA-74 are controller-raised owner decisions outside this review, but the dashboard must be able to show them (N1).
