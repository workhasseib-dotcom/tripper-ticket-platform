# Money-Integrity Gate — Independent Review of `06b8f75`

- Reviewer: independent (not the writer); ran `proofs/phase0/run.sh` and own attacks as `tt_app`
- Verdict: **BLOCK**

| ID | Finding (verified by attack) | Resolution |
|---|---|---|
| B1 | Four-eyes spoof: inserting a request in another user's name, or already APPROVED, let one person refund/reverse alone | `finance_request` insert guard (PENDING only, `requested_by` = session user, ACTIVE member); FKs to `app_user`; approver ACTIVE member; tests M13 |
| B2 | One approval executed twice / across tables; payout amount & currency not bound | `executed_at` claimed once (`claim_request`), partial UNIQUE backstops, `target_entry_id` binding, amount/currency binding; tests M15–M17, C6 |
| B3 | Double refund / over-refund under REPEATABLE READ (lock did not refresh snapshot) | Booking row is *written* (`cash_seq`) by every cash write → serialization failure at RR/SERIALIZABLE; tests C5, C6 |
| B4 | Doc/proof contradictions (refund-reversal link, direct under-threshold refund, reversal request kinds, refund-row reversal) | ERD §12, FINANCE §5/§6, STATE-MACHINES §8 rewritten; no direct refund path in MVP 1 |

Notes applied: idempotency payload mismatch refused (M14); booking currency/amounts not
app-updatable (M18) + sell currency immutable once accepted (ERD); chargeback-after-refund
documented (FINANCE §5.8, `v_cash_risks`); reconciliation fails closed (W7); amount upper
bound; precise M8 assertion; `run.sh` serialized with a lock.
