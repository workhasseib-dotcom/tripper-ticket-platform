# ENTRY-ZERO-1 — decision packet (bounded; owner decisions NOT made)

- **Prepared:** 2026-10-08T22:20Z by the Travel OS controller, per OWNER-DIRECTIVE-CODEX-RECONCILIATION-v1 §4.
- **Status:** PREPARED. Not ordered, not built. No owner choice is made or inferred here.
- **Closes when built and accepted:** T1-CAP-INF condition TC-3 (Lane E). This is the "non-T1 zeros" part of the zero-flow contract answer ONLY-IF.
- **Source (verified evidence):** Lane C t1-zero-flow-report-20261008T202000Z, EVENT_POSTED, full text on the dashboard. The report file is T1-ZERO-FLOW-REPORT.md, sha256 541b2e09…a16111.
  - Line numbers are as traced in that report. A builder must re-verify them at its build base before changing anything.
  - Lane E's TC-1 closure (booking-e-review-t1-cap-inf-tc1-20261008T220930Z) re-confirmed that TransferQuoteRequest:77 still fabricates 0 on non-T1 paths.

## 1. The problem in one line

After T1-CAP-INF (and the G4 successors), the public T1 / G4 paths refuse a missing infant count. Four other writers can still store a **fabricated 0**. M13 would then trust that 0 as a real "no infants" count, so the vehicle / seat plan and the driver sheet would treat a party as infant-free when nobody actually asked.

## 2. The zero we keep vs the zero we stop

| Kind of 0 | Source | Treatment |
|---|---|---|
| **Validated new-path zero** | A post-fix sealed T1 line. The T1 handler refuses a missing count (line 75), and TIV seals only ≥ 1, so an absent key = explicit 0. | **Trusted.** Not flagged. Verified by Lane E TC-1 and Codex TC-1 REVIEW_GO (runtime-evidence scope). |
| **Validated G4 zero** | G4-S2-CAPINF-3 69060ef5: the field is empty + required, trimmed, and carried as given. | Trusted once G4-C1 (e2e) closes. |
| **Fabricated zero (future writes)** | The four entry points in §3. | **ENTRY-ZERO-1 target:** missing must never become 0. |
| **Historical / defaulted zero (existing records)** | Records already written by those paths, or by pre-fix T1. | **Not ENTRY-ZERO-1.** See LEGACY-INFANT-COUNT-CORRECTION-PACKET-v1.md. |

An explicit, validated 0 remains a known zero everywhere. Not every zero is unknown.

## 3. Affected paths (entry points that fabricate 0 today)

| ID | Plugin / file:line (per f55c3ebf) | Today | Engineering change proposed by Lane C (smallest) | Who uses this path today (per report; owner to confirm) |
|---|---|---|---|---|
| **F-C2** | travelhub-transfer-booking `src/Quote/TransferQuoteRequest.php:77` (via `src/Order/OrderLineEvidence.php:71-72`) | `max(0, $int($in['infants'] ?? null, 0))`: a missing count becomes 0 for any non-T1 engine_args | A missing `infants` in non-T1 engine_args → refuse to build the request, or keep null. A T1 sealed request (has `booking_status`) keeps "absent = explicit 0". | Historical legacy-widget orders (widget unhooked since guard 04d46622, 2026-10-01); admin-created lines |
| **F-C4** | travelhub-transfer-booking `src/Rest/RestServer.php:70` | REST `/quotes` arg `infants` has `'default' => 0` | Drop the default; make `infants` required | REST `/quotes` callers. No front-end widget found. Unknown whether any external caller exists. |
| **F-B2** | travelhub-transfer-booking `src/Import/GenericChannelPayloadParser.php:61` | `'infants' => $raw['infants'] ?? 0` | A missing count is a parse error, never 0 | Channel imports (admin-only) |
| **F-B3** | travelhub-booking-engine `src/Adapters/QuoteLineBookingAdapter.php:72` | A quote line without `party` → counts 0 / 0 / 0; the inner `?? 0` | Refuse the conversion when `party` or the count is missing | Quote → booking conversions (Ops-driven) |

