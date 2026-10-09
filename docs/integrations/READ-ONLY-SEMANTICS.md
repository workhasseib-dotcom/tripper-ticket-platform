# Read-only semantics (P14-J J.5)

**READ_ONLY ≠ HTTP GET.** `MIGRATION_READONLY` means **no external business-state mutation**, whatever HTTP method a
partner uses. A partner may require `POST` for an order search (a read) and could expose a state change behind
`GET` (still a mutation).

Every operation has an `effect` (`OPERATIONS` in `packages/connectors/src/types.ts`):

| Effect | Operations |
|---|---|
| READ | order_list, booking_get, historical_export, reconciliation_export, price_read, availability_read, reseller_search |
| MUTATION | accept (confirm), decline, rates (price change), availability, service_areas, vehicle_classes, meeting_instructions, driver_assignment, vehicle_assignment, reseller_book (create), reseller_amend, reseller_cancel |

Disallowed on a read-only connection: creating, changing, confirming, declining or cancelling bookings; changing
prices or availability; assigning drivers or vehicles.

Enforcement (tested):
- a `MIGRATION_READ_ONLY` profile cannot even **list** a mutation (`addConnection` fails);
- the gateway blocks every MUTATION on a read-only connection **before** the adapter builds a request, so the
  method the adapter would use is irrelevant (test: an adapter that builds every call as `GET` still records
  nothing);
- reads are allowed whatever the method (test: the mock order search is a `POST`).

A read-only connection still needs the owner's separate approval before any real data is read (P14 rule: no real
personal data without an approved execution step).
