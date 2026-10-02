# Travel Hub Partner API v1 — DESIGN ONLY

Status: **design proposal (v0.1) — no endpoint is implemented or exposed.** Priority (OD-25E): **P1 after the current
Transfer go-live is stabilized**; until then contract design only. Before implementation the design is validated
against (1) Intui supplier requirements, (2) OnWay reseller requirements and (3) Travel Hub B2B requirements. It is an **external facade**: it never exposes
internal domain APIs or tables, and it is served on the contracts' partner surface (`/partner/v1`, one API client
bound to one tenant and one integration, `../contracts/CONVENTIONS.md` §1).

## Who uses it

Marketplaces, travel agencies, hotels and tour operators that want to sell or book Travel Hub transfers directly,
instead of Travel Hub connecting to each of them. The same facade later serves any Travel OS tenant.

## Capabilities

| # | Capability | Method and path (proposal) | Notes |
|---|---|---|---|
| 1 | Location / service-area discovery | `GET /partner/v1/service-areas`, `GET /partner/v1/locations?query=` | airports, ports, hotels, zones the tenant serves |
| 2 | Availability | `POST /partner/v1/availability` (search: pickup, dropoff, local date/time, pax) | returns vehicle classes available |
| 3 | Quote / rate | `POST /partner/v1/quotes` → quote id with expiry | price in the partner's contracted currency; net or gross per agreement |
| 4 | Create booking | `POST /partner/v1/bookings` (quote id, legs, passengers, flight) | `Idempotency-Key` required; round trip = one booking, two legs |
| 5 | Get booking | `GET /partner/v1/bookings/{partner_reference}` | only the partner's own bookings; others answer 404 |
| 6 | Amend booking | `POST /partner/v1/bookings/{ref}/amend` | `If-Match` (version); may return `REQUESTED` if acceptance is manual |
| 7 | Cancel booking | `POST /partner/v1/bookings/{ref}/cancel` | returns the cancellation charge per the agreed policy |
| 8 | Confirm / decline | (Travel Hub → partner) status events; partner never confirms on Travel Hub's behalf | |
| 9 | Driver / vehicle details | `GET /partner/v1/bookings/{ref}/assignment` + event | only from a cut-off before service; no driver personal data beyond what the agreement allows |
| 10 | Meeting instructions | part of booking and assignment | |
| 11 | Booking status | `GET /partner/v1/bookings/{ref}/status` | canonical statuses |
| 12 | Webhook events | partner-registered endpoint; events `booking.confirmed`, `booking.declined`, `booking.amended`, `booking.cancelled`, `assignment.updated`, `service.completed`, `service.no_show` | signed (below) |

## Contract rules

- Commands are POST with `Idempotency-Key`; amendments use `If-Match`; errors are RFC 9457 problems with the closed
  code list; money is integer minor units + currency; travel times are local date + time + IANA zone
  (`../contracts/CONVENTIONS.md` §4–§8).
- The partner identifies bookings by its own `partner_reference` (unique per tenant and partner) and receives the
  Travel Hub booking reference.
- Requests become **intake items** of the Integration Hub (the existing `partner.*` queries already model
  `booking-requests`); acceptance follows the tenant's rules (automatic or staff review).

## Security

API key or OAuth 2.0 client credentials per partner and tenant; keys hashed at rest and shown once; rotation with
two active keys; optional IP allow-list; per-partner rate limits (`429 rate_limited` + `Retry-After`); outbound
webhooks signed with HMAC-SHA256 over timestamp + body, ±5 minutes window, event id for replay protection; full
audit of every call; tenant isolation by the API client binding (`CONNECTOR-SECURITY.md`).

## Open points (owner)

Which partners would use it first; acceptance policy (instant vs staff review); pricing per partner (net vs gross,
currency); cancellation policy per agreement; whether driver details are shared and when.