**Not proposed (listed for completeness):**
- B1 `LineComposer.php:102`: unreachable once F-C2 refuses. An optional defence-in-depth `?? null` → refuse, pinned by a mutant.
- B4 `TourF5OrderLineAdapter.php:97`: tours, outside transfer.
- O3 `DriverSheetProjection.php:31,36`: display only; shows B1's value.

**Already done elsewhere:**
- F-T1 is in T1-CAP-INF 57c340f8.
- F-G4 is in G4-S2-CAPINF-2/3; Lane E verified it.

## 4. Scope and boundaries

- **Code footprint:** about 4 lines of product change plus tests and mutants, in two plugins:
  - travelhub-transfer-booking;
  - travelhub-booking-engine.
  This is a **declared widening outside the T1-CAP-INF rows.** It is a separate unit, not folded into 57c340f8.
- **Payload / pins:** the changed files get new payload rows. W-RUNTIME pins are re-issued for them. Pins stay PENDING until then.
- **Contract:** no new field, no marker, no version change. party.v1 already requires infants int 0..99.
- **Future scope only:** the change governs NEW writes after deploy. It does not read, rewrite or re-classify any existing record.
- **Tests (standard):**
  - per entry point: an explicit 0 and N arrive unchanged at booking `party.counts` and at M13 DispatchFacts;
  - a missing count is refused and never stored as 0;
  - a mutant that re-adds each `?? 0` / default must be KILLED;
  - an e2e under the slot.
- **Interim (until built):** M13 must NOT treat an integer 0 as verified for bookings whose origin is not a sealed T1 line or G4. This is Lane E TC-3 and the M13-CAP-INF design. It is not a business choice; it follows from the owner rule "never silently 0".

## 5. Audit behaviour (what a refusal leaves behind)

For each refused write, the build must leave:
- a durable, non-silent record of the refusal;
- no booking with a fabricated count.

Where that record lives and who sees it depends on the business choices in §6. Proposed technical defaults, for review rather than as decisions:
- REST: a 4xx validation error naming the missing field.
- Channel import: the import row is rejected with a reason visible to the admin who ran it.
- Quote conversion: the conversion is refused with a reason shown to the Ops user.
- No count is ever invented. Nothing is deleted or overwritten.

## 6. Exact unresolved business choices (OWNER) — none of these is decided here

| # | Choice | Options (not exhaustive) |
|---|---|---|
| **EZ-1** | Is ENTRY-ZERO-1 required **before Public ON**, or may it follow, given the interim M13 rule? | (a) before Public ON; (b) after, with the interim rule. TC-3 stays open either way until built. |
| **EZ-2** | **Channel import (F-B2)** with no infant count | (a) reject the import row; (b) import as "count unknown", not dispatch-ready until Ops records a count; (c) other |
| **EZ-3** | **Quote conversion (F-B3)** with no party / count | (a) refuse the conversion until Ops enters the count; (b) convert as "count unknown", not dispatch-ready; (c) other |
| **EZ-4** | **REST `/quotes` (F-C4)** | (a) make infants required (breaks any caller that omits it); (b) keep the endpoint but mark the count unknown; (c) disable the endpoint if unused. Owner to confirm whether ANY external caller or partner uses it. |
| **EZ-5** | **Admin-created / legacy engine_args (F-C2)** | (a) refuse; (b) store as unknown and require Ops entry |
| **EZ-6** | **Tours (B4)** | include in this unit, or leave for a tours-specific decision |
| **EZ-7** | **Driver sheet (O3)** wording when the count is unknown | copy decision (EN / AR); depends on the copy sign-off |
| **EZ-8** | **Builder lane** | Lane C traced these paths and is the natural builder. One writer only; no duplicate writers. |

## 7. Next step after the owner answers

Controller orders ONE build lane:
- declared unit ENTRY-ZERO-1 → freeze → Lane E review → e2e under the slot → Codex via the owner.

**No Production write, deployment or Owner GO is authorized.** Prepared for Travel OS execution.
