# Delivery Roadmap

Each gate closes only when its Definition of Done is met and an independent reviewer
records PASS in `docs/decisions/reviews/`. Durations are estimates, not commitments.

## 1. Gates (plan counter denominator = 14)

| Gate | Name | Content |
|---|---|---|
| G0 | Initialization | Repo, safe ignores, docs architecture, brand assets imported + manifest |
| G1 | Architecture Gate | 18 docs + STATE-MACHINES reviewed; OD-02…OD-08 answered or safe default accepted |
| G2 | Security Gate | SECURITY-MODEL §7 checklist incl. OD-01, OD-09, OD-13 |
| G3 | Platform foundation (Batch 1) | Monorepo, CI, `core` (Money, ids, errors, state machine, outbox, audit), `db` (migrations, RLS helper), worker skeleton, files, observability baseline |
| G4 | Auth / RBAC | Users, sessions, MFA, memberships, roles/permissions, RLS negative tests, admin UI, audit viewer |
| G5 | CRM core + Partner CRM + follow-ups | Customers, contacts & consent, opportunities, partners, agreements, tasks/follow-ups, conversations, Today view |
| G6 | Hotel master + contracting | Hotels, contracts, rates, stop-sales, expiry jobs |
| G7 | RFQ + offer verification + quote/booking | Full hotel request → voucher flow |
| G8 | Marketing strategy + campaigns | Markets, personas, briefs, campaigns, spend |
| G9 | Content + lead capture + attribution | Content factory, creative library, tracking, leads, snapshots |
| G10 | Executive dashboard | KPIs, sections, reconciliation tests |
| G11 | MVP 1 release gate | E2E suites, failure E2E, security review, backup/restore drill, UAT sign-off, staging soak |
| G12 | MVP 2 | Affiliates, corporate/MICE, lifecycle, landing pages, messaging adapters, finance workflows |
| G13 | MVP 3 | Paid media, advanced attribution, competitor intel, AI assistant, automation |

## 2. Batch 1 (after G1 + G2 pass) — exact contents

1. `pnpm` workspace + Turborepo; `apps/web`, `apps/worker`, `packages/{core,db,config,ui}`.
2. TypeScript strict, ESLint with module-boundary rules, Prettier, commit hooks
   (gitleaks, lint-staged).
3. CI: install → typecheck → lint → unit → integration (Postgres 16 Testcontainers) →
   secret scan → dependency audit → build.
4. `core`: `Money` (bigint + currency, exponent table, bp math, rounding modes, no
   floats — property tests), UUIDv7, `Result`/error types, clock abstraction, state
   machine helper with transition history, outbox writer, idempotency store, audit writer.
5. `db`: migration runner (forward-only, checksummed), roles (`tt_owner`, `tt_app`,
   `tt_worker`, `tt_reporting`, `tt_auth` — runtime roles without BYPASSRLS; plus
   `tt_definer` NOLOGIN BYPASSRLS owning only the definer functions), `business_entity`, reference tables (currency,
   country, language), RLS helper + first negative test.
6. `apps/web`: health/readiness endpoints, security headers, request-ID middleware,
   structured logging with redaction; brand tokens wired to the supplied SVGs.
7. `apps/worker`: pg-boss bootstrap, outbox relay, dead-letter handling, job-idempotency.
8. Docker Compose for local Postgres + MinIO; `.env.example`; runbook for local setup.

## 3. Indicative sequence

G0–G2: documentation and decisions → G3–G4: ~2–3 weeks → G5–G7: ~4–6 weeks →
G8–G10: ~4–5 weeks → G11: ~2 weeks hardening/UAT. MVP 2 and 3 are planned after MVP 1
usage data.

## 4. Branching

`main` (protected, release-ready) ← `integration` (optional during MVP 1) ← feature
branches `feat/<gate>-<topic>`, `docs/...`, `fix/...`. Squash or merge commits per
reviewer preference; tags `mvp1-rc.N`, `v1.0.0`.

## 5. Environments

local → CI → staging (production-like, synthetic data only) → production (owner
go-ahead only). No production customer data in staging.

## 6. Status report format

```
عداد الخطة: <closed gates>/14
الوضع الحالي: <exact phase>
Overall completion: <%>   (weighted: gates closed + in-gate progress)
Architecture: <%>  Backend: <%>  Frontend: <%>  Marketing OS: <%>  Security: <%>

DONE / IN REVIEW / BUILDING / BLOCKED / OWNER DECISIONS / NEXT GATE
```

Percentages are counted against DEFINITION-OF-DONE, not against lines of code.
