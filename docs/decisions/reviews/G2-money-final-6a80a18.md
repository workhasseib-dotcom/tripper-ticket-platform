# Money-Integrity Final Review of `6a80a18` and follow-up

- Reviewer: independent (not the writer); proofs 149/149 ×2; 54-run isolation matrix
- Verdict on `6a80a18`: **BLOCK** — 1 finding

| ID | Finding | Resolution (branch `phase0/money-fix-4`) |
|---|---|---|
| B1 | `executed_at` forgeable via `INSERT … ON CONFLICT DO NOTHING`: BEFORE-trigger claim ran even though the row was skipped (refund, reversal, payout) | Claim moved to AFTER INSERT ROW triggers (fire only for inserted rows); BEFORE guards only pre-check; test M26 (+ mutation: claim back in BEFORE → M26 fails); detective view `v_request_execution_mismatch` must be empty (M27) |

Notes applied: reserved audit actions (already in `f66e62c`, S5); REJECTED/CANCELLED by ACTIVE
members, CANCELLED only by requester (M28); guards documented as re-validated at execution;
trust-boundary residual stated in FINANCE-MODEL §5.10; execution reconciliation in the daily
job (§5.9). Clean run: 173/173.
