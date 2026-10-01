# 12 — Operations Architecture

Status: PROPOSED. Lifecycles: `23-STATE-MACHINES.md` §5–§6.

## 1. From booking to job

```
BookingItem (sold service) ─► ServiceSegment(s) (dated, executable parts)
     transfer: arrival leg, departure leg, inter-hotel leg
     tour/activity: one segment per service day
     stay: one `stay` segment from check-in to check-out date (requires_job = false); a rep
           welcome or hotel visit is a separate `rep_service` segment (requires_job = true)
ServiceSegment ─► OperationJob(s) (one per segment, or one per part when a group is split across vehicles;
                   created by the job generator on booking/segment events; optionally grouped in a Run)
OperationJob ─► Assignment(s) (driver, rep, guide, vehicle, supplier) ─► JobEvents from the field
```
- The **job generator** is idempotent per segment part (`UNIQUE (service_segment_id, part_no)`).
- Segment changes (time, flight, place, pax, room) update the job and **re-evaluate readiness**;
  if a job is already assigned/acknowledged, the change raises an issue and notifies the
  assignee per policy (no silent changes to someone's job).

## 2. Readiness (Rules Engine)

Deterministic rules per service type / segment kind / route, configured per tenant
(`rules.rule`), each with an effect: `BLOCK` (cannot dispatch), `WARN`, `REQUIRE_FIELD`,
`REQUIRE_APPROVAL`. Examples (owner-configurable, not hardcoded):

| Rule | Effect |
|---|---|
| Departure transfer requires room number by T-24h | REQUIRE_FIELD (→ BLOCK at cut-off) |
| Route flagged `requires_permit` requires passport data for all travellers | BLOCK |
| Arrival transfer requires flight number + flight date | BLOCK |
| Pax (incl. children/infants) ≤ vehicle capacity; child seats if children under policy age | BLOCK |
| Driver has no overlapping assignment incl. travel time between locations | BLOCK |
| Supplier reservation confirmed for supplier-fulfilled items | WARN → BLOCK at cut-off |
| Pickup point resolved to a location | WARN |
| Customer has a reachable contact point (and, for WhatsApp, channel opt-in) | WARN |

Rules produce `rules.violation.raised/cleared` events and feed the risk score. AI explains rule
results; it cannot override them (an override is a human action with permission + reason).

## 3. Operations Control Center (staff console)

- Views: **Today, Tomorrow, Arrivals, Departures, Tours, Transfers, Issues, Unassigned,
  Delayed, Pending confirmation** — saved, shareable views with filters (branch, time window,
  service type, supplier, driver, status, risk, source).
- Main grid: `TIME · CLIENT · SERVICE · ROUTE · FLIGHT · HOTEL · PAX · DRIVER · SUPPLIER ·
  STATUS · PAYMENT · ISSUE` — times shown in the place's local zone with the zone label.
- Live updates via SSE from job/assignment/issue/flight events; optimistic UI never
  overrides server state.
- Bulk actions (assign, notify, print manifests) execute typed actions per job, each validated
  and audited; partial failures reported per row.
- Keyboard-first: command palette, row navigation, quick assign, quick issue.
- Per-job timeline: all events (segment changes, assignments, field events, messages, issues,
  AI proposals) in one place.

## 4. Assignment

- Candidate drivers/vehicles are computed deterministically (availability, capacity,
  language, licence/permit, conflicts, travel time between consecutive jobs via maps estimate,
  supplier contracts); AI may rank and explain; the dispatcher (or an approved automation for
  own drivers) assigns.
- Supplier assignments use `OFFERED → ACCEPTED | DECLINED | EXPIRED` with a response deadline;
  declined or expired offers return the job to `UNASSIGNED` and raise risk. Until the supplier
  portal supports responses (P10), the dispatcher records the supplier's answer (received by
  phone/WhatsApp) on the supplier's behalf, with the source noted. Likewise a subcontracted job
  (or a resource without the app) is progressed by the dispatcher on its behalf
  (`ops.record_job_progress`, source and reason recorded), so it can reach `COMPLETED`.
- **Runs**: jobs executed together by one vehicle (shared airport shuttle across bookings, or
  one part of a large group split across vehicles — one job per part) are grouped in a Run; the
  driver works the run, each job keeps its own state and customer.
- Manifests (per driver / supplier / day) are versioned documents regenerated on change; the
  driver always sees the latest version.

## 5. Field app (PWA) for drivers, reps and guides

- Separate origin (`field.<domain>`), separate session type, mobile-first, installable.
- Shows **only assigned jobs** (database-enforced, `05` §4) with the minimum data the tenant's
  privacy policy allows (OD-12): customer name/name board, pickup, destination, local time,
  flight, pax, notes relevant to execution, contact method (direct number or masked/relay per
  policy).
- Actions: `ACKNOWLEDGE · START · ARRIVED · CLIENT PICKED UP · COMPLETE · NO SHOW · REPORT
  ISSUE · RECORD COLLECTED CASH`. Each is an idempotent command with a client-generated id.
- **Offline tolerance**: actions are queued locally, each with a per-device sequence number and
  device timestamp, and replayed in sequence when online (`UNIQUE (tenant, membership, device,
  device_seq)` makes replays idempotent; the device is taken from the enrolled field session, never
  from the request). An event that conflicts with the current job state (e.g. "picked up" for
  a job cancelled meanwhile) is **recorded as a job event marked conflicted and raises an Issue**
  — a real-world fact (pickup, cash collected) is never discarded.
- **Data on the device**: only the driver's jobs for a short window (e.g. today/tomorrow),
  encrypted at rest with a non-extractable key; wiped on logout, on session revocation (next
  contact) and after a TTL; an offline session may continue for a bounded grace period, after
  which the app requires re-authentication before showing customer data.
- Location sharing (optional, policy-controlled, time-boxed to active jobs only) — never
  continuous tracking of staff outside jobs.
- Name board rendering (customer name, tenant branding) on screen and as a printable document.

## 6. Flights

- `FlightWatch` created for arrival/departure segments with a flight number; polling cadence
  increases as the flight approaches; provider choice is OD-11.
- Changes produce `ops.flight.changed` → affected jobs re-evaluated → issue if the pickup window
  breaks → AI proposals (new pickup time, re-assignment, customer/driver message drafts).

## 7. Issues and incidents

- Issues: missing data, flight change, supplier decline, no-show, complaint, vehicle problem,
  payment problem — owner, SLA, severity, links to job/booking/customer; resolution required
  to close.
- Incidents (accident, injury, theft, security) are restricted, have their own access policy
  and escalation contacts, and are never visible to field users other than the reporter.

## 8. Supplier portal (first release read-only)

- Supplier users see only reservations/jobs assigned to their supplier: date, service, pax,
  pickup/hotel, special requirements, voucher.
- Later: accept/decline, availability, price updates (as proposals requiring tenant approval),
  voucher/invoice upload, settlement view.
- Never visible: other suppliers, selling prices (unless configured), customer contact data
  beyond what execution requires.

## 9. Customer travel portal

- Magic-link access per booking (no mandatory account), short-lived links, rotating, revocable,
  device-bound session after opening; optional account for repeat customers.
- My Trip: bookings, segments with local times, pickup information (once confirmed), driver
  details (when policy allows and close to service time), vouchers, invoices/receipts,
  messages, support requests, upsell offers (approved ones).
