# DUX Phase 2: independent implementation review (v1)

**Subject (commit e3b8bcb).** I verified every hash:

| File | sha256 |
|---|---|
| `DUX-PHASE2-BUILD-v1.md` | `05302c3d…` |
| `dux/phase2/index.html` | `f43368e0…1171`, 88,776 B, page content only |
| `dux/phase2/data-writes.json` | `9c41e3a3…affd8` |
| `dux/phase2/TEST-SUMMARY.md` | none given |

The builder workspace copies of `index.html` and `data-writes.json` are byte-identical to the repo files.

**Specification.** `DUX-PHASE1-v2.md` + `DUX-PHASE1-v2.1.md`; my PASS review v2.1 (C1–C3 must be built); the six Phase 2 inputs; the owner rules.

**Reviewer.** Independent; I did not write the build. Read-only: no publish, no database write, no git.

**What I ran:**

- The builder's harness, on a private copy.
- Five mutation probes against the harness.
- One real read-only `where` query against the live store, plus read-only reads of `status/current` **version 537** (16:47Z).
- The contract type definitions (`db.d.ts`, contract 0.2.66).
- The Control Center records: `OWNER-QUESTIONS-REGISTER.md`, `OWNER-TRANSFER-PRICING-v1.md`, `OWNER-DECISIONS-PRICING-v1.md`, `PUBLIC-TRANSFER-COMMERCIAL-PACK-v1.md`, `LIVE-DELIVERY-CONTROL-SYNC-v1.md`, `FINAL-PHASE3-GOPACK-v1.md`, `SESSION-CAPSULE.md`, `OWNER-DECISIONS-FEATURE-METHOD-MARSA74-G5-v1.md`.

Date 2026-10-07.

---

## Verdict

**GO_WITH_CONDITIONS.** Counts: **blocking 2 · medium 8 · low 7.**

**The page (`index.html`) is GO for the owner preview as built.**

- It fails safe on every state I traced.
- It infers nothing.
- It never reads `production_lock.last_window.authorized`.
- It loads no third-party script; Google Fonts is its only network use.
- C1–C3 and inputs 1–6 are implemented and tested.

**The DATA-WRITE LIST is NOT ready for Travel OS to write as is.** Two owner-action classifications are not evidenced by the Control Center records (B1, B2). Written as listed, the target state would show green **NO OWNER ACTION REQUIRED** while owner items are still open, which is the exact failure the owner rule forbids (16:00Z §5, review N1).

The corrections are data-only (§4) and need **no new build**. After Travel OS applies the corrected list and rebuilds the snapshot, the owner preview may proceed. Replacement additionally needs M1–M3 (§3) and the owner's OK.

---

## 1. Harness re-run and assertion quality (check 1)

**Reproduced: 52 / 52 cases, 97 / 97 checks PASS.** I re-ran `test/harness.js` on a private copy: Playwright, Chromium 1194, fixed clock 16:40Z. The builder's outputs were not touched.

**The assertions are meaningful, not tautological.**

- They assert the decision rule (`data-rule`) *and* the printed word, sub-text, alert visibility, `role`, DOM geometry (fold, scroll width) and DOM text (privacy scan), all against independent fixtures.
- **Mutation probes**, each a single-line change to a copy of `index.html`:

| Probe | Change | Result |
|---|---|---|
| M1 | 120 s watermark set to 0 | **detected** (watermark-race fails) |
| M2 | C2 foreign-lane check always matches | **detected** |
| M3 | unknown owner state treated as closed | **detected** |
| M4 | report-query failure ignored | **detected** |
| M5 | workstream report time falls back to `updated_at` | **not detected**. The code is correct (`production_mutation_at` only), but no fixture has a flagged workstream with no `production_mutation_at` and a recent `updated_at` (L2). |

**Harness limits, as the builder states:**

- The db stub models the documented API shape, not the service. I closed this gap for the new query by running it against the real store (§2).
- Screen readers, 200 % zoom and Dynamic Type are not automated.

