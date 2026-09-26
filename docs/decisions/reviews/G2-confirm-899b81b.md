# G2 confirmation reviews of `899b81b` and follow-up

Two fresh independent reviewers (not the writer), both on frozen SHA `899b81b`; each
confirmed a clean tree before and after and dropped every throwaway database.

## Security confirmation — **PASS** (0 critical, 0 block)

B-2 (session lifetime) and E6/E7/E8 **resolved** and reproduced (45+ interval forms incl.
months, years, millennia, negative mixes, ISO, `ago`, DST, time zones: every accepted
session ≤ 168 real hours). 19 mutants: 14 caught, 5 survived (test gaps, no defect in the
code). Area table: all owner areas PASS (DB-proven, or bound as mandatory plan rows).

Notes and resolution (branch `phase0/money-fix-5`):

| Note | Resolution |
|---|---|
| 1 Test gaps: suspended-membership session, inactive actor on membership, cross-entity session visibility, re-revoke | S4 `tok-susp-member`, E7, S10, S3 tests added; all four mutants now caught |
| 2 `ALTER DEFAULT PRIVILEGES … IN SCHEMA … REVOKE` has no effect | Global `ALTER DEFAULT PRIVILEGES FOR ROLE tt_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`; O6 creates a new owner function and proves it is not PUBLIC-executable; ARCHITECTURE corrected |
| 3 App could set audit `id` (pre-empting a shared sequence) and `occurred_at` (backdating); unbounded `action` | Column-level INSERT grant; `occurred_at` forced to server time in the trigger (O7 proves it even for full INSERT); names ≤ 100 chars (S11) |
| 4 `is_active_member` ignored entity status | Now requires ACTIVE entity; S10 (receipt and request in a SUSPENDED entity refused) |
| 5 Test-plan gaps: TOTP brute force/replay, recovery-code limits, token redemption limits | Added to the G4 MFA and rate-limiting rows |
| 6 RECOVERY.md stale | Updated; `accept_invite` status residual accepted (sessions are refused by `create_session`/`resolve_session`) |

## Money confirmation — **BLOCK** (0 critical, 2 block)

N1 and N2 from `216af47` **resolved** (every receipt/cross-kind citation refused; no
execution claimed; 30-run concurrency matrix clean).

| ID | Finding | Resolution |
|---|---|---|
| B1 | `reconcile_executions()` unusable by the job role (no SELECT on the view); worker still read the raw refund view | Both `reconcile_*()` are SECURITY DEFINER owned by `tt_owner` (NOBYPASSRLS, FORCE RLS applies); worker loses the raw view (W9); fault injection F1–F5: worker detects an executed request with no row, a cross-kind execution and a refund without its ledger row; entity B sees none of A's faults |
| B2 | Four-eyes and serialization controls not pinned by tests | M32a–e (third member, wrong recorder, suspended approver for refund and payout, requester posing as approver); C7 concurrent direct-insert refunds under READ COMMITTED and REPEATABLE READ |

Notes applied: receipts require an ACTIVE recorder and actor columns reference real users
(M33); M31 patterns tightened (`expect_fail_any` with the two layer messages); currency
codes CHECK `^[A-Z]{3}$` (M34).

## Writer's mutation run on the follow-up (21 mutants, full suite each)

All caught: payment approver binding (M32a), recorder binding (M32b), payment active
re-check (M32c), ledger session-approver (M32e), ledger active re-check (M32d), non-kind-
aware view (F2), no booking serialization (C7 RC: 2 refunds, net −40000), invoker
reconciliation (S6), worker reading the raw view (W9), receipt member check (M33),
currency CHECK (M34), resolve_session membership status (S4), membership actor active
(S10), session policy leak (S3), re-revoke (S3), entity status in `is_active_member` (S10),
full audit INSERT (S11), audit time not forced (O7), audit length (S11), per-schema default
privileges (O6), and the earlier session-policy mutant.

Clean run: 255/255 (`ALL PROOFS PASSED`).
