# OWNER DECISIONS — COD DRIVER COLLECTION (OQ-4 / OQ-5 / OQ-9)

- Asked by the controller via AskUserQuestion in THIS controller chat at 2026-10-08T~19:10Z. Answered ~19:13Z.
- Context: Lane E booking-e-review-cod-proposal-20261008T190917Z, which listed OQ-4 / OQ-5 / OQ-9 as blocking WRITE.
- Authorizes NO Production change, deployment or Owner GO.

## Answers (verbatim)

1. **OQ-4.** Q: "When Ops records cash the driver collected, when should the booking count as PAID?" A: **"When Ops records it"**. Option text: "The booking becomes PAID (or PARTIALLY_PAID) as soon as Ops records the driver's collection. Driver-to-office handover is tracked outside the system. Simplest; it uses the existing ledger behaviour."
2. **OQ-5.** Q: "How are wrong collection records corrected? (The ledger cannot reverse an offline payment today.)" A (owner free text):

```
For Wave 1, Finance handles collection corrections through a controlled, audited process. Preserve the original entry and link the correction to it, with the reason, amount, actor, timestamp and Finance approval.
An audited note alone must not be treated as correcting the ledger balance or PAID status. If the current system cannot apply the correction, visibly mark the payment as disputed/pending reconciliation and prevent reliance on its PAID status until resolved.
Never delete or overwrite payment history. Prepare the smallest implementation needed and submit it for independent review.
```

3. **OQ-9.** Q: "Which staff roles may record a driver's cash collection?" A: **"Operations role only"**. Option text: "Only the dedicated Operations staff role may record collections. Admin, system admin and owner management cannot (they can still view). Narrowest grant."

## Lane E proposal review (recorded)

**booking-e-review-cod-proposal-20261008T190917Z** on 051c6c30 (file sha 762d3579): WORKFLOW = REVIEW_GO_CONDITIONAL; PERMISSION = REVIEW_GO_CONDITIONAL.
- Workflow conditions:
  - COD-A1: define "live driver" for COMPLETED / CLOSED jobs.
  - COD-A2: jobs closed via resolveIssue never qualify (mutant M11).
  - COD-A3: mutants M12 / M13; the authorizer runs before the ledger.
  - COD-A4: EUR-only basis.
  - COD-A5: drop the stale infant-hold line.
- Permission conditions:
  - COD-B1: the grant reaches every dispatch role. Now CLOSED against that design by OQ-9 = Operations only; redesign required.
  - COD-B2: static test on recordOffline callers and record_offline staying out of dispatch.
  - COD-B3: the contracts row as a separate commit.
- Fail-closed defaults agreed by Lane E: OQ-1 cod_cash only; OQ-2 EUR only; OQ-3 refuse over-collection and a second collection; OQ-6 COMPLETED / CLOSED only; OQ-7 system receipt key; OQ-8 time bounds.

## Controller dispatch

- **Lane F — trig_011vP5w2RDDtPnhbFVvW647o (19:15Z), proposal v2 (design only):**
  - operations-only grant;
  - linked correction record with Finance approval;
  - a DISPUTED / PENDING_RECONCILIATION marker blocking reliance on PAID, with an inventory of PAID consumers;
  - all Lane E conditions; comparison with a reverseOffline successor.
  - STOP for Lane E review before WRITE.
- **Lane E — trig_01UGXzsG5qNshh1gkvYjUdDv:** review v2 as a delta, with two verdicts.
