# Scoped Review of `0d42cbf` (Phase 0 closeout)

- Reviewer: independent read-only reviewer, different from the writer
- Verdict: **BLOCK** — Check 1 (cancelled lines never leave partner/affiliate payables)
  BLOCK; Check 2 (refund ≠ payout) PASS; Check 3 (ERD structure) PASS; Check 4 (finance
  transitions) PASS except the missing payout cap.

| Finding | Resolution (commit on `fix/g1-payable-reversal`) |
|---|---|
| Reversed payables stayed OPEN / overdue / payable; reversal of a reversal not forbidden | Payable/outstanding/REVERSED definitions + triggers (ERD §12, FINANCE §3) |
| No payout cap | Payout ≤ target outstanding, unreversed payable, MVP 1 supplier payables only (STATE-MACHINES §8) |
| Lines cancelled before confirmation could receive payables; eligibility not net of reversals | Booking-confirmed posts only CONFIRMED lines; eligibility job net of reversals |
| "Commission Payable" KPI not ledger-based | Σ outstanding partner/affiliate payables; BUSINESS/ATTRIBUTION "net of reversals" |

NOTEs applied: wording of payables as revenue-model rows + MVP 1 no-settlement statement;
refund/payout enforcement triggers; RBAC footnote ⁷; MVP 1 payouts supplier-only;
finance_request guard split into bullets.
