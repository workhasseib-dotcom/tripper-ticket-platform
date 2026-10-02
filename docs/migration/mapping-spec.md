# Mapping specification (step 2)

Source fields → canonical Travel OS fields (`../contracts/schemas/*.v1.yaml`). Filled per source after
discovery; one row per source field. Rows are reviewed by the owner (business meaning) and the architect
(contract fit) before any dry run.

## Target entities in scope

| Area | Canonical entities (contracts v1) | First available in |
|---|---|---|
| Customers | Customer, Organization (B2B partner + AgreementTerms), Traveller, ContactPoint, Consent | P2 |
| Catalog & supply | Location, Route, Product, ProductVariant, Rate, Supplier, SupplierRate, Driver, Vehicle, ResourceRate | P2 |
| Bookings | Booking, BookingItem (+ TransferDetail / TourDetail / StayDetail), ServiceSegment, BookingTraveller, ServiceCharge, Reservation | P2 (transfers), P9–P10 (tours, stays) |
| Operations | Job, Assignment, Manifest (history: read-only reference) | P4 |
| Money | Payment, Refund, CashCollection, opening balances (OpenItem), ExchangeRate | P6 |
| Origin | ExternalRecord (source, source id, import batch) on every imported record | P3 |

## Transformation rules (apply to every source)

| Concern | Rule |
|---|---|
| Money | Amount → integer minor units + ISO currency (`EGP 1,250.50` → `125050`, `EGP`); a row without a currency is rejected, never defaulted silently |
| Dates and times | Local date + local time + IANA zone (`Africa/Cairo` unless the source says otherwise); instants are derived, never stored as the fact (ADR-0020) |
| Phones / e-mails | Normalized (E.164, lower-case e-mail) into ContactPoints; consent recorded only where the source proves it |
| Statuses | Mapped to the state machines in `../23-STATE-MACHINES.md`; an unmappable status is a reject, not a guess |
| Identity | Source key kept on ExternalRecord; duplicates go to the dedup review queue (exact + candidate), never auto-merged |
| Missing values | Required canonical field missing → reject with reason; optional → empty, never invented |
| Passports | Imported only if the owner approves (OD-16) and only into the encrypted passport fields |

## Field mapping (one table per source)

### S? — name → entity

| Source field | Example (anonymized) | Canonical field | Transformation | Reject when | Notes |
|---|---|---|---|---|---|
| | | | | | |
