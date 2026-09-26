# G1 Architecture Gate — Review Round 8

- Reviewed SHA: `c0a734637e8ed646954aba21a905f3a53bf31056`
- Reviewer: independent read-only reviewer (R8), different from R1–R7 and the writer
- Verdict: **BLOCK** — round-7 item RESOLVED; 1 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | Collected amount subtracted "goodwill/dispute adjustments" that no column could identify | `financial_entry.adjustment_reason` (+ CHECK, currency trigger); "customer concessions" defined precisely; fx/correction adjustments never affect collected amount |

NOTEs: 1 table row rejoined; 2 `quote_line.cancellation_terms`; 3 MVP 1 product codes;
4 product in refund/payout scope; 5 threshold-currency fail-closed for refunds/payouts;
6 allotment usage created on line CONFIRMED, released on CANCELLED; 7 concessions as
contra-revenue; 8 footnote ⁴ covers refunds, payouts, credit, rate activation.
