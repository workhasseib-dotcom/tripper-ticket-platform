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
superuser injects, `tt_worker` detects). Mutation checks
(breaking a rule must fail the suite) are recorded in the G2 review record.
