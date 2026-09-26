# G1 Architecture Gate — Review Round 6

- Reviewed SHA: `a07ee61f80941fca64673bdcf6d9cf657c6a7ce3`
- Reviewer: independent read-only reviewer (R6), different from R1–R5 and the writer
- Verdict: **BLOCK** — both round-5 items RESOLVED; 2 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | Commissionable `collected_by_us` cancellation left the hotel payable unrecorded | Post `supplier_payable` = supplier charge; customer charge = supplier charge converted (trigger); no commission on cancellations in MVP 1; reconciliation extended |
| 2 | Whole-booking cancellation did not cascade to lines/charges | Booking → CANCELLED cancels every live line in the same transaction via the line transition; line transition accepts "booking CANCELLED"; system cancel when last line cancelled |

NOTEs: 1 charges NOT NULL when CANCELLED (0 on DECLINED → CANCELLED); 2 collected amount
excludes DECLINED lines; 3 auto-cancel when all lines cancelled; 4 goodwill refunds via
four-eyes adjustment; 5 `finance.refund.approve`; 6 product vocabulary aligned; 7 strictest
policy on equal-specificity ties; 8 `scope_ref` trigger. (DoD doc-count wording already
reads "18 canonical documents plus STATE-MACHINES.md".)
