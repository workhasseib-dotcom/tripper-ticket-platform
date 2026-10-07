# Travel OS DUX Phase 2: delta review v1 (owner visual-review fix)

- Reviewer: independent, read-only (did not author the change)
- Review window (UTC): 2026-10-07T17:56Z to 2026-10-07T18:01Z
- Verdict: **PASS**. No blocking findings. One medium and three low findings, none of them blocking.

## 1. Scope
The owner authorised only three changes:
1. On O4 (empty, reconciled owner-decision list), the phrase "NO OWNER ACTION REQUIRED" becomes "NO OWNER DECISION REQUIRED".
2. The owner line must not imply an overall all-clear (it should be neutral, not green) when there is an unsafe Production mutation, an open window, or a materially degraded control state.
3. Polish: for a feature with `state == null`, drop the "NOT RECORDED" chip from the collapsed feature summary and keep it in the expanded Details.

## 2. Hashes
| File | sha256 |
|---|---|
| Baseline `index-reviewed-f43368e0.html` | f43368e08c5b99f52b1ad51e1b3d4b11f3944dd8bbe7d6dffd77ffe7fb3d1171 |
| Candidate `index.html` | 752131a443ee77098a47015dd397ffc191a4bd3076baa40a178d246d0eb05cf1 (**matches expected**) |
| `test/harness.js` (at review) | 4c8a45b3af175cf9c292cac00890fd683775bf6d6795be2649f728aa270d45be |

## 3. Diff summary (3 hunks, nothing else)
- **L630 (decideOwner, O4):** the word changes from `NO OWNER ACTION REQUIRED` to `NO OWNER DECISION REQUIRED`. Tone `ok` and the `confirmed <age>` sub are unchanged.
- **L673-676 (decideAll, loaded branch):** after the decisions are computed, a new rule applies. If `owner.rule === 'O4'` and any of `prod.tone`, `sync.tone` or `fresh.tone` is not `'ok'`, the owner line gets `tone: 'grey'`, `neutral: true`, and the sub `no owner decision open · not an all-clear — see status above`. The rule, word, items and warnings are untouched.
- **L893 (mobile feature cards, `<summary>` line):** `stateChip(f.state)` is appended only when `f.state != null`. `featDetail()` still renders `STATE` through `stateChip`, which shows `NOT RECORDED` for null, so the value stays in Details and no state is inferred.

Other checks on the diff:
- No new URLs or external resources. The set of `http(s)://` strings is identical in both files.
- No new data writes, storage or network calls.
- The only new user-visible strings are "NO OWNER DECISION REQUIRED" and the neutral sub above. Both are truthful.
- The `neutral` flag is not read anywhere else and acts as a marker only.
- `"OWNER ACTION REQUIRED"` occurs 0 times in the candidate. The O0/O2 words "OWNER ACTIONS NOT RECORDED/CONFIRMED" and the screen-reader heading "Owner action" are unchanged. That is correct: they were not in scope.

## 4. Semantic analysis
The owner line is green only when O4 holds **and** Production is P6, sync is C2 and data freshness is D6. Those are the only rules that produce tone `ok` on those three cards. Every other state turns the line grey:

| Owner condition | Rules | Owner line | How verified |
|---|---|---|---|
| Unsafe mutation / unclassified report | P1 crit, P2 crit | grey | harness (unsafe, window-* P2 fixtures) |
| Open window needing classification | P1b run, P1c warn, P3 run | grey | harness |
| Conflict / report query failed | P4 warn, P1d warn | grey | code; conflict fixture |
| Lock not idle | P5 warn | grey | probe (lock HOLD) |
| Safety unconfirmed / state not recorded | P7 grey, P8 grey | grey | probes |
| Sync degraded / stale / not recorded | C1 warn, C3 grey, C4 grey | grey | harness (C1), probes (C3, C4) |
| Data unreachable / retrying / aging | D3 crit, D4 warn, D5 warn | grey | harness (D3), probe (D4), code (D5) |

- O1, O2 and O3 are untouched, because the override is gated on `rule === 'O4'`. The O1 card, O2 amber and O3 amber still pass (target-v2, v548, sec-excluded-wrong cases).
- The not-loaded branch (blank "—") is unchanged.
- Re-render gating is safe. `signature()` omits owner tone, but every tone flip on prod, sync or fresh also changes `prod.rule`, `sync.word` or `fresh.word`, all of which are in the signature.

