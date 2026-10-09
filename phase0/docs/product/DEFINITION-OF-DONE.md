# Definition of Done

## 1. Feature (story) done

- [ ] Behavior matches the owning doc; doc updated if behavior changed.
- [ ] Domain invariants enforced in domain code **and** DB constraints where possible.
- [ ] Permission checks in application service; field-level filtering for cost/terms/PII.
- [ ] Every status change goes through the state machine, writes history + audit + outbox.
- [ ] Money uses `Money` (bigint + currency); no floats (lint rule + tests).
- [ ] Tests: unit (domain), integration against real Postgres (incl. RLS negative test
      for any new table), E2E for user-visible flows; failure paths tested.
- [ ] Input validated with Zod; errors return stable codes; no PII in logs.
- [ ] Migrations forward-only, reviewed, reversible by a documented follow-up migration.
- [ ] UI: responsive (mobile → desktop), keyboard accessible, RTL checked for Arabic,
      empty/error/loading states, uses brand tokens and supplied logo only.
- [ ] Observability: meaningful logs, metrics/alerts for new jobs.
- [ ] Reviewed by someone other than the writer; review recorded.

## 2. Gate done

- [ ] All stories in the gate done.
- [ ] CI green on the frozen SHA; results recorded with counts.
- [ ] Independent review PASS on the frozen SHA (`docs/decisions/reviews/<gate>-<sha>.md`).
- [ ] No open BLOCK findings; accepted risks listed with owner.
- [ ] RECOVERY.md updated with current state; DECISION-LOG updated.

## 3. Release done (MVP)

- [ ] Gate done for all MVP gates.
- [ ] Cross-module E2E (lead → RFQ → verified offer → quote → booking → voucher →
      finance entries → dashboard) and failure E2E (supplier no-availability, offer
      expiry, cancellation, duplicate submit, permission denial, job crash + retry).
- [ ] Backup + restore drill passed on a staging copy; RPO/RTO measured.
- [ ] Security review (SECURITY-MODEL §2) re-verified; dependency and secret scans clean.
- [ ] UAT sign-off by owner.
- [ ] Owner go-ahead for production recorded.

## 4. Architecture Gate criteria (G1)

- [ ] All 18 canonical documents plus STATE-MACHINES.md exist, are mutually consistent,
      and name owners for every fact (DOMAIN-OWNERSHIP).
- [ ] ERD covers every MVP 1 acceptance item.
- [ ] Every state machine specified with allowed transitions and guards (STATE-MACHINES).
- [ ] Money, tenancy, audit, outbox, AI-authority rules specified.
- [ ] Owner decisions OD-02…OD-08 answered or explicitly deferred with the safe default in
      DECISION-LOG (OD-01 belongs to the Security Gate).
- [ ] Independent reviewer PASS recorded.
