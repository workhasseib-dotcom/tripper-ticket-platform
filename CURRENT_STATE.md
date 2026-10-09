# Current State

Updated: 2026-10-02

| Item | State |
|---|---|
| Phase | **P0 — contracts v1 drafted (owner go-ahead 2026-10-01: "موافق، ابدأ P0 Contracts")**; architecture package v1.9 (eight independent reviews + owner decisions incl. OD-04, OD-05, OD-20). Contracts v1 **approved by the owner** (2026-10-01, after independent money, security and consistency reviews). **P0 monorepo skeleton built** (2026-10-01; `docs/24` "P0 skeleton as built"); next: P0 infra proposal (needs provider/region) and P1 |
| Product code | Skeleton only — no product features. Contracts v1 in `docs/contracts/` (`validate.py` 14/14 PASS, 85/85 mutants killed). `pnpm verify` runs format, lint (module boundaries), typecheck, unit tests, build, contract validation, migrations + catalog conformance + adversarial RLS tests, secret scan |
| Repository | Local git repository `travel-os`; **REMOTE_SYNC_PENDING** — remote `hasseib/travel-os` (given 2026-10-01) not yet reachable from the Claude GitHub connection. Needs a **private** remote (OD-20 decided; owner to create it and give the account/org + repository name). Must not go into the public `travelhub` repository |
| Migration (P14) | Discovery baseline `fa21523` accepted; framework complete (sources S01–S12 with a frozen inventory schema, rules, stage-1 requests for S01 and S08, crosswalk templates) and a **synthetic migration harness** (`packages/migration-kit`, pipeline proof on fabricated data). **Data migration readiness 0 % — PROVISIONAL**: 8 sources business-known, 0 technically confirmed. data residency Germany/EU (OD-24 approved). Nothing read from or changed in Travel Hub |
| Partner connectivity (P14-J) | Corrections on base `1f8a568` applied: capability ≠ policy (tri-state capabilities per adapter, sourced policy rules as data), credential binding + scope (replaces "no shared credential"), read-only = no business-state mutation, reconciliation strategy selection + production-readiness checks, evidence classes, Intui mapping split A/B (B empty), IDEMPOTENT REPLAY test; independent-review fixes (secret-reference sharing, policy ties); **47 connector tests**. Intui pilot #1: G1 documentation capture **NOT COMPLETE** (blocked here, OD-25C); inquiries to Intui (docs + sandbox), OnWay, FindTransfers, World Transfer drafted as authorized non-binding inquiries (owner sends; World Transfer after OD-25A). Connector contract NOT FROZEN. No partner called |
| Universal intake (UOI-1 workstream) | Architecture on the shared canonical intake boundary (`docs/intake/`, 13 documents) and `packages/intake`: copy/paste, WhatsApp, e-mail (body/forward/PDF attachment), text PDF, CSV bulk and partner-API convergence built and tested on 23 synthetic fixture kinds (**525 tests**, incl. regressions for sixteen independent reviews, the owner hard invariants and the owner data-integrity gate; **review #16 BLOCK → owner decision: fail-closed card detection (FC-1 … FC-10, `DECISIONS.md`) — implemented; review #17 BLOCK** (card digits kept when a card span shares a line with a separately withheld chain, quadratic IBAN path, pax totals fabricated from ranges / capacity, contradicted measurements — retracted, NOT YET MEASURED); **owner decision 2026-10-03: baseline split — UOI-1 stays uncommitted (one bounded fix cycle, then one fresh review); P14-J baselines on its own**); scanned PDF and image **not implemented** (routing + port only), XLSX design only, AI off. Per-channel status in `docs/intake/UOI-1-ARCHITECTURE.md` §6. REAL DATA USED: NO. Owner decisions OD-26…OD-30 open; OD-31, OD-32, OD-33 decided (workstream ID UOI-1, roadmap numbering unchanged) |
| Databases / environments | Local development only: a private PostgreSQL 16 cluster created by `scripts/db-local.sh` (127.0.0.1:5544, separate from every other project; credentials generated into git-ignored `.local/`). No hosted environment, no cloud account |
| Production impact | None. Travel Hub Production untouched |
| Relationship to other projects | Independent of Travel Hub Production and of the Tripper Ticket platform (no shared code, data, credentials). OD-02 open |
| Next safe action | Owner reviews the package and answers the open decisions. **Before contracts/skeleton (P0):** all gating decisions taken (OD-04, OD-05, OD-20 decided 2026-10-01; OD-14 via OD-21(h); OD-21 fully decided); contracts v1 approved and the skeleton built (2026-10-01). **Next:** owner reviews the skeleton; P0 infra proposal once the provider/region is confirmed; then P1 (tenancy, identity, audit as the first vertical slices). Owner inputs still needed: private repository name (before the first push), domain name (before any hosted environment), cloud provider + exact EU region (before P0 infra). **Before P1:** OD-06, OD-19, OQ-OPS-1. **Before P2–P6:** OD-08, OD-09, OD-10, OD-11, OD-12, OD-13, OD-16, OD-17. **Before P13 (TripperTicket adapter):** OD-02. OD-01/03/07/15/18 as early as possible |
| After approval | Skeleton review → private remote (first push) → P0 infra → Phase 1 |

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