## 2. Code review of `index.html` (check 2)

**Fail-safe direction.** I traced `decideProduction()`, `decideOwner()`, `decideSync()`, `decideFresh()`, `decidePath()` and the feature checks.

- **PRODUCTION.** Red appears only on P1 (unsafe recorded) or P2 (an unclassified report outside an open, matching window).
  - Unclassified covers: a report time missing or future-dated; no valid `classified_at`; a report less than 120 s before the watermark; no event-level `classified_at`.
  - Window matching: by `window_id`, or before rule adoption by the window's workstream only (C2).
  - Grace after a window closes needs structured bounds only (C3). Without bounds there is no grace, so the result is red.
  - If the report query fails, the chip is amber P1d and never SAFE.
  - Green P6 needs all of: `safety_state` SAFE, an explicit-null `current_unsafe_mutation`, a fresh non-future `safety_as_of`, a valid `classified_at`, an idle lock, no window, the query OK and no failed read.
  - T2 ON, the proxy and UNCHANGED are printed neutral.
- **Owner.** A non-array list is treated as absent (O0, grey). An unknown item state counts as open (C1). The register union includes unknown sections. All 30 workstream texts must be referenced exactly in `ws_refs`. Stale or older-than-register data gives amber. Green only on O4.
- **Sync, freshness, path, active, features.** All match v2 / v2.1. Codes come only from the enum. No next gate is guessed. No computed percentages.

**No inference.** None found. The page shows stored values, positional rules on recorded enums, and display-only consistency tags.

**Privacy.**

- Every text node goes through `mask()` (`el()` / `textEl()`); no `innerHTML` is built from data.
- `last_window` is read only for `id` / `from` / `to` / `closed_at` / `workstream` and rendered as `id` / `closed_at` / outage / record. **`.authorized` and `.holder` are never read.**
- The DOM scan on today's data is clean.
- Limitation, see M2: regex masking cannot catch a personal **name**. 13 stored events carry the operator's name in free text. None is in today's latest 60, but the next window's events will be.

**Network.** No `<script src>`, `fetch`, XHR or WebSocket. Only the Google Fonts stylesheet and its preconnects. localStorage is used for the filter only, inside try/catch.

**The `where()` query.**

- **Valid under contract 0.2.66** (`db.d.ts`, `Query.where`): up to 10 filters, `==` supported, `limit` 1–1000, scan-evaluated with no index needed.
- **Verified against the real store (read-only):** `status/current/events where production_mutation == true` returns **22** documents. All have a valid `at`; the newest is 2026-10-05T21:39:32Z (W-PHASE4-1 result). None is future-dated, so a `classified_at` written now classifies all 22.
- **Failure handling:**
  - Non-lifecycle errors (`invalid_argument`, `resource_exhausted`, `unavailable`) set `pmOk = false`, giving amber REPORTS UNVERIFIED and a Warnings entry, never SAFE.
  - Lifecycle errors (`revoked`, `not_granted`, `capability_*`) are re-thrown, giving D2 and stopped polling.
  - Gap: a result truncated at the 500 limit is not detected (L1).

## 3. Findings

