# G2 confirmation reviews of `f15211d` and follow-up

Two fresh independent reviewers (not the writer), both on frozen SHA `f15211d`; clean tree
before and after; all throwaway databases dropped.

## Security confirmation — **PASS** (0 critical, 0 block)

Previous notes 1–6 all resolved and reproduced; regression check of every change in
`899b81b..f15211d` found none (the new owner-owned definers cannot escape RLS, `row_security=off`
fails closed, search_path hijack has no effect). 20 mutants: 19 caught, 1 survived (test gap).

| Note | Resolution (branch `phase0/money-fix-6`) |
|---|---|
| 1 `approved_by` settable on rows citing no request (decorative approver; FK existence oracle) | CHECK `approved_by IS NOT NULL ⇔ finance_request_id IS NOT NULL` on both money tables (M38); plan row extended |
| 2 ARCHITECTURE overstated the suspended-entity freeze | Ledger postings now require an ACTIVE poster (M35); ARCHITECTURE states exactly what the DB refuses and what is covered by `resolve_session` + G4 |
| 3 No exact-ACL test for the owner definers | S6 exact EXECUTE: `tt_app`, `tt_worker` only |
| 4 Owner-definer safety rests on unchanged bodies | Batch 1: dedicated NOLOGIN/NOBYPASSRLS reconciliation owner; CI pins definer bodies by hash (plan row) |
| 5 `v_cash_risks` / `v_booking_cash` fail open for the worker | `tt.cash_risks()` fail-closed definer; worker holds no grant on any cash/reconciliation view (W10) |
| 6 RECOVERY §3 stale | Rewritten |

## Money confirmation — **BLOCK** (0 critical, 2 block)

B1 and B2 from `899b81b` **resolved**; the code refused every attack (multi-row/CTE/MERGE,
savepoints, cross-kind, cross-booking, reversal of reversal, K1–K5 concurrency at RC/RR/
SERIALIZABLE). Blocked on missing tests: 8 of 20 reviewer mutants survived with real money
effects.

| ID | Finding | Resolution |
|---|---|---|
| NB-1 | Documented bindings without a test: reversal amount (MU1), refund amount/currency (MU2/MU3), refund and payout booking (MU4/MU14), requester re-check at execution (MU5/MU6), ledger reversal amount (MV20) | M39a–e, one test per binding; all 8 mutants now caught |
| NB-2 | Ledger postings without a request ignored actor status (disabled user, non-member, suspended entity) | `financial_entry_guard` requires an ACTIVE poster; M35 |

Notes applied: chargeback-after-refund test and fail-closed `cash_risks()` (M36, W10);
refund reconciliation now also row-by-row and the execution view is amount- and
booking-aware, with faults F6 (swapped ledger amounts, equal totals), F7 (wrong refund
amount) and F8 (wrong booking); `payment_record.created_at` forced to server time (M37).
Accepted: the app-namespaced action `app.finance_request.approved` (cannot collide with a
database event; naming convention for Batch 1 reviewers).

## Writer's mutation run (18 mutants, full suite each)

Caught (17): MU1, MU2, MU3, MU4, MU5, MU6, MU14, MV20, MU13 (F7), row links removed (F6),
booking removed from execution view (F8), poster status (M35), approver CHECK (M38), payment
time (M37), cash-risk guard (W10), worker cash-view grant (W10), reporting EXECUTE (S6).
Masked (1): MU8 (reconciliation ignores counts) — every count difference is now also a
row-level mismatch, so the row layer catches it; removing the row layer is caught (F6).
Known equivalent from the review: MU7, MV19.

Clean run: 285/285 (`ALL PROOFS PASSED`).