**Can the owner line be green while something is not OK?** Yes, in three states outside Production, sync and freshness. I confirmed each with a probe fixture in a temporary copy (since deleted):
- **B2: Public booking `ON · NOT AUTHORIZED` (red card) with P6/C2/D6.** The owner line is green "NO OWNER DECISION REQUIRED · confirmed 10m ago".
- **Critical workstream stale.** D6 stays tone `ok` and only shows "N critical stale ▸" in its sub, so the owner line stays green.
- **Clock skew (future-dated writes).** D6 stays `ok`, so the owner line stays green.

None of these three is among the owner's enumerated conditions. The new wording only claims "no owner decision", so it is not a false statement. See findings M1 and L1.

## 5. Test results
- **Full harness (candidate):** 66/66 cases, 128/128 checks pass. I re-ran it at the end so `test/out` reflects the full suite.
- **Filtered `ONLY='OWNER FIX|POLISH|PRE-PUBLISH|target|unsafe|window|degraded|unreachable'`:** 23/23 cases, 40/40 checks pass. Observed rules:
  - unsafe: P1/O4
  - window-report: P1b/O4
  - window-open-idle: P3/O4
  - window-closed-grace: P1c/O4
  - sync-degraded: C1/O4
  - unreachable: D3 with P7/O4
  - target: P6/C2/D6/O4 (green)
  - v548: P6/C2/D6/O1 (2 items)
- **Do the new tests mean anything?** I copied `test/` and `fixtures/` to `../review-tmp`, used the baseline page as its `index.html`, and ran `ONLY='OWNER FIX|POLISH'`. Result: **0/6 cases, 1/8 checks**. Every new owner-fix and polish assertion failed on the old page. The one check that passed was the P1 alert itself, which is expected. The temp copy is deleted.

## 6. Screenshots observed
- **`test/out/fix-unsafe-375.png`:**
  - The red "CURRENT UNSAFE PRODUCTION MUTATION" alert and the Production card reading UNSAFE are both visible.
  - Below the next-gate strip, the owner line reads "NO OWNER DECISION REQUIRED" in muted grey with a hollow grey dot (not green).
  - Under it: "no owner decision open · not an all-clear — see status above".
  - Layout matches the approved design; nothing was redesigned.
- **`test/out/live-v548-375.png`:**
  - Production SAFE, Control sync HEALTHY and Data freshness LIVE are green. Public booking is OFF.
  - Next gate is REGION-S1.
  - The owner card is the amber-bordered "NEEDS YOUR DECISION (2)", listing PI-INTERIM-OPS and DUX-PREVIEW (non-blocking), each with Details.
  - O1 is unchanged by this delta.

## 7. Findings
**Blocking:** none.

**Medium (non-blocking):**
- **M1.** The owner line stays green while Public booking is B2 `ON · NOT AUTHORIZED` (a red card). This is arguably an unsafe live-Production condition, although it is outside the literal list of prod, sync and fresh. Suggested follow-up: add `r.book.tone === 'crit'` to the neutral condition.

**Low:**
- **L1.** A stale critical workstream or clock skew leaves the freshness card at tone `ok`, so the owner line stays green. A possible follow-up is to also neutralise when `stale.critical.length || skew.length`. This is a judgment call; the owner did not ask for it.
- **L2.** The desktop table (≥900 px) still shows a `NOT RECORDED` chip in its "State" column for null states. That is a column value, not the collapsed summary, so it complies with the requirement as worded. Noted for awareness.
- **L3.** Terminology mix: O0/O2 still say "OWNER ACTIONS …" and the hidden section heading says "Owner action". These were correctly left alone as out of scope. They could be aligned to "decision" if the owner wants.

## 8. Verdict
**PASS.**
- The delta is minimal and limited to requirements 1-3.
- The candidate hash matches the expected value.
- The owner's three named conditions (unsafe mutation, open window, degraded control state) and P8 all make the owner line neutral, with truthful copy.
- O1, O2 and O3 are unaffected, and no "OWNER ACTION REQUIRED" text remains.
- All tests pass, and the new tests are shown to detect the old behaviour.
- M1 is the recommended next small follow-up.

## Addendum M1 (2026-10-07T18:04Z to 18:07Z UTC)
- **Baseline:** `index-delta1-752131a4.html`, sha256 752131a443ee77098a47015dd397ffc191a4bd3076baa40a178d246d0eb05cf1 (the PASS candidate above).
- **Candidate:** `index.html`, sha256 90d566f18e3f8c4a3f43648aa4560cb715a72100ad0ff3cc013864b184523788 (**matches expected**).
- **Harness:** 70dc62fc3c00fca4facc2878da4001f1ca54a8388849d0165495ecddf65a5782.
- **Fixture:** `fixtures/book-on-unauthorized.json`, sha256 f12f1795…d46b. Its only difference from `target.json` is `status.production.live.public_booking` going from "OFF" to "ON".