| ID | Severity | Area | Finding | Correction |
|---|---|---|---|---|
| **B1** | **BLOCKING** | data-write list §5.1 | **The SEC-1 exclusion is not evidenced.** Three records say SEC-1 is open: `OWNER-QUESTIONS-REGISTER.md` (SEC-1-ORDER 11:57Z **OPEN** and 13:27Z "SEC-1 authorization **OPEN — not granted**"); `status/current.orchestration.work_items.SEC_1` ("BLOCKED — owner authorization not granted"); and `lane_sync.sec1_readonly` ("OWNER AUTHORIZATION = NOT GRANTED"). Q-T1 approved the review *in principle*, but the order was never approved or sent. That is an open owner action, and I found no owner deferral. With SEC-1 excluded, the target state is O4 green while it is pending. (I accepted SEC-1 as an example exclusion in v2 / v2.1; the register record shows that was wrong.) | Move SEC-1 into `owner_decisions` as **OPEN**: `scope SECURITY`, `blocking false`, `blocks ["PUBLIC ON"]`, question "Approve and send the SEC-1 read-only review order (draft f4cd814)?", `doc OWNER-QUESTIONS-REGISTER.md SEC-1-ORDER`. Remove it from `owner_decisions_excluded`; keep it in `open_ids`. Expected render: **NEEDS YOUR DECISION (n)**, with n ≥ 1. |
| **B2** | **BLOCKING** | data-write list §5.1, register | **The repo register still has open rows that are neither closed nor classified.** In `OWNER-QUESTIONS-REGISTER.md`: **D-AGREE** ("10 agreeing 63↔74 keys", OPEN before W-RATES; `LIVE-DELIVERY-CONTROL-SYNC-v1.md` L45 says "still open … not addressed by the owner"); **DEP-CLASS-1** (OPEN, W-RUNTIME blocker); **DEP-CLASS-LANE** (OPEN); **CHILD-SEATS** (OPEN before Public Booking ON); **D-MARSA** (owner prices pending). None of them is in the data register (`open_owner_questions`), so the dashboard can never see them, and a green line would not be "reconciled with the open-question register" (owner 16:00Z §5). Some look resolved elsewhere: DEP-CLASS-1 (`lane_sync.dep_class_1_analysis` "Option C … owner APPROVED"); CHILD-SEATS (Q-T9 13:27Z, seat add-ons EUR 2 Infant / Child / Booster); D-MARSA (owner priced Marsa; `MARSA_EXTRACTION` SUPERSEDED); DEP-CLASS-LANE (analysis COMPLETED). **I found no closure for D-AGREE.** | In the same batch as `owner_decisions_as_of`: (a) add a closure row with its source for each resolved row in the repo register; (b) carry **D-AGREE** as an OPEN owner item (`scope TRANSFER_LAUNCH`, `blocks ["W-RATES"]`) unless a closing record exists (cite it), and add it to `transfer_open` / `open_ids`; (c) only then stamp `owner_decisions_as_of`. |
| M1 | MEDIUM | data-write list §5.2 / §5.3 | **Placeholder strings would be written as data.** `"UNKNOWN:review dispatch time"`, `"UNKNOWN:prep start time"`, `"UNKNOWN:dispatch time"` in `active_now[].since`, and `"UNKNOWN:…"` / `"UNKNOWN"` in `production.history` W-HOLD-1 `result` / `record`. This breaks the `no_inference_rule` (unknown → `null`). | Write `null` where truly unknown, and fill from the records where they exist (W-HOLD-1, see §4). |
| M2 | MEDIUM | privacy (page + data) | **Regex masking cannot hide a personal name.** 13 events carry the operator's personal name in free text (e.g. `w-phase3-6-result-stop-…`, `ctl-w-phase4-1-grant-…`). They are outside today's latest 60, so the DOM scan is clean, but the next Production window's grant and result events will put the name into History. The live H1 page has the same exposure. The data-write list only rewrites `last_window.authorized`. | **Before replacement:** add to `writer_rules` that events, workstreams and `production_lock` record operators only as a role ("named operator confirmed"). Rewrite `last_window.authorized` name-free. The post-publish check (build §7) already includes a live-DOM privacy scan; make the operator-name pattern part of it. The pattern list stays outside the repo. |
| M3 | MEDIUM | rollback plan §7 | **The rollback hash is the reviewed H1 file, not the published content.** The plan cites `235dca04…348c` (46,556 B). The live published content is `30585165…2fa0` (46,557 B, one extra trailing newline; v2.1 review L4). | Immediately before replacement, read the live page, record its content sha256 and bytes, and roll back to exactly that. |
| M4 | MEDIUM | data-write list §5.3 | **`production.history` lists only W-PHASE4-1 and W-HOLD-1.** The 22 flagged events also document Phase 1 + 2 (10-03), the Phase 3 attempt of 10-04 (`phase3-window-result-20261004T195959Z`, STOPPED_NOTHING_CHANGED), W-PHASE3-4 W0 (10-05 13:51), W-PHASE3-6 STOP (19:34) and W-PHASE3-7 PASS (20:34). "Known / completed mutations shown compactly" with nothing deleted needs them. | Add the entries in §4.3. Records only, no names. |
| M5 | MEDIUM | data-write list §5.1 | **OD-7 "CLOSED — superseded" is the builder's synthesis.** `OWNER-TRANSFER-PRICING-v1.md` L22 says "OD-7 (capacity) still open", and no record closes it. The OD-7 scope in `PUBLIC-TRANSFER-COMMERCIAL-PACK-v1` §1 row 5 is pax per vehicle, luggage unit, child age bands, seat types, multi-vehicle split and Ops confirmation. All of it is covered by later owner decisions (OD-COMPOSITION / OD-CHILD-CAP / OD-SEAT-* / OD-LARGE-VEHICLE-INFANTS; OD-LUGGAGE-ABSENT; register age bands; Q-T9; T7; contract v3 §16), so the classification is defensible, but it must be a controller record, not only a dashboard value. | Travel OS adds a register closure row "OD-7 — CLOSED, superseded by …" citing those decisions, and points `ref` at it. OQ-GEO-16 is explicitly named in `OWNER-TRANSFER-PRICING-v1.md` L6; add a register row for it too (low). |
| M6 | MEDIUM | data-write list §5.2 | **`active_now` is already stale at v537 (16:47Z).** G3 S2 is **REVIEW_GO_CONDITIONAL 16:43Z** (not "RUNNING · REVIEW"). Lane F is finishing and freezing S3. DUX is in implementation review, not "PHASE 2 BUILD". | Regenerate `active_now` from `orchestration.work_items` at `WRITE_TIME`; do not copy `data-writes.json`. The same applies to path notes. The path **codes** are still correct at v537: A1 DONE (REVIEW_GO 15:41:12Z), PI RUNNING (16:12Z), W-RUNTIME BLOCKED, the rest WAITING. |
| M7 | MEDIUM | preview §6 | **The preview snapshot contains the owner's GitHub handle.** The allow-listed snapshot (`f27ea67d…`) has 4 occurrences of the owner's handle in repo paths ("…/travel-os"). The builder's scan does not cover handles, and the build keeps repo paths deliberately. It is a private preview for the owner. | Either mask the owner / org segment of repo paths in the **preview** snapshot, or record that the owner accepts it. The live page can keep repo paths (the owner's own private dashboard). |
| M8 | MEDIUM | data-write list §5.4 | **Workstream tiers are a proposal without evidence.** `geo` as **critical** would raise a permanent CRITICAL STALE: its record has been idle since 10-05, and Lane F's critical work is G3. `review` is "supporting", but Lane E is the critical-path reviewer and its record still reads "Lane E disconnected". | Travel OS confirms the tiers explicitly. Suggested: `geo` → supporting. Refresh or correct the `review` record (and type `production_mutation` as boolean) in the same batch. |
| L1 | LOW | `readLive()` | The production-report query uses `limit(500)`, unordered, so the window is by document id. A full page (500) is not treated as possibly truncated. Today there are 22. | If `pm.docs.length >= 500`, set `pmOk = false` (amber). |
| L2 | LOW | harness | No fixture for a flagged workstream without `production_mutation_at` and with a recent `updated_at` (probe M5 survived). | Add fixture `ws-report-no-time`, expecting P2. |
| L3 | LOW | layout 375 px | Status-card sub-lines are ellipsized ("confirmed 1…", "NOT AUTHORIZED · v…", "head 7144b17 · 16m…"). The confirmation age is lost on phones; there is no hover on mobile. | Allow 2 lines for `.sub`, or drop the lower-priority fragment first. |
| L4 | LOW | `featBar` / row buttons | `aria-label` strings are set unmasked. No personal data is in features today. | Pass them through `mask()`. |
| L5 | LOW | header | Times are Cairo local without a zone label. | Add "Cairo" in the label or tooltip (H1 events said "Cairo time"). |
| L6 | LOW | data | `board/summary` is read but no longer rendered. Its staleness indicator from H1 is gone (nothing else depended on it). | Optional: show its age in the Roadmap summary. |
| L7 | LOW | data-write list | `open_owner_questions.deferred` (G5-ADOPTION) is handled as an unknown register section, accounted for by the PARKED item. That is correct, but it is implicit. | Optional: add `deferred` to the documented register sections. |

