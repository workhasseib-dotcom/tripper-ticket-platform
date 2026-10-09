# CLAUDE.md — Tripper Ticket Platform

Read this first in every session. Then read `docs/recovery/RECOVERY.md` and the latest
entries of `docs/decisions/DECISION-LOG.md` before changing anything.

## Hard rules

1. **Independence.** Never copy, import, reference or connect to Travel Hub code, database,
   credentials, customers or assets. Other businesses integrate only through versioned APIs.
2. **Brand lock.** Use only the supplied SVG logo files in `brand/logo/`. Never redraw,
   regenerate, recolor, re-typeset, crop or distort them. See `brand/README.md`.
3. **Money.** Integer minor units (`bigint`) + ISO 4217 currency code. Never floats, never
   `numeric` for amounts in application code, never implicit currency conversion.
4. **Commercial authority.** Prices, rates, offers, budgets, contracts and commissions are
   created or approved only by authorized humans. AI is advisory only
   (`docs/security/AI-GOVERNANCE.md`). Never invent prices, availability, supplier terms.
5. **Tenant isolation.** Every tenant table (children, joins and history included) carries
   `business_entity_id NOT NULL`, uses composite same-tenant FKs, and is protected by
   application scoping **and** PostgreSQL row-level security (ARCHITECTURE §5).
6. **No secrets in Git.** No `.env`, keys, credentials, customer exports or DB dumps.
7. **Status via state machines.** Status changes go through the domain transition function
   defined in `docs/architecture/STATE-MACHINES.md`, write a `status_history` row and an
   audit event. Never `UPDATE ... SET status` ad hoc.
8. **Workflow.** `PLAN → BUILD → TEST → REVIEW → GATE → MERGE`. Never commit to `main`.
   Writers never self-approve. Reviews are recorded in `docs/decisions/reviews/`.
9. **No Production changes** without an explicit owner go-ahead recorded in the decision log.

## Layout (target)

```
apps/web        Next.js (App Router) — UI + versioned HTTP API (/api/v1)
apps/worker     Background jobs (pg-boss), outbox relay, scheduled tasks
packages/*      Domain modules of the modular monolith (see ARCHITECTURE.md §3)
db/migrations   Forward-only SQL migrations
docs/           Canonical documentation (source of truth for decisions)
brand/          Supplied brand assets (read-only) + token references
```

## Status reporting

Use the status format in `docs/product/DELIVERY-ROADMAP.md` §6.
