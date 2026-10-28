# Current State

Updated: 2026-10-17

> **M1-B (candidate, local commit only):** first-party sessions, Argon2id passwords, TOTP MFA, IAM permission enforcement, authenticated request context and security audit are implemented on `feat/m1b-auth-iam-enforcement` (migration `0005_m1b_auth_iam`, package `@travel-os/auth`, `/auth` API surface). Review of `647c266` and then of `7645cfe` returned CHANGES_REQUIRED; the third commit (migration `0007`: entity-bound admin targets, target-session-scoped revocation, credential compare-and-set at issuance) answers the second review. Earlier: the security corrective (migration `0006`, role `app_auth`, proof-bound auth functions, deny-by-default guard, resolver-based OWN/ASSIGNED, origin policy) is a second local commit awaiting second independent review. Not pushed, not merged, not deployed. M1-C and HCI have not started.

Repository unification and the PostgreSQL 16 acceptance gate are complete. Canonical `main` is `aa2b32882ccc25efb85e39781767dfdf1819b184` in the private repository `workhasseib-dotcom/tripper-ticket-platform`; the canonical local path is `D:\tripper-ticket-platform`. Phase 0 and Travel OS histories remain preserved under namespaced archive refs. UOI-1 remains isolated after an independent `PARTIAL_PORT` verdict, and OS4 remains isolated with a `HOLD` verdict. The unborn legacy snapshot is preserved at `D:\tripper-ticket-platform-legacy-unborn-20261016`. M1-A core tenancy engineering is authorized on `feat/m1a-core-tenancy-foundation`; HCI remains on hold.

| Item | State |
|---|---|
| Phase | **M1-A — core tenancy corrective candidate** on `feat/m1a-core-tenancy-foundation`. The independent review found three database-boundary issues; the authorized corrective pass adds forward-only migration `0004_m1a_review_fixes` and regression proofs. Acceptance remains pending. |
| Product code | M1-A database/domain foundation only: canonical tenant and business entity, identity membership and RBAC relationships, versioned policy registry, append-only audit and transactional outbox. No sessions, TOTP, pg-boss runtime, HCI or business modules. Contracts v1 validation remains 14/14 with 85/85 mutants killed. |
| Repository | Private canonical repository `workhasseib-dotcom/tripper-ticket-platform`; default branch `main`; canonical local path `D:\tripper-ticket-platform`. |
| Migration (P14) | Discovery baseline `fa21523` accepted; framework complete (sources S01–S12 with a frozen inventory schema, rules, stage-1 requests for S01 and S08, crosswalk templates) and a **synthetic migration harness** (`packages/migration-kit`, pipeline proof on fabricated data). **Data migration readiness 0 % — PROVISIONAL**: 8 sources business-known, 0 technically confirmed. data residency Germany/EU (OD-24 approved). Nothing read from or changed in Travel Hub |
| Partner connectivity (P14-J) | Corrections on base `1f8a568` applied: capability ≠ policy (tri-state capabilities per adapter, sourced policy rules as data), credential binding + scope (replaces "no shared credential"), read-only = no business-state mutation, reconciliation strategy selection + production-readiness checks, evidence classes, Intui mapping split A/B (B empty), IDEMPOTENT REPLAY test; independent-review fixes (secret-reference sharing, policy ties); **47 connector tests**. Intui pilot #1: G1 documentation capture **NOT COMPLETE** (blocked here, OD-25C); inquiries to Intui (docs + sandbox), OnWay, FindTransfers, World Transfer drafted as authorized non-binding inquiries (owner sends; World Transfer after OD-25A). Connector contract NOT FROZEN. No partner called |
| Databases / environments | Local development/testing only. M1-A is verified against an isolated PostgreSQL 16.15 cluster with synthetic fixtures. No hosted environment, production database or customer data. |
| Public landing page | `apps/landing` (branch `landing/phase1-site`): static site built and tested locally (build tests, Chromium QA at four widths, axe 0 violations, form-handler checks in the unused `form` mode, `.htaccess` on Apache 2.4). **Not deployed**; no verification against `tripperticket.com` yet. Temporary brand tokens (OQ-LP-1). See `apps/landing/README.md` and `DEPLOY.md`. |
| Production impact | None. Travel Hub Production untouched |
| Relationship to other projects | Independent of Travel Hub Production and of the Tripper Ticket platform (no shared code, data, credentials). OD-02 open |
| Next safe action | Review the frozen M1-A corrective candidate. Do not begin authentication sessions, TOTP, pg-boss runtime integration, HCI or another M1 slice until that review is accepted. |
| After approval | Owner decides whether to merge M1-A; later M1 slices remain separately gated. |

## How to resume (any new session)

1. Read `CLAUDE.md`, this file, `DECISIONS.md`, `OPEN_QUESTIONS.md`.
2. Read `docs/00`–`docs/03`, `docs/23-STATE-MACHINES.md`, then the document for the area of work.
3. Never start implementation of a module whose architecture and contracts are not approved.

## P0 contracts backlog — closed in contracts v1

All six items are specified in `docs/contracts/finance/posting-rules.v1.md` (table at its top) with
executable vectors: recognition rule details (§4, §5), one late-cancelled job of a multi-job
segment (§7), execution costs and commitments vs recognition (§8, §9), company-fee snapshot
(§6.3), hotel availability hold (`23` §8a), no-show charge only on legs not cancelled (§5.3, §6.2).
New decisions raised: OQ-CON-1 … OQ-CON-9 and accountant points under OD-08. Revision 2 also tightened `23` §10: unauthenticated channels never auto-commit bookings (09 §6).