## 4. Data-write list: verification and exact corrections (check 3)

### 4.1 Owner decisions: classification check against the records

| id | List | Records | Verdict |
|---|---|---|---|
| OD-FEATURE-PCT-METHOD | CLOSED | Register: CLOSED 16:23Z | ✓ |
| OD-MARSA-74 | CLOSED | Register: CLOSED 16:23Z | ✓ |
| G5-ADOPTION | PARKED | Register: **DEFERRED by owner** 16:23Z; `open_owner_questions.deferred` | ✓ owner deferral (PARKED is acceptable) |
| OD-4 | CLOSED | Register: "Payment = COD_ONLY" (Closed table) and "COD_ONLY is decided" (agent-answerable) | ✓ |
| OD-7 | CLOSED | `OWNER-TRANSFER-PRICING-v1` L22 "OD-7 (capacity) still open"; no explicit closure | **needs a register closure row** (M5) |
| OQ-GEO-16 | CLOSED | `OWNER-TRANSFER-PRICING-v1` L6 (the 264-row pack, OQ-GEO-16, is not the pricing source); D-PRICE-CHECK closed | ✓ (add a register row, low) |
| OD-GEO-5 | CLOSED | `OWNER-DECISIONS-PRICING-v1` L39 "moot"; register L105 | ✓ |
| PHASE3-FINAL-GO | CLOSED | `critical_path[0]` "DONE Phase 3 PRODUCTION_ACCEPTED"; flagged event `w-phase3-7-result-pass-…` | ✓ |
| N1–N7 | PARKED | Register "PARKED … NON-TRANSFER-CRITICAL: 7", rows N1–N7. The workstream texts match each row's content (N1 = core security items; N2 = OD-5 R5P-1; N3–N7 = os0–os4). | ✓ |
| D-MAP | excluded | `status/current` register: "no action required unless owner wants them bookable" (default fails closed). The repo register says OPEN before W-RATES. | ✓ acceptable *if* the repo register row is re-worded to that default (B2 batch) |
| SEC-1 | excluded | Register: **OPEN — not granted**; work item BLOCKED pending owner authorization | **✗ → OPEN item (B1)** |
| D-AGREE, DEP-CLASS-1, DEP-CLASS-LANE, CHILD-SEATS, D-MARSA | (absent) | Repo register OPEN rows | **✗ → close with source, or carry as OPEN (B2)** |

