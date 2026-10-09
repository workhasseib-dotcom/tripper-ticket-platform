# G2 confirmation reviews of `dfaad40` and follow-up

Two fresh independent reviewers on frozen SHA `dfaad40`; suite deterministic (508/508 twice);
clean tree; throwaway databases dropped; cluster-wide role, parameter and setting changes reverted.
**Neither reviewer found a defect in the code.** Both blocked on test gaps.

## Money confirmation — **BLOCK** (0 critical, 4 block: test gaps)

BLOCK-A/B/C of the previous round resolved (143 mutants; 97 caught). The gaps were rules proven
for one or two request kinds only — a per-kind skip of a generic guard survived with a money
effect (a rejected refund reversal re-approved; a requester alone reversing a refund; an
adjustment reversed twice; a JPY refund on an EUR booking).

| ID | Finding | Resolution (branch `phase0/money-fix-11`) |
|---|---|---|
| BLOCK-1 | Decision rules and approval-time four-eyes untested for reversal requests; execution-time four-eyes never tested on its own | **Execution matrix X** (`tests/14_matrix_lib.sql`, `15_matrix.sql`): every kind; **Y** (`60`/`65`): self-approved requests injected with triggers off — execution refused for refund, payment reversal, payout and ledger reversal |
| BLOCK-2 | Execution-time re-validation untested for payment/refund reversals, adjustments and the system-posting ledger types | Matrix X, per kind: third member, requester in the approver's name, non-requester poster, other booking, approver suspended, requester suspended, legitimate execution, execute once |
| BLOCK-3 | Duplicate-reversal uniqueness proven only for refund reversals and settlements | Matrix X: a second approved reversal of the same target for every reversal kind; M57: a second chargeback through `approve_and_execute` |
| BLOCK-4 | Refund currency vs booking sell currency untested | M57: JPY refund on an EUR booking refused via `approve_and_execute` and direct insert (booking with room under the cap, so the currency check itself decides) |

The matrix covers 11 kinds × 17–18 rules: creation (other member's name, pre-approved), decision
(self-approval, another's name, approve+execute in one step, approval after rejection /
cancellation, direct `executed_at`), execution (see BLOCK-2), idempotence, duplicate reversal,
and reconciliation. Notes applied: S5 look-alikes include every database-emitted action name;
cash-risk threshold at exactly −0.01 (M36b).

## Security confirmation — **BLOCK** (0 critical, 1 block: test gap)

B-1 (role memberships) **resolved** and extended to predefined roles (`pg_read_all_data`,
`pg_write_all_data`, `pg_monitor`, `pg_signal_backend`), non-tt logins, BYPASSRLS and SUPERUSER.

| ID | Finding | Resolution |
|---|---|---|
| B-2 | Privilege paths outside the pinned map: a parameter privilege (`GRANT SET ON PARAMETER session_replication_role` — triggers off, a one-person 999,999.99 refund), EXECUTE on a `pg_catalog` admin function (`pg_read_binary_file` read the credential heap), and views / definer functions in an owner-created schema | S6x: no `pg_parameter_acl` grant, no non-tt function EXECUTE, no large-object ACL reaches a runtime role; runtime roles have USAGE only on `information_schema`, `public`, `tt`, `tt_test`; `public` holds no objects |

Notes applied: PG16 admin-only memberships held by a non-tt bootstrap admin are allowed (managed
PostgreSQL); `tt_owner`/`tt_definer` NOLOGIN and no superuser pinned; 101-character resource
type refused; persisted settings checked for the database and `ALTER ROLE ALL`; ownership map
(runtime roles own nothing; each object has its reviewed owner; default privileges exactly the
reviewed rule; no large objects). Accepted: primary keys are global, so an id collision reveals
existence of a known UUID (API maps it to 404; G4).

## Writer's verification

All reviewer survivors with an effect re-run as mutants — decision rules skipped for reversal
kinds (3), execution four-eyes and active checks skipped for reversal rows, four-eyes skipped
for adjustments, the ledger guard skipped for supplier payables, per-kind UNIQUE (payments and
adjustments), currency check limited to receipts, resource-type bound; privilege paths p10,
p16, p17, p18, p19 and an ALL-roles setting — **all caught**, each by the intended test.
Proof-harness lessons: cluster-wide objects (roles, parameter ACLs, ALL-role settings) are
reverted after every mutant; a psql `\gset` followed by a comment takes the comment as a
variable prefix (fixed in M57).

Clean run: 722/722 (`ALL PROOFS PASSED`).