**Diff:** one line changed (L675). The neutral condition gains `|| r.book.tone === 'crit'`. There are no other changes: no CSS or layout edits, no new strings, URLs or data writes. In `decideBooking`, `crit` is produced only by B2 (`ON · NOT AUTHORIZED`). B1 (ok), B3 (OFF, grey) and B4 (not recorded, grey) therefore do not change the owner line, which keeps the change narrow. The override is still gated on `rule === 'O4'`.

**Tests:**
- **Full harness on the candidate:** 67/67 cases, 129/129 checks pass.
- **`ONLY='OWNER FIX M1'`:** 0/1 on the old 752131a4 page (temp copy) and 1/1 on the candidate. The new test detects the change. The temp copy is deleted.

**Unaffected paths:**
- Green O4 on the target fixture is still P6/C2/D6/O4 with tone `t-ok`, and the case passes.
- O1 still passes: owner present, worst-case first viewport, v548, v2.
- O2 still passes: owner stale.
- O3 still passes: unreconciled section, workstream item, v2 fail-safe.
- O0 still passes.
- All earlier OWNER FIX and POLISH cases still pass.

**Screenshot `test/out/fix-b2-375.png`:**
- Public booking shows red "ON · NOT AUTHORIZED".
- Production SAFE, sync HEALTHY and data LIVE are green.
- The owner line reads "NO OWNER DECISION REQUIRED" in grey with a hollow dot, followed by "no owner decision open · not an all-clear — see status above".
- The layout is unchanged.

**Open findings:** L1, L2 and L3 remain open, deliberately not applied, and are non-blocking.

**Addendum verdict: PASS.**

## Post-publish smoke (live v1791396569-33df)
Checked 2026-10-07, 18:10Z to 18:13Z UTC. Reads only: no publish and no database writes.

**Verdict: PASS for the page; no rollback trigger.** The page renders every named field correctly. But the owner card is amber "OWNER ITEMS UNRECONCILED · D-AGREE · SEC-1-ORDER", not the expected green "NO OWNER DECISION REQUIRED". The cause is stale data in the owner-questions register, not the page.

**Data follow-up (controller, not done by this reviewer):** reconcile `open_owner_questions` in status/current. Remove D-AGREE and SEC-1-ORDER from `transfer_open`, set `count` to 1 (D-MAP only), and record both under `closed_latest`. Then re-check that the owner card turns green.

### 1. Live page
- I read the live page's `index.html` (version 1791396569-33df), 89,829 B.
- The content between `<body>` and `</body></html>` is 89,279 B. That is the published content plus one `\n` the platform skeleton adds after `<body>` and one before `</body>`.
- With those two newlines removed it is 89,277 B, sha256 90d566f18e3f8c4a3f43648aa4560cb715a72100ad0ff3cc013864b184523788. It **matches `$W/index.html` byte for byte**.
- Stored declaration: contract 0.2.66, `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}`, a single rule (read view, write owner), as expected.

### 2. Live data and render
**Data read into `$W/raw-smoke/`:**

| Read | Version / count |
|---|---|
| status/current | v553, `updated_at` 18:09:05Z |
| latest events (`at` desc) | 60 |
| `production_mutation == true` events | 22, all 3 to 5 October |
| features | 45 |
| phases / waiting / log / board summary | 16 / 8 / 14 / 1 |

**Snapshot:** `fixtures/live-smoke.json` (sha256 bef2e1b1…2ded), built with `build_snapshot_v2.py`. It holds 82 events and 45 features, the builder's PII scan reported no hits, and `__now` is 2026-10-07T18:10:59Z.

**Rendering:** I rendered the live content (sha 90d566f1…) against the snapshot in a temporary copy of the harness at 375 px and 1280 px. I also rendered the H1 page (the rollback content, sha 235dca04…) against the same snapshot to compare the roadmap. Both temp copies are deleted.