`ws_refs`: all **30** exact texts match live v537 one-to-one. There are no unmatched or extra entries.

### 4.2 Exact corrections to `data-writes.json`

1. **`orchestration.owner_decisions` — add:**
   - `{"id":"SEC-1","title":"SEC-1 read-only review order","question":"Approve and send the SEC-1 read-only review order (draft f4cd814)?","scope":"SECURITY","blocking":false,"blocks":["PUBLIC ON"],"state":"OPEN","doc":"docs/control-center/OWNER-QUESTIONS-REGISTER.md (SEC-1-ORDER)","raised_at":"2026-10-07T11:57:00Z"}`
   - **D-AGREE**: `{"id":"D-AGREE","title":"Import the 10 agreeing 63↔74 keys","scope":"TRANSFER_LAUNCH","blocking":false,"blocks":["W-RATES"],"state":"OPEN","doc":"docs/control-center/OWNER-QUESTIONS-REGISTER.md (D-MAP / D-AGREE 13:27Z); LIVE-DELIVERY-CONTROL-SYNC-v1.md L45","raised_at":"2026-10-07T11:57:00Z"}`. Use this unless Travel OS cites a closing record, in which case it is CLOSED with that ref.
2. **`orchestration.owner_decisions_excluded`**: remove SEC-1. Keep D-MAP.
3. **`open_owner_questions`**: `transfer_open` adds D-AGREE (`transfer_open` must keep SEC-1). `open_ids` = `["D-MAP","SEC-1","D-AGREE"]`, plus any other id Travel OS keeps open.
4. **Repo register (`OWNER-QUESTIONS-REGISTER.md`)**, same round:
   - Closure rows with sources for DEP-CLASS-1, DEP-CLASS-LANE, CHILD-SEATS, D-MARSA and OD-7 (and optionally OQ-GEO-16).
   - D-MAP re-worded as "no action required; default REQUEST_ONLY; owner may opt in".
