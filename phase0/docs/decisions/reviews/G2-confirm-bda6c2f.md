# G2 confirmation reviews of `bda6c2f` and follow-up

Two fresh independent reviewers, both on frozen SHA `bda6c2f`; clean tree before and after;
all throwaway databases dropped. Both reviewers were asked to audit the writer's
equivalence table and to use mutants beyond simple removal.

**Neither reviewer found a defect in the code.** Both blocked on test gaps.

## Money confirmation — **BLOCK** (0 critical, 2 block: test gaps)

NB-3 **resolved**; the equivalence table was audited row by row and **agreed** in full;
33 mutants (19 caught, 14 survived: 2 with a money effect, 12 without).

| ID | Finding | Resolution (branch `phase0/money-fix-8`) |
|---|---|---|
| B-1 | Four-eyes at execution for reversals of **system postings** (supplier_cost / payables) untested | M43a–d: requester alone, third member, approver suspended before execution — each refused; legitimate execution reconciles |
| B-2 | "Booking amounts are not app-updatable" tested for currency only; the collected amount feeds the refund cap | M18 extended; S6 pins the exact `tt_app` UPDATE column set and forbids DELETE/TRUNCATE and any `tt_worker` write |

Notes applied: audit label of payment rows (M4); faults F11 (two executing rows), F12
(reversal of a reversal), F13 (payout executed by a reversal row), F14 (swapped ledger
directions with equal totals), F15 (adjustment executed by a reversal row) — each
reconciliation branch now has its own fault; idempotent replay with a different amount
(M14); refund-reversal ledger row as a reversal target (M40c); cash-risk boundary at net = 0
(M36). The writer's own mutant on the adjustment branch (R31) is now caught by F15.

## Security confirmation — **BLOCK** (0 critical, 3 block: test gaps)

Previous notes resolved or accepted; no regression in `4ecd4dc..bda6c2f`; 20 mutants of
other kinds: 14 caught, 6 survived.

| ID | Finding | Resolution |
|---|---|---|
| B1 | `resolve_session`'s per-entity membership check indistinguishable (suspended fixture had no other membership) | fin3 is now SUSPENDED in A and ACTIVE in B; S4 `tok-susp-member` catches the mutant |
| B2 | LOCKED status never exercised (`accept_invite`, `is_active_member`) | LOCKED user in the seed (real lifecycle); O8 LOCKED invitee refused; S13 LOCKED user records nothing and requests nothing |
| B3 | "Invitations are never privileged" tested only with non-privileged inviters | S8: a privileged inviter's invitation is still non-privileged |

Notes applied:
1. **Correction to the previous record.** For the membership/session UPDATE policies the
   stated reason ("the read policy hides the rows") was wrong: the read policy does not
   apply to an UPDATE without a WHERE clause. The real reason is that USING and WITH CHECK
   back each other up (either alone scopes the update). Loosening both was a two-control
   mutant with a real effect; it is now caught by X1 (a member of two entities runs a
   no-WHERE update in B; every A membership is unchanged).
2. Pre-entity (NULL-entity) audit rows are invisible to an entity (seeded row; S12).
3. A brand-new INVITED account can accept its invitation but gets no session until the
   account is ACTIVE (O8); the auth module provides that activation in Batch 1.
4. Doc conflict resolved: failed logins never lock an account (they add delay and a
   challenge); LOCKED is a deliberate security action (STATE-MACHINES user.status).
5. `tt_test` and its grants are proof-only; Batch 1 migrations never carry them (README).
6. Every function's EXECUTE grants are now pinned by equality (S6), not only definers.

## Writer's verification

All reviewer survivors with an effect re-run as mutants against the new tests — money: 08,
13, 27, 09, 10, 21, 11, 30, 16, 23, 28 and R31; security: m01, m12, m13, m15, m17, m20 and
the two-policy loosening — **all caught**. Remaining survivors are the reviewers' agreed
no-effect cases (money 17, 18, 22; security m20-class grants now pinned).

Clean run: 384/384 (`ALL PROOFS PASSED`).
