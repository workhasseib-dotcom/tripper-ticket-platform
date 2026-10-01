# Current State

Updated: 2026-10-01

| Item | State |
|---|---|
| Phase | **P0 — architecture package v1.9 (after eight independent reviews + owner decisions of 2026-10-01, incl. OD-04 EU hosting and OD-05 stack), awaiting owner architecture review** |
| Product code | None (by design) |
| Repository | Local git repository `travel-os` (not yet pushed). Needs a **private** remote (OD-20 decided; owner to create it and give the account/org + repository name). Must not go into the public `travelhub` repository |
| Databases / environments | None created |
| Production impact | None. Travel Hub Production untouched |
| Relationship to other projects | Independent of Travel Hub Production and of the Tripper Ticket platform (no shared code, data, credentials). OD-02 open |
| Next safe action | Owner reviews the package and answers the open decisions. **Before contracts/skeleton (P0):** all gating decisions taken (OD-04, OD-05, OD-20 decided 2026-10-01; OD-14 via OD-21(h); OD-21 fully decided); waiting for the owner's go-ahead to start P0 contracts. Owner inputs still needed: private repository name (before the first push), domain name (before any hosted environment), cloud provider + exact EU region (before P0 infra). **Before P1:** OD-06, OD-19, OQ-OPS-1. **Before P2–P6:** OD-08, OD-09, OD-10, OD-11, OD-12, OD-13, OD-16, OD-17. **Before P13 (TripperTicket adapter):** OD-02. OD-01/03/07/15/18 as early as possible |
| After approval | Contracts v1 (OpenAPI, events, action registry, adapter interface) → monorepo skeleton + CI → Phase 1 |

## How to resume (any new session)

1. Read `CLAUDE.md`, this file, `DECISIONS.md`, `OPEN_QUESTIONS.md`.
2. Read `docs/00`–`docs/03`, `docs/23-STATE-MACHINES.md`, then the document for the area of work.
3. Never start implementation of a module whose architecture and contracts are not approved.

## P0 contracts backlog (from the reviews; to be specified with the contracts, not blocking the architecture)

- Recognition rule details: compare income and cost lines (not the deposit/receivable split);
  compute the target from current state (order-independent); an already-paid refund becomes a
  receivable if an item returns to `COMPLETED`.
- Fee destination when only one job of a multi-job segment is late-cancelled.
- Driver/run costs and reservation commitments vs item recognition (commitments as open items,
  not journal entries; not reversed by item corrections).
- Snapshot the company fee rule on the item at booking time, like the hotel policy.
- Hotel availability hold (approved by the owner): model the hold linked to the quote version,
  with an expiry, released when the quote is SUPERSEDED / DECLINED / EXPIRED, turned into a
  Reservation on acceptance + payment (`booking.reservation` then gets its `booking_item_id`).
- No-show fee on an item whose other legs were late-cancelled: the no-show fee covers only the
  legs that were not cancelled (no double charge).