| §7 check | Named fields (live data) | Rendered | Result |
|---|---|---|---|
| Production | `safety_state` SAFE; `current_unsafe_mutation` null; `safety_as_of` = `classified_at` 17:15:18Z; lock NO_MUTATION_IN_PROGRESS; no window; no unclassified report | **SAFE** (P6, green), "T2 ON · confirmed 55m ago" | OK |
| Public booking | `live.public_booking` OFF; pb107 NOT AUTHORIZED; verified 2026-10-06T22:08:48Z | **OFF** (B3, neutral), "NOT AUTHORIZED · verified 20h 2m ago" | OK |
| Control sync | HEALTHY; `local_only_commits` []; head 7af8bc7; updated 17:57:45Z | **HEALTHY** (C2, green), "head 7af8bc7 · 13m ago" | OK |
| Data freshness | newest write 18:09:05Z | **LIVE** (D6, green), "last write 1m ago"; header shows 21:09:05 Cairo time | OK |
| Next gate | `path_to_live`: A1 DONE, PI DONE, REGION-S1 RUNNING, … | **REGION-S1** "RUNNING — FROZEN e1a11cec 18:06Z; Lane E review" | OK |
| Red alert | only on P1/P2; live data is P6 | none; no in-window line, no error line, no clock skew | OK |
| Feature rows | `feature_registry.count` = 45; 45 documents | 45 table rows at 1280 px (show all); 45 cards at 375 px | OK |
| Roadmap (weeks-weighted) | computed independently from phases: all 380/97 = 3.92 → **4**; MVP 380/45 = 8.44 → **8**; current P0 = **95** | DUX page 4 / 8 / P0 95; H1 page 4 / 8 / P0 95; legend "97 weeks · MVP 45 weeks" in both | OK |
| Privacy | — | DOM scan clean at both widths (session id, e-mail, GitHub profile, @handle, phone, operator name, handle list); builder scan clean | OK |
| Layout | — | no horizontal scroll at 375 or 1280; collapsed mobile cards show no NOT RECORDED chip; desktop State column shows it (L2, known) | OK |
| Owner card | see below | **amber O3 "OWNER ITEMS UNRECONCILED · D-AGREE · SEC-1-ORDER"**; Warnings (2) list the same two ids | expected O4 green; explained, see below |

**Why the owner card is amber:**
- `orchestration.owner_decisions` (as of 18:09:05Z) holds no open item. PI-INTERIM-OPS was closed at 18:02Z, DUX-PREVIEW at 18:09:05Z, and D-AGREE and SEC-1-ORDER at 17:25Z. D-MAP is in `owner_decisions_excluded`.
- However, the owner-questions register (`open_owner_questions`, `updated_at` 18:09:05Z) still lists **D-AGREE and SEC-1-ORDER under `transfer_open`**, with `count: 3` (D-MAP is the third).
- The page only accounts for a register id if it is excluded or parked. So these two ids are unreconciled and the card goes to the amber O3 fail-safe. This is the designed and reviewed behaviour; the "v2 fail-safe" harness case covers it.
- Under §7, green O4 must not appear while the register still reports open owner items. The page is therefore correct to withhold green.
- The two sources really do disagree. In v548 this was hidden because O1 (open items present) is decided before reconciliation is checked.

**Counterfactual check:** I took the same snapshot, removed only D-AGREE and SEC-1-ORDER from `transfer_open`, and set `count` to 1. The page then renders **O4 green "NO OWNER DECISION REQUIRED · confirmed 1m ago"** (screenshot `test/out/smoke-regfixed-375.png`). So the "green only when everything is OK and nothing is open" rule holds on live data once the register agrees.

**Screenshots** (`$W/test/out/`):
- `smoke-top-375.png` and `smoke-top-1280.png`:
  - Status cards are green SAFE / grey OFF / green HEALTHY / green LIVE, and there is no red anywhere.
  - Next gate REGION-S1 is followed by the amber dot and "OWNER ITEMS UNRECONCILED D-AGREE · SEC-1-ORDER".
  - ACTIVE NOW (6) and the PATH TO LIVE chain (A1 DONE → PI DONE → REGION-S1 RUNNING → … W-RUNTIME BLOCKED …) are shown.
  - The feature chips read ALL 45.
- `smoke-regfixed-375.png`: the counterfactual above, with the green O4 line.

**Notes:**
- `test/harness.js` changed during this window (70dc62fc… → 7833da75…). That was not this reviewer; I modified only temporary copies.
- The raw database reads in `$W/raw-smoke/` contain unscrubbed collaborator data. Keep them private and delete them when no longer needed.

### 3. Result
- **No rollback trigger.** The live bytes are exact; every status card, the next gate, the feature count, the roadmap and the privacy scan match; there is no red.
- **One open data item:** the register still lists D-AGREE and SEC-1-ORDER as open. The amber owner card is the correct, truthful response to it. Once the register is reconciled, the card should read green "NO OWNER DECISION REQUIRED".