5. **`owner_decisions_as_of`** is stamped only after items 1–4, in the same batch.
6. **Expected render after the corrected batch:** **NEEDS YOUR DECISION (2)**, SEC-1 and D-AGREE, both non-blocking. Not green.

### 4.3 Other values

| Field | Verdict | Correction |
|---|---|---|
| `production.classified_at = WRITE_TIME` | ✓ All 22 flagged events (newest 2026-10-05T21:39:32Z) and both workstream pins (transfer 21:41:46Z, core 19:20:06Z) sit more than 120 s before any current `WRITE_TIME`. Verified by the real query. | Keep. Writer rule (input 1) as stated. |
| `production.safety_state = "SAFE"`, `safety_as_of = WRITE_TIME` | ✓ lock `NO_MUTATION_IN_PROGRESS`, `authorized_window` null, `current_unsafe_mutation` null, 0 unclassified | Keep. Refresh ≤ 360 min. |
| `production.history` | incomplete, with placeholders (M1, M4) | Replace with: **W-PHASE4-1** (as listed); **W-HOLD-1** `{at "2026-10-04T19:20:06Z", kind "WINDOW", result "COMPLETE — W-HOLD-1 (C1 Hajj ZIP quarantined + deny rule; OD-1 re-key + restore proof)", record "core-hold-resolve-done-20261004T191253Z"}`, source FINAL-PHASE3-GOPACK-v1 L57 and SESSION-CAPSULE L29; **PHASE1+2** `{at "2026-10-03T08:27:00Z", kind "PHASE", result "PHASE_2_PASS (3/3 HEALTHY)", record "transfer-20261003T082700Z"}`; **Phase 3 attempt 10-04** `{at "2026-10-04T19:59:59Z", result "STOPPED_NOTHING_CHANGED", record "phase3-window-result-20261004T195959Z"}`; **W-PHASE3-4** `{record "w-phase3-4-w0-pass-20261005T135124Z"}`, with the result from `w-phase3-4-result-20261005T140700Z` / `W-PHASE3-4` records; **W-PHASE3-6** `{at "2026-10-05T19:34:00Z", result "STOPPED_AFTER_W0", record "w-phase3-6-result-stop-20261005T193400Z"}`; **W-PHASE3-7** `{at "2026-10-05T20:34:14Z", result "PASS — PHASE 3 PRODUCTION_ACCEPTED", record "w-phase3-7-result-pass-20261005T203414Z"}`. Any field not in a record is `null`. |
| `production_lock.last_window.{from,to}` = 20:50 / 22:20Z | ✓ evidenced by the window grant text (W-PHASE4-1) | Keep. Rewrite `last_window.authorized` name-free in the same batch (M2). |
| `production_lock.window_id_rule_adopted = false` | ✓ | Keep. |
| `orchestration.path_to_live[].code` | ✓ at v537: each code is the leading status word of the recorded `state`; A1 `updated_at` 15:41:12Z matches the event `vehicle-e-review-a1-20261007T154112Z` | Re-check at `WRITE_TIME` (M6). |
| `orchestration.active_now` | stale (M6), placeholders (M1) | Regenerate at `WRITE_TIME`; unknown `since` = `null`. |
| `workstreams.*.tier` | unconfirmed proposal (M8) | Controller confirmation. Suggested `geo` → supporting. |
| features | ✓ no write needed (the mirror is consistent; I checked the registry earlier) | — |

