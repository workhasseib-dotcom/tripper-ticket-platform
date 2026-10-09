# G2 confirmation reviews of `df23740` and follow-up

Two fresh independent reviewers on frozen SHA `df23740`; suite deterministic (722/722 twice);
clean tree; throwaway databases dropped; cluster-wide changes reverted.
**Neither reviewer found a defect in the code.** Both blocked on test gaps.

## Money confirmation — **BLOCK** (0 critical, 3 block: test gaps)

BLOCK-1..4 of the previous round **resolved**; the matrix audit confirmed each matrix row
isolates exactly one sub-clause. 165 mutants: 73 caught. The remaining gaps were rule families
not yet in the matrix — reversal shape, target binding, cross-kind binding, currency, and
executing a non-approved request — proven for one or two kinds only.

| ID | Finding | Resolution (branch `phase0/money-fix-12`) |
|---|---|---|
| BLOCK-A | Reversal shape per kind (entry type / kind, amount, currency, booking, direction, never reverse a reversal) | Matrix, per reversal kind: another kind or entry type, amount ±0.01, another currency, same direction (ledger), another booking **with a request for that booking** (so only the copy rule decides), and a reversal of the executed reversal |
| BLOCK-B | Reversal currency and booking on payment rows | Covered by the rows above with single, rule-specific patterns |
| BLOCK-C | Execution bindings per kind: target, cross-kind, adjustment currency/amount, non-approved requests | Matrix, per kind: an identically shaped but different target; a row of another kind in the same table and in the other table; amount ±0.01 and another currency for every kind; executing a REJECTED, CANCELLED and PENDING request |

The matrix now runs **25–30 rules for each of the 11 executable kinds**; the refund
"other booking" row uses a booking with room under the cap so the booking rule itself decides.
Accepted residual (Batch 1): no payout cap in Phase 0 — the ledger booking lock and settlement
currency = payable currency are Batch 1 rules with their own concurrency tests.

## Security confirmation — **BLOCK** (0 critical, 2 block: test gaps)

B-2 of the previous round resolved; no false positive with common extensions.

| ID | Finding | Resolution |
|---|---|---|
| BLOCK-1 | Grants on catalog relations (`pg_authid`, `pg_statistic`), user objects in system schemas (a definer in `pg_catalog`, a view in `information_schema`) — tt_app read password hashes, token hashes, SCRAM verifiers | S6y: no catalog relation beyond PUBLIC's defaults, no user object in a system schema and no definer function outside `tt` reaches a runtime role; the set of catalog relations PUBLIC cannot read is pinned |
| BLOCK-2 | Admin-only membership allowed for any non-tt role (a login role could make itself tt_owner); database CONNECT ACL unpinned | Admin-only membership only for the database owner; the database ACL is pinned (CONNECT for the four pools, CREATE for tt_owner) |

Notes applied: cross-entity reversal targets refused by the composite FKs (R-composite; the
other composite FKs are masked by guards that look the row up under RLS); "runtime roles own
nothing" extended to foreign servers/wrappers, user mappings, publications, text-search
objects, collations, conversions, operators, statistics objects, event triggers, extensions;
schema USAGE checked as a subset (a stricter setup does not false-fail); the test plan states
that definer body hashes are a G3 CI deliverable. Accepted and documented: a runtime role can
persist its own session settings (monitored, SECURITY-MODEL), create large objects, and call
`pg_notify` / `pg_logical_emit_message` — no data path; `CONNECT` to `postgres`/`template1`
holds no tt data.

## Writer's verification

Reviewer survivors re-run as mutants — ledger reversal amount skipped for supplier payables,
reversal-of-reversal skipped for adjustments, payment reversal kind copy, payment target
binding (both layers), adjustment currency, single-column target FK; catalog grants on
`pg_authid` and `pg_statistic`, a definer in `pg_catalog`, a view in `information_schema`,
admin-only membership for another login, CONNECT for PUBLIC, a text-search config owned by
tt_app — **all caught**, each by the intended test.

Clean run: 843/843 (`ALL PROOFS PASSED`).
