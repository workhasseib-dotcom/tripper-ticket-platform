# Current State

Updated: 2026-10-01

| Item | State |
|---|---|
| Phase | **P0 — contracts v1 drafted (owner go-ahead 2026-10-01: "موافق، ابدأ P0 Contracts")**; architecture package v1.9 (eight independent reviews + owner decisions incl. OD-04, OD-05, OD-20). Contracts v1 **revision 3** after two rounds of three independent reviews (round 1: all FAIL; round 2: consistency PASS, security and money with remaining majors — all addressed); next: final re-review, then owner review |
| Product code | None (by design). Contracts v1 in `docs/contracts/` (specifications + validation tooling; `python docs/contracts/tools/validate.py` → 14/14 PASS, 82/82 mutants killed) |
| Repository | Local git repository `travel-os` (not yet pushed). Needs a **private** remote (OD-20 decided; owner to create it and give the account/org + repository name). Must not go into the public `travelhub` repository |
| Databases / environments | None created |
| Production impact | None. Travel Hub Production untouched |
| Relationship to other projects | Independent of Travel Hub Production and of the Tripper Ticket platform (no shared code, data, credentials). OD-02 open |
| Next safe action | Owner reviews the package and answers the open decisions. **Before contracts/skeleton (P0):** all gating decisions taken (OD-04, OD-05, OD-20 decided 2026-10-01; OD-14 via OD-21(h); OD-21 fully decided); P0 contracts started on the owner's go-ahead (2026-10-01); next: independent review of contracts v1 → owner review → monorepo skeleton. Owner inputs still needed: private repository name (before the first push), domain name (before any hosted environment), cloud provider + exact EU region (before P0 infra). **Before P1:** OD-06, OD-19, OQ-OPS-1. **Before P2–P6:** OD-08, OD-09, OD-10, OD-11, OD-12, OD-13, OD-16, OD-17. **Before P13 (TripperTicket adapter):** OD-02. OD-01/03/07/15/18 as early as possible |
| After approval | Contracts v1 approval → monorepo skeleton + CI (P0) → Phase 1 |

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
