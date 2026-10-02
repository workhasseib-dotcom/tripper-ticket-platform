# Source-to-canonical mapping

Canonical entities come from contracts v1 (`../contracts/schemas/*.v1.yaml`). A mapping row is **verified**
only when it is backed by a real field in the field dictionary and reviewed by the owner (business meaning) and
the architect (contract fit). Rows below the "Domain mapping" heading are planned targets, not verified rows.

## Canonical targets

| Area | Canonical entities | First available in |
|---|---|---|
| Provenance | ExternalRecord (provider = source system, record_type, external_id, payload hash, import batch) | P3 |
| Customers | Customer, Organization (+ AgreementTerms), Traveller, ContactPoint, Consent | P2 |
| Catalog & supply | Location, Route, Product, ProductVariant, Rate, Supplier, SupplierRate, Driver, Vehicle | P2 |
| Bookings | Booking (`source_channel`), BookingItem (+ TransferDetail / TourDetail / StayDetail), ServiceSegment, BookingTraveller, ServiceCharge, Reservation | P2 (transfers), P9–P10 |
| CRM history | Lead, Inquiry, Task (FOLLOW_UP) | P8 (history kept as reference until then) |
| Money | Payment, Refund, CashCollection, opening balances (OpenItem), ExchangeRate | P6 |

## Planned domain mapping (to verify against samples)

| Source domain | Canonical | Key rule |
|---|---|---|
| S01 MASTER_BOOKINGS / S02–S05 / S07 bookings | Booking + BookingItem; ExternalRecord(provider = source system, external_id = external booking id) | identity = source system + external booking id (`identity-dedup-rules.md`) |
| S01 ARRIVALS / DEPARTURES | ServiceSegment per leg (TransferDetail) | a round trip is one booking with two legs only when the source links them explicitly; otherwise two bookings (no inference) |
| S01 TOURS / ACTIVITIES | BookingItem (tour / activity) + ServiceSegment | |
| S01 CLIENTS / S12 | Customer / Organization / ContactPoint | dedup candidates → review queue |
| S01 DRIVERS | Driver, Vehicle | identity documents → metadata only |
| S01 SUPPLIERS | Supplier, SupplierRate | |
| S01 CHANNELS | source-system registry (ExternalRecord.provider values) + `source_channel` kind | |
| S01 PAYMENTS / S09 | Payment, CashCollection, Refund | original currency kept; missing currency → quarantine |
| S01 REVENUE / S10 | reconciliation figures only (DERIVED / REPORTING_ONLY expected) | never imported as facts |
| S01 FOLLOW_UP | Task / Inquiry history | |
| S08 WordPress orders / forms | ExternalRecord(provider = `travelhub_wordpress`), Inquiry or Booking only when the record is not already present from an authoritative source | read-only source; never written back |

## Contract gaps found (for a contract change through `../contracts/CONVENTIONS.md` §14, owner approval)

| # | Gap | Proposed change (not applied) |
|---|---|---|
| G1 | Passport metadata: canonical has `requires_passport` / `requires_permit` on products and routes, and passport numbers only through `PassportSet`; there is no field for *passport_received* (per traveller) or *permit_status* (per segment/booking) | add `passport_received` (boolean, per BookingTraveller) and `permit_status` (state machine per ServiceSegment); never a number |
| G2 | Booking identity across sources relies on ExternalRecord; a uniqueness rule per tenant on (provider, record_type, external_id) is implied but not written in the database contract | add `UNIQUE (tenant_id, provider, record_type, external_id)` to `../contracts/database/conventions.v1.md` §5 |
| G3 | Original timestamp and source zone are not canonical fields | keep them in the import staging record (ExternalRecord payload, by hash) — no canonical change proposed |

## Field-level mapping

None yet — rows are added per source after its sample and field dictionary entries exist.
