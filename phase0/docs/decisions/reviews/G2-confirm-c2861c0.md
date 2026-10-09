# G2 confirmation reviews of `c2861c0` and follow-up

Two fresh independent reviewers on frozen SHA `c2861c0`; clean tree before and after; throwaway
databases dropped. Both ran the suite twice: deterministic, 477/477.
**Neither reviewer found a defect in the code.** Both blocked on test gaps, found with mutation
kinds the writer had not swept (role memberships, trigger events, per-kind guard skips, and a
two-layer binding removed together).

## Money confirmation — **BLOCK** (0 critical, 3 block: test gaps)

BLK-1..4 of the previous round **resolved** (reproduced and mutant-checked). 39 mutants of new
kinds: 27 caught, 12 survived (5 with a money effect).

| ID | Finding | Resolution (branch `phase0/money-fix-10`) |
|---|---|---|
| BLOCK-A | Reversal *target* binding untested in all layers: guard and claim each mask the other; removing both (and the detection conjunct) passed — an approval to reverse a 10.00 refund reversed a 500.00 refund | M54 (payment and ledger side, both layers together), fault F23 (detection); the previous equivalence row is corrected |
| BLOCK-B | Request creation guard proven only for refund requests | M55: pre-approved and other-member requests refused for payout, adjustment, payment reversal and ledger reversal; M56: self-approval, approval in another's name, approval after rejection for payout and adjustment |
| BLOCK-C | Owner-level append-only only for one operation per money table | O1b owner UPDATE of the ledger, O2b owner DELETE of payments |

Notes applied: derived refund ledger rows attributed to requester and approver (M2b); the stale
"378/378" corrected (actual 477/477). Batch 1 note: a settlement cap will need a C7-style
concurrency test on the ledger path.

## Security confirmation — **BLOCK** (0 critical, 1 block: test gap)

BLOCK-1 and BLOCK-3 **resolved**; BLOCK-2 partly. 43 mutants of new kinds: 25 caught, 18 survived
(3 with an effect: role memberships).

| ID | Finding | Resolution |
|---|---|---|
| B-1 | Role memberships were outside the "complete privilege map": `GRANT tt_auth TO tt_app` (SET ROLE path) let the app pool mint an MFA-marked privileged session and read password hashes via `auth_lookup`; `GRANT tt_app TO tt_worker` let the worker write customer cash | S6: no tt role is a member of, or has members in, any role; runtime roles carry no special attributes (inherit, no createrole/createdb/replication/superuser/bypassrls) |

Notes applied: privilege map extended to materialized views, partitioned and foreign tables (r4);
no privilege WITH GRANT OPTION on any tt object (r3); TEMP/CREATE refused for every runtime role
(r5); every function pins exactly `search_path = pg_catalog, tt` (m16); `session.revoked_at` is
forced to server time — no backdating (S3b); the owner cannot move `reauth_at` (O11, m22);
writes scoped to the current entity even for one's own rows in another entity (X2, m07); audit
bound 101 refused (S11, m26); 65-hex and newline-terminated token hashes refused (A5, m27);
SECURITY-TEST-PLAN hardening row.

**Proof-harness lesson (recorded):** roles are cluster-wide, so a role-membership mutant pollutes
later runs on the same cluster; the writer's mutation runner now revokes such grants after each
mutant, and the new S6 check turns any leftover pollution into a failing run.

## Writer's verification

Every reviewer mutant with an effect re-run against the new tests — money E3, E5, E9, K10, K31,
K37, K38, K39, K40, K02; security r1, r2, r7, r3, r4, r5, m16, m22, m26, m27, m07 and the
revoked-time forcing — **all caught**.

Clean run: 508/508 (`ALL PROOFS PASSED`).
