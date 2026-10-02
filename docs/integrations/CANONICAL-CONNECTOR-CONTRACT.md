# Canonical connector contract (DRAFT v1 — proposal)

Status: **DIRECTIONALLY_APPROVED, NOT_FROZEN** (owner, 2026-10-02, OD-25D). Not expanded speculatively. Frozen as v1 only
after (1) the documented Intui field mapping and (2) one second, materially different partner mapping — so it never
becomes an Intui-specific contract. Becomes part of contracts through `../contracts/CONVENTIONS.md` §14.
Machine-readable: [`connector-event.v1.draft.schema.json`](connector-event.v1.draft.schema.json). Implemented in
the mock lab (`packages/connectors`).

## Relation to approved contracts

- Inbound adapters keep the approved `ProviderAdapter` v1 shape (`../contracts/adapters/provider-adapter.v1.ts`:
  pure `verifyWebhook`, `parse`, `externalId`, `normalize`; the hub owns I/O, credentials, idempotency).
- The connector event sits **between** the adapter and Intake: it carries what every partner can express —
  tenant, partner, connection, external booking and leg ids, legs, times with source zone, passengers, vehicle
  class, flight, room metadata, extras, original amount and currency, raw and canonical status, cancellation
  policy, assignment, provenance. Intake turns it into the approved `canonical-booking-draft` and then a Booking.
- Outbound distribution (rates, availability, acceptance, driver details) is a **new** interface,
  `DistributionAdapter` (draft), because v1 only covers `push` of status/cancel/driver details.

## Rules

1. **No partner-only fields in the contract.** A field enters only if most partners can express it; anything else is
   kept in `partner_metadata`, which the domain never reads.
2. **Identity:** `(tenant_id, partner_id, external_booking_id)` for bookings and `(… , external_leg_id)` for legs —
   per tenant, never global (G2). Round trip = one booking with two legs.
3. **Idempotency:** every inbound write carries `event_id` (partner event/request id, or the body hash). The gateway
   stores `(tenant_id, partner_id, connection_id, event_id)`; a replay is acknowledged and ignored; the same
   `event_id` with a different body is quarantined. `version` orders amendments; an older version is ignored.
4. **Status:** `partner_status_raw` is always kept; `canonical_status` comes from a per-adapter crosswalk; an
   unknown value is quarantined.
5. **Time:** `source_timezone` per partner field (IANA, UTC or offset in value); unknown → quarantine; travel times
   end as local date + time + IANA zone of the service place.
6. **Money:** original amount and currency kept; missing/ambiguous currency → quarantine; `basis` says whether the
   amount is net to the supplier or gross to the customer (UNKNOWN until documented).
7. **Personal data:** contact values and room numbers stay in the gateway's protected store and are referenced;
   passport numbers are never carried.
8. **Modes:** `MIGRATION_READ_ONLY` connections never write to the partner; `LIVE` connections write only after
   gate G7 and with the specific action authorized.

## Field coverage (inbound)

| Field | Required | Note |
|---|---|---|
| tenant_id, partner_id, connection_id, connection_mode | yes | set by the gateway from the verified connection, never from the payload |
| event_id, event_type, version | yes | idempotency and ordering |
| booking_direction | yes | INBOUND_SUPPLIER / OUTBOUND_DISTRIBUTION / RESALE |
| external_booking_id, legs[].external_leg_id | yes | identity |
| service_type, legs[].kind, pickup, dropoff | yes (legs) | |
| service_datetime (original, source_timezone, local, zone, instant) | yes | |
| passengers (adults, children, infants, lead name, contact_ref) | adults required | |
| vehicle_class, flight, room (metadata), extras | optional | |
| price (original_amount, original_currency, amount_minor, currency, basis) | optional | |
| partner_status_raw, canonical_status | yes | |
| cancellation_policy | optional | liability UNKNOWN until documented |
| assignment (driver_ref, vehicle_ref, meeting_instructions) | optional | outbound for marketplaces that accept it |
| partner_metadata | optional | opaque |
| provenance (adapter, versions, received_at, payload_hash, channel, signature_verified) | yes | |
