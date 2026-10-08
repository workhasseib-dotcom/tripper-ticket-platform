# LEGACY INFANT-COUNT CORRECTION (L1–L5) — decision packet (bounded; owner decisions NOT made)

- **Prepared:** 2026-10-08T22:20Z by the Travel OS controller, per OWNER-DIRECTIVE-CODEX-RECONCILIATION-v1 §4.
- **Status:** PREPARED. Not ordered, not built. No Production query has been run. No owner choice is made or inferred here.
- **Source (verified evidence):** Lane C t1-zero-flow-report-20261008T202000Z §6 (EVENT_POSTED; report sha 541b2e09…).
- **Related, NOT received:** Lane F has `docs/LEGACY-INFANT-COUNT-RECONCILIATION-PROPOSAL.md` on its branch, cited at M13 `InfantCount.php:69`. Its status is LOCAL_ARTIFACT_EXISTS per Lane C's citation, not CONTROLLER_RECEIVED. It must be aligned with L1–L5 when built.
- **Closes when built and accepted:** the legacy part of the infant rule ("Legacy correction applies only to indistinguishable legacy records, never to every zero-count booking"). M13-CAP-INF's freeze waits on this scope decision.

## 1. Principle (owner rule)

- Only **indistinguishable** historical zeros are corrected.
- A count ≥ 1 was always entered explicitly and is never touched.
- A validated new-path zero is a known zero and is never flagged:
  - a post-fix sealed T1 line;
  - a G4 line once G4-C1 closes;
  - any record whose raw evidence carries an explicit `infants` key.
- Nothing is deleted or overwritten. The booking's own count stays as recorded. A correction is a separate, audited Ops-recorded count beside it.

## 2. The five legacy classes (identified only by EXISTING fields; no new marker)

| Class | What it is | How it is identified | Why its 0 is unverified |
|---|---|---|---|
| **L1** | Pre-fix T1 lines | Line evidence carries a T1 `booking_status` block (contract `travelhub.transfer-booking-status.v1`) and no `infants` key, created before the T1-CAP-INF deploy | Before the fix, the form pre-filled 0 and a missing value read as 0. Per project records T2 / Public Booking is OFF in Production, so **L1 may be empty**; to be confirmed by the read-only count. |
| **L2** | Legacy widget orders before guard 04d46622 (2026-10-01) | `origin.kind` = `woo_order`, `price_evidence_ref.contract` = `thte.transfer.cart-snapshot.v1`, no T1 `booking_status` | The widget never collected infants; the 0 was fabricated at TransferQuoteRequest:77. |
| **L3** | Channel imports without infants | `price_evidence_ref.contract` = `travelhub.channel-booking.v1` and the raw payload has no `infants` | Parser default `?? 0`. |
| **L4** | Quote conversions without a party | `origin.kind` = `quote_conversion` and the quote line had no `party` | Adapter wrote 0 / 0 / 0. |
| **L5** | REST `/quotes` bookings omitting infants | REST origin and the raw request has no `infants` | Arg default 0. |

**Known identification gap (no decision taken):** no existing field says whether a T1 line was created before or after the fix. Only `submitted_at` compared with the deploy time can. That is a timestamp rule; Lane C did not adopt it. See LC-6.

## 3. Future-job scope (proposed technical boundary, from the report)

- **In scope:** FUTURE jobs only (service date after the correction goes live) whose booking falls in L1–L5, with `infants` = 0 and no explicit-key evidence.
- **Excluded:**
  - past or completed jobs;
  - counts ≥ 1;
  - post-fix bookings from fixed writers;
  - any line with an explicit `infants` key;
  - tours (B4), unless separately ordered.

## 4. Audit behaviour (proposed design, M13 / Ops — Lane F)

- An in-scope future job gets the READY reason `INFANT_COUNT_UNVERIFIED`. It is not promoted to operational READY until Ops records a count.
- The Ops-recorded count uses M13's existing `InfantCount::recorded` (`SOURCE_OPS`) beside the booking count.
- Each entry is append-only, with who / when / reason. The booking's own count is never overwritten. A later correction is a new linked entry, never an edit.
- No other zero-count booking is flagged. No blanket manual check on every zero.
- **Effort:** a classifier over existing fields, one READY reason, reuse of the Ops-record UI, and tests over L1–L5 plus non-flagged controls.

## 5. Production evidence (owner item, NOT run)

- A **read-only** query over booking records: lines with `infants` = 0, grouped by `origin_kind` / evidence contract, with whether the raw request has an `infants` key, restricted to future service dates.
- This is a Production read. The owner decides whether and when it runs, and under which window. No lane may run it without an explicit owner GO.
- The result sizes the work, for example whether L1 is empty.

## 6. Exact unresolved business choices (OWNER) — none of these is decided here

| # | Choice | Options (not exhaustive) |
|---|---|---|
| **LC-1** | Which classes are in scope | all of L1–L5, or a subset (e.g. drop L1 if the count shows it is empty) |
| **LC-2** | Run the Production read-only count first? | (a) yes, before build, under an owner-approved read window; (b) build first, count later; (c) no count |
| **LC-3** | Future-job horizon | every future service date, or only those within N days |
| **LC-4** | Who may record the corrected count | which Ops role(s). Production role assignment is a PROPOSAL only (d8560af3); no role is assigned. |
| **LC-5** | How Ops obtains the true count | contact the customer (channel and wording via the owner-managed communications session), ask the booking partner, or other |
| **LC-6** | L1 boundary (pre-fix vs post-fix T1 lines) | (a) accept a `submitted_at` vs deploy-time rule; (b) treat every T1 line without the key from before acceptance as unverified; (c) moot if the count shows L1 is empty |
| **LC-7** | No count obtained before service | (a) the job stays not READY (Ops escalation); (b) other operational fallback. The owner rule forbids silently assuming 0. |
| **LC-8** | Customer-facing wording, if customers are contacted | copy decision (EN / AR); no copy sign-off implied |

## 7. Next step after the owner answers

Controller orders ONE build lane (Lane F, M13):
- align the existing reconciliation proposal with L1–L5 and the answers;
- M13-CAP-INF freeze;
- Lane E review;
- e2e on 11.4.13 under the slot;
- Codex via the owner.

**No Production read, write, deployment or Owner GO is authorized.** Prepared for Travel OS execution.
