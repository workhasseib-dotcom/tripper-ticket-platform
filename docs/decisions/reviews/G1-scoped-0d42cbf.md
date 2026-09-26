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

Re-review of `e2e7f1c`: **BLOCK** — (A) the separate "Booking attributed" posting row
could still create payables on unconfirmed lines; (B) a settled supplier payable reversed on
line cancellation produced undefined negative outstanding and allowed double payment.
Fixed: attribution row posts nothing; supplier line balance, "supplier refund due" risk,
`supplier_recovery` adjustment, payout cap = min(outstanding, line balance), lock order,
DB-level triggers mirrored in ERD, full-amount reversals, zero charges not posted.

Re-review of `f34a524`: **BLOCK** — new entry-type triggers rejected legitimate reversal
rows (settlement/refund corrections impossible) and "Σ settlements" was undefined after a
settlement reversal. Fixed: triggers apply to original rows only; reversals copy
`settles_entry_id`/`payment_record_id`; all sums use effective rows; settlement/refund
reversal only via four-eyes `reversal` request; supplier-payable status from line balance;
`supplier_recovery` sign, currency and cap; hotel refund cash never a `payment_record`;
MVP-SCOPE risk list. (Binding inserted rows to request payload noted for code review.)

NOTEs applied: wording of payables as revenue-model rows + MVP 1 no-settlement statement;
refund/payout enforcement triggers; RBAC footnote ⁷; MVP 1 payouts supplier-only;
finance_request guard split into bullets.

Re-review of `d844f44` (fourth independent reviewer): **PASS** — Checks 1–4 PASS, no BLOCK.
Open NOTEs carried to the G2 Security Gate / Batch 1 trigger review (not yet applied):
1. Reversing a `refund` financial_entry does not reverse its `payment_record`; define a
   compensating path or forbid refund-entry reversal in MVP 1 (pre-existing gap).
2. Copy the `supplier_recovery` currency trigger, cap and sign/direction into ERD §12 and
   the STATE-MACHINES §8 guard list.
3. Explicit trigger: a settlement's currency = its target payable's currency.
4. Unify the partner/affiliate outstanding wording (FINANCE vs ERD) and state supplier
   row "current outstanding".