## 5. Accessibility and mobile (check 4)

**Verified in code and screenshots (my re-run):**

- **Touch and focus.** 44 px targets (buttons, pills, chips, summaries, owner toggles). Global `:focus-visible` ring.
- **ARIA.**
  - `aria-expanded` / `aria-controls` on owner toggles, path pills, feature rows and show-all; `aria-pressed` on filter chips.
  - `aria-sort` buttons in the desktop table.
  - `role="progressbar"` with `aria-valuetext` for NOT BASELINED.
  - One `role="alert"` (PRODUCTION, shown only on P1/P2), plus one throttled announcer (≤ 1 per 10 s, state words only).
  - Native `<details>` everywhere else.
- **Motion.** `prefers-reduced-motion` respected; the only animation is guarded by `no-preference`.
- **Theme.** Dark tokens with the guarded block and `[data-theme]`; explicit body background.
- **Width.** 320 px with no horizontal scroll in light and dark (harness).
- **First viewport.** At 375 × 560 with 2 owner items, the status block, next gate, owner card and ≥ 3 Active rows are above the fold (screenshot `fold-375x560-owner`).
- **Arabic.** The RTL roadmap is in `dir="rtl" lang="ar"` with an LTR English summary and `<bdi>` counts. Bidi is set by script: Latin-first Arabic renders RTL (row "Freeze/review/…" verified). The feature title carries the Arabic subtitle `dir="rtl"`.

**Not verified (must be done in the owner preview or manually):** VoiceOver / TalkBack, 200 % text zoom, iOS Dynamic Type. Minor issue: L3, ellipsized sub-lines.

## 6. Preview and rollback plans (check 5)

- **Preview.**
  - The allow-list snapshot builder copies named fields only: last_window is reduced to name-free keys and register free text to keys.
  - Its PII scan is clean, except for handles (M7).
  - The preview is a separate private artifact with **no capabilities**, replaying the snapshot through the same API shape, published only after this review returns GO.
  - Sound. **The snapshot must be rebuilt after the corrected data batch (§4).**
- **Replacement.**
  - Same URL. Capabilities omitted (carried forward), contract unchanged, before/after hashes recorded.
  - The post-publish check is field by field (including feature count = 45 = registry count) with explicit rollback triggers.
  - Sound, plus M3 (record the actual live content hash before replacement).
- **Rollback to H1.** Data writes are additive and ignored by H1, so they need no rollback. C4 (re-stamp `production.updated_at` only on classification) resumes. Sound.

## 7. Owner rules (summary)

| Rule | Result |
|---|---|
| OD-DUX-SHADCN A: no React / Tailwind / third-party scripts | ✓ |
| Six first-viewport questions in the owner's order | ✓ (fold test, 2-item worst case) |
| SYSTEM FEATURE COMPLETION + `نسبة اكتمال مكونات النظام`, separate from ROADMAP COMPLETION ESTIMATE | ✓ |
| OD-FEATURE-PCT-METHOD: baseline + current %, state separate, history | ✓ |
| Red alarm only for a current unexpected / unsafe / unauthorized mutation | ✓ (T2 ON neutral; P1 / P2 only) |
| Clock skew shown | ✓ (header tag, both readings, rows tagged, no "0s ago") |
| Nothing deleted, progressive disclosure | ✓ (L6 minor) |
| No owner action shown green while one is open | **depends on the data list → B1, B2** |
