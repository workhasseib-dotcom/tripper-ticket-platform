# 11 — TripperTicket Adapter Boundary

Status: PROPOSED. **Blocked on owner decision OD-02 and on capability discovery.**

## 1. Position

TripperTicket is an **external system / booking source**, never the database architecture of
Travel OS. It is connected through one isolated, replaceable adapter in the Integration Hub.
Removing the adapter must not require any change to the canonical schema or other modules.

## 2. Owner decision required first (OD-02)

Per the owner's own context as of 2026-10-01 (work done for the owner in another project, **to
be confirmed in OD-02** — not verifiable from this repository), a separate project named
**Tripper Ticket** (B2B2C distribution, contracting, CRM, marketing and revenue system) exists as
an independent business with its own Phase 0. Before any design
work on this adapter, the owner must state:

1. Is the "TripperTicket" in this mission **that same platform**, or an unrelated third-party
   product? (Design and timing differ completely.)
2. If it is the same platform: per that context it has, as of 2026-10-01, **no application code
   and no API yet** (to be confirmed); this
   adapter can only be built after Tripper Ticket publishes a versioned API/webhook contract.
   Both products would then overlap in CRM and revenue functions — the owner must define which
   system is authoritative for which capability (e.g. Tripper Ticket for distribution and
   contracting; Travel OS for operations), to avoid two CRMs for the same customers.
3. Businesses stay separate either way: no shared database, credentials, code or customer
   data between Travel OS and Tripper Ticket; integration only through a documented contract
   and a data-processing agreement if personal data flows.

## 3. Capability discovery (before code)

Collect from the official documentation / provider:

| Question | Why it matters |
|---|---|
| Is there an API? Auth method? Sandbox? | Pull vs push design, test strategy |
| Webhooks for create/change/cancel? Signature method? Retry semantics? | Real-time intake, replay protection |
| Booking id stability; amendment model (same id + version vs new id) | Dedup and field ownership |
| Which fields: travellers, flights, hotel, pickup point, pax, price, currency, payment status, notes | Mapping and ownership |
| Time zone semantics of dates/times | Pickup correctness |
| Can Travel OS push status back (confirmed, driver assigned, completed, cancelled)? | Outbound capability |
| Rate limits, data retention, terms of use for personal data | Compliance and scheduling |

Until an official interface is confirmed: **structured import** (provider exports) and **e-mail
intake** of booking notifications. No scraping, no use of undocumented endpoints without
explicit owner approval.

## 4. Field ownership (default proposal, editable per tenant)

| Field group | Owner | Rationale |
|---|---|---|
| Provider booking id, provider status, provider created/updated timestamps | provider | Source facts |
| Service ordered, service date/time, pickup/drop-off as booked, flight as booked, pax as booked | provider | Booking source facts; changes trigger re-plan and a BookingChange |
| Lead traveller name as booked | provider | Source fact on the booking |
| Provider-supplied contact (phone, e-mail) | `append` (added as a contact point with source = provider; never replaces verified contact points) | Avoid overwriting verified contact data |
| Selling price / currency charged by the provider | provider | Commercial source fact; finance posts from it |
| Room number, refined pickup point, verified phone, special handling, internal notes | travel_os | Operational enrichment |
| Assignments, drivers, vehicles, suppliers, issues, communications, upsells, internal status, costs, margins | travel_os | Owned by Travel OS operations/finance |
| Cancellation | provider-initiated → state transition in Travel OS (never deletion); review + Issue when work is already assigned or inside cut-off (`23` §10.1) | Audit, fees, no silent driver dispatch |

Conflicts on `shared` fields go to the review queue (`10` §7).

## 5. Preserved per record

`external provider id` · `external booking id` · `last synced state` · `source payload hash` ·
`raw payload (encrypted) + versions` · `normalized record` · `sync status` · `sync errors` ·
`last sync timestamp` — all in `integ.external_record` / `external_record_version`.

## 6. Acceptance criteria for the adapter (when built)

- Replaying any webhook/import produces zero duplicate bookings, jobs, messages or payments.
- A provider change to a provider-owned field updates the canonical booking and triggers the
  expected events; a provider change to a Travel-OS-owned field never does.
- A provider cancellation is applied automatically only while no affected job is `ASSIGNED` or
  later and the dispatch cut-off has not passed; otherwise it goes to review with an ops Issue
  (`23` §10.1).
- Adapter removal leaves canonical data intact and readable.
- Contract tests run against recorded, anonymized fixtures in CI and against the sandbox (if
  any) nightly.
