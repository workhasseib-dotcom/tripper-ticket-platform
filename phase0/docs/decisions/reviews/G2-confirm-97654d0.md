# G2 confirmation reviews of `97654d0` — PASS (money and security)

Two fresh independent reviewers on frozen SHA `97654d0412ff47e1d713717f62bdac5f715556aa`
(branch `phase0/money-fix-15`); suite deterministic (892/892 twice for each reviewer); clean
tree at start and end; throwaway databases dropped; cluster-wide state identical to the
baseline (no `tt_*` role membership, no parameter ACL, no persisted setting, role attributes
unchanged). A first attempt on the same SHA was cut off by a usage limit before producing a
result; its two leftover throwaway databases were dropped and both reviews re-run from scratch.

## Money confirmation — **PASS** (0 critical, 0 block)

- BLOCK-1 of `6538f5b` resolved: each reconciliation awareness (payout amount and currency,
  adjustment amount and currency, refund currency, refund vs refund-reversal rows) removed alone
  is killed by F25; every refund-reconciliation branch and operand with a reachable effect is
  killed (F6, F6b, F14, F21, F22, F26, F27, M4).
- 241 valid mutants, 209 killed. Every survivor is unreachable (the state is refused by a CHECK
  or UNIQUE even in replica mode, or the condition is implied) or masked by a layer with its own
  test (claim kind/target binding — Z; one-per-request UNIQUE; guard status checks).
- Attacks as `tt_app` / `tt_worker`, concurrency with two real sessions at RC / RR / SERIALIZABLE:
  cap bypass (multi-row, CTE, MERGE, COPY), replay, duplicate and concurrent reversals, refund vs
  chargeback races, rollback, cross-kind / booking / target / entity execution, history mutation,
  worker fail-closed — all refused or consistent; reconciliation clean afterwards.
- Owner money-gate requirements: one authoritative reversal model; no invisible mutation of
  historical facts; duplicate reversal refused; no double reversal under concurrency; payment
  received, refund, refund reversal, partial and multiple refunds, duplicate and concurrent
  reversal, failed write / rollback — each proven by tests.

## Security confirmation — **PASS** (0 critical, 0 block)

- BLOCK-S3 of `6538f5b` resolved: every composite FK made single-column or dropped (20 mutants)
  is killed; the ledger booking FK is killed by S2c's behaviour even with S6f switched off;
  S2c's own-booking control is real (a fake-refusal trigger is caught).
- Earlier blockers re-verified: 18 policy / RLS widening mutants, actor-less audit, schema ACL,
  sequence and other-schema grants — all killed.
- 186 valid mutants, 180 killed; survivors masked or without effect. Managed-platform-like setup
  (non-superuser owner with admin-only grants on every tt role, provider extensions and a
  PUBLIC-granted definer in an unusable schema, stricter catalog hardening) passes; its negative
  variants fail as they must.
- About 150 direct attacks as every runtime role refused. Succeeding only by design: the
  documented trust boundary (forged entity / user context; the auth pool minting a session after
  the app layer verified credentials) — covered by the test-plan rows "Actor settings
  provenance" (G3/G4), "Auth pool boundary" (G3) and "Background jobs" (G3).
- Owner security areas: each area is either proven at the database layer now or bound to a
  specific negative test row with a named gate (SECURITY-TEST-PLAN).

## Notes carried over (not blocking)

Recorded in DECISION-LOG (2026-10-01): **mandatory** API rejection of non-integer minor units
(`bigint` assignment rounds 1.5 to 2); payment-side reversal-of-a-reversal fault; F27 fixture
cites non-existent requests; view `security_invoker` not pinned; six masked composite FKs without
a behavioural test; id-existence oracles; `tt.business_entity` readable by every pool; `cash_seq`
writable by `tt_app` (read by nothing); session revocation without a DB-layer actor rule; audit
actor bound to the asserted user.
