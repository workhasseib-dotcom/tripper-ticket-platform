# G1 Architecture Gate — Review Round 9

- Reviewed SHA: `bd82fd2270453b95d292dd463ff4288b64378c6a`
- Reviewer: independent read-only reviewer (R9), different from R1–R8 and the writer
- Verdict: **BLOCK** — round-8 item RESOLVED with one regression; 1 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | Manual-adjustment four-eyes contradictory (always vs threshold); single FINANCE user could drain a booking via sub-threshold goodwill adjustments + refunds | Manual adjustments/reversals always four-eyes (no `adjustment` policy type); concessions require `approved_by ≠ posted_by`; `finance_request` holds pending items, ledger rows inserted on approval; SoD row added |

NOTEs: 1 ATTRIBUTION Revenue − concessions; 2 reversal netting; 3 goodwill requires
booking_id; 4 `finance_request` table; 5 allotment usage sources + over-allotment alert;
6 FX snapshot selection for thresholds; 7 multi-booking payout scope; 8 `correction`
reason usage.
