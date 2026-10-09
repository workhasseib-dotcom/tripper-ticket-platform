# G2 confirmation reviews of `49743f5` and follow-up

Two fresh independent reviewers on frozen SHA `49743f5` (branch `phase0/money-fix-12`); suite
deterministic (843/843 twice); clean tree; throwaway databases dropped; cluster-wide changes
reverted and verified (no `tt_*` role membership, no parameter ACL, no persisted setting).
**Neither reviewer found a defect in the code.**

## Money confirmation — **PASS** (0 critical, 0 block)

BLOCK-A/B/C of the previous round resolved. 114 mutants, 104 caught; the 10 survivors are
masked by a layer with its own test, have no money effect, or are recorded Batch 1 rules.
Every requirement of the money gate (payment received, refund, partial and multiple refunds,
refund reversal, duplicate and concurrent reversal, failed write / rollback) PASS, including
the reviewer's own two-session runs under READ COMMITTED, REPEATABLE READ and SERIALIZABLE.

Notes (not blocking), all applied on `phase0/money-fix-13`:

| Note | Finding | Resolution |
|---|---|---|
| 1 | Request-booking binding not isolated for the 8 reversal kinds (BK-prev, BK-lrev survive; detection-only: the money moved equals the approved target) | Matrix, per reversal kind: a correct copy of the original executing a request approved for another booking → refused (`request is for a different booking` / `matching APPROVED four-eyes`). Refusing such a target already at request creation is a Batch 1 carry-over |
| 2 | Refund reversal-of-reversal tested only with the CHECK-forbidden direction | Matrix, payment side: the reversal of a reversal in the one direction the CHECK allows (`in` for refund reversals, `out` for payment reversals) → `a reversal can never be reversed` |
| 3 | Injected execution-time four-eyes (Y) covered 4 of 11 kinds (F12/F13 survive) | Y now injects a self-approved request for all 11 executable kinds, with real targets created through the legitimate path |
| 4 | "Two independent layers" (guard + claim) — only the guard proven alone (F16 survives) | New group Z: with the BEFORE-insert guards switched off (one rolled-back transaction), every one of the five claim sites refuses a request of another kind or target; a positive control shows the matching row is claimed. STATE-MACHINES §8 wording updated |
| 5 | Batch 1 residuals (payout cap, ledger booking write F08; goodwill/dispute adjustment currency) | Unchanged, recorded in DECISION-LOG |

## Security confirmation — **BLOCK** (0 critical, 1 block: test gap)

BLOCK-1/2 of the previous round resolved and reproduced by the reviewer.

| ID | Finding | Resolution (branch `phase0/money-fix-13`) |
|---|---|---|
| BLOCK-S1 | The `tt` RLS policy set is not pinned; `payment_record`, `financial_entry` and `finance_request` have no cross-entity read test for `tt_app` in another entity or for `tt_worker`. An added permissive policy (`FOR SELECT TO tt_app USING (tt.current_entity() IS NOT NULL)`, `FOR SELECT TO tt_worker USING (true)`) let A read B's request and the worker read B's cash while 843/843 passed (7 variants) | **S6z** pins, by equality, every policy of every `tt` table (name, permissive/restrictive, roles, command, USING, WITH CHECK) and the set of RLS-enabled tables. Entity B now holds a payment, an executed refund with its ledger row, and a pending request, created through the real write path (bob requests, fin3 approves). **S2b** (`tt_app` in A reads none of them, cannot decide B's request), **W2b / W1b** (`tt_worker` with A context and with none reads none), each with a precondition proving the B rows exist |

Notes (not blocking), all applied:

1. `tt_test` exemption: user relations outside `tt` are now refused even when granted to
   PUBLIC (the PUBLIC exemption covers system objects only); functions outside `tt` reachable
   by a runtime role must be exactly the reviewed invoker helpers of the proof harness, and no
   `tt_test` function may be a definer. Batch 1 migration checks allow no `tt_test` at all.
2. The "definer role granted to nobody" check now uses the same admin-only (no INHERIT/SET)
   database-owner rule as the other tt roles (PostgreSQL 16 managed platforms grant it
   automatically).
3. No false failure from stricter hardening: the pinned list of catalogs PUBLIC cannot read
   is a subset check; objects in a schema the runtime role cannot use (provider extensions,
   provider definers) are unreachable and ignored.
4. "Runtime roles own nothing" also covers operator classes/families, languages,
   subscriptions and tablespaces.
5. Body-hash pinning (G3) also covers the trigger functions that branch on `current_user`
   (`session_guard`, `membership_guard`).
6. The test plan names one admin rule: "the database owner".

## Writer's verification

Security (reviewer mutants re-run on the fix): the seven BLOCK-S1 policy variants (`a_*`,
`w_*`, `m05`), `t_*`, `d_*`, a widened USING, an added RESTRICTIVE policy, RLS enabled on an
extra table, a PUBLIC view and a PUBLIC definer / extra helper in `tt_test`, a function in a
new usable schema, catalog grants, ownership of an operator family / collation / language /
foreign server, admin-only membership for another login, database ACL changes — **all caught**.
No false failure: RDS-like owner with automatic admin-only grants on every tt role including
the definer role, provider extensions and definers in an unusable schema, stricter
`pg_stat_activity` / `public` / `information_schema` hardening, a cron-style sequence.
Intended failures kept: extensions installed into `public` or `pg_catalog`, an extra CONNECT
login.

Money: BK-prev, BK-lrev (new booking rows), F12, F13 (Y all kinds), F16 (Z), payment and
refund reversal-of-reversal skipped, and the guard removed together with the direction CHECK
relaxed — **all caught**. The refund reversal-of-reversal mutant is caught by the new
CHECK-valid row on its own (the row is inserted, not merely a different error).

Clean runs: 878/878 twice (`ALL PROOFS PASSED`).
