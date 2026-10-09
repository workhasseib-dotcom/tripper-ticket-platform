# G1 Architecture Gate — Review Round 7

- Reviewed SHA: `2acbba014a794dbede178aaafc581f8c290876e5`
- Reviewer: independent read-only reviewer (R7), different from R1–R6 and the writer
- Verdict: **BLOCK** — both round-6 items RESOLVED; 1 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | Refund approval: matrix let FINANCE approve, SoD said OWNER approves | `finance.refund.approve` OWNER-only with re-auth; SoD row, FINANCE §6 and ERD aligned; refunds below an ACTIVE threshold need no second approver |

NOTEs: 1 REQUESTED included in system auto-cancel; 2 goodwill adjustments reduce collected
amount; 3 `product_category` global table + `scope_ref` validation rules; 4 product
derivation per line, strictest across categories; 5 fee-line cancellation posting;
6 charge sources (trigger computes customer charge for commissionable lines; service/fee
terms on quote line); 7 refund/payout scope = booking scope; 8 allotment release on
cancellation.
