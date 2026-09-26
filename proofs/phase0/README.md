# Phase 0 gate proofs

Adversarial proofs for the money-integrity model (FINANCE-MODEL §5) and the database-layer
security controls (ARCHITECTURE §5, SECURITY-MODEL), run against a real PostgreSQL 16.
This is **not application code**: it is the smallest schema subset needed to prove the
rules, and Batch 1 re-proves every rule against the real migrations in CI.

```bash
# Linux / WSL with a local PostgreSQL 16 superuser (creates and drops a throwaway DB):
PGSUPER="sudo -u postgres" ./proofs/phase0/run.sh
```

Groups: M (money), C (concurrency, two real sessions), S (database security, as `tt_app`),
A (pre-login path, as `tt_auth`), E (invitation / re-auth binding), W (background jobs, as
`tt_worker`), O (owner-level immutability), F (reconciliation detects injected faults:
superuser injects, `tt_worker` detects).
X (execution matrix: every creation, decision and execution rule for every executable
kind — refund, payment and refund reversal, payout, adjustment, and ledger reversals of all six
entry types), Y (execution-time four-eyes on its own, via injected self-approved requests),
K / U / R (every CHECK constraint, UNIQUE constraint / unique index and user/entity foreign
key proven on its own: superuser, triggers off where a guard would mask it).

Coverage method: besides targeted mutants, two systematic sweeps disable, one at a time,
every `RAISE`, every CHECK, every UNIQUE / unique index, every foreign key, every
`FORCE ROW LEVEL SECURITY` and every policy expression, and run the whole suite for each.
Every survivor either gets its own test or is recorded as equivalent (with the reason) in
the latest review record under `docs/decisions/reviews/`.

The `tt_test` schema and its grants (including the test-only grant to `tt_owner`) exist
only in these disposable proof databases; Batch 1 migrations must never carry them. Mutation checks
(breaking a rule must fail the suite) are recorded in the G2 review record.
