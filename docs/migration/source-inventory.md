# Source inventory

The machine-readable inventory is [`inventory/sources.v1.yaml`](inventory/sources.v1.yaml), validated against the
**frozen schema** [`inventory/source-inventory.schema.json`](inventory/source-inventory.schema.json) (v2,
2026-10-02: data residency Germany/EU after OD-24; changes need a new schema version). This page explains it. "?" = unknown.

Two separate statuses per source (owner, 2026-10-02):

| Status | Values | Meaning |
|---|---|---|
| Business status | `BUSINESS_KNOWN` / `UNKNOWN` | the owner confirms the business uses this source family |
| Technical status | `UNCONFIRMED` / `TECHNICALLY_CONFIRMED` / `NOT_PRESENT` | confirmed for migration access only when all seven are known: **location, owner, record count, date range, export mechanism, entity ownership, quality assessment** |

No source is marked AUTHORITATIVE yet.

## Classifications

| Class | Meaning |
|---|---|
| `AUTHORITATIVE` | The system of record for the entity today; wins on conflict |
| `DERIVED` | Computed or copied from another source (formulas, pivots, summaries) |
| `REPORTING_ONLY` | Used for reports; never imported as facts |
| `DUPLICATE` | A copy of another source; used only to cross-check |
| `LEGACY` | No longer maintained; may hold history found nowhere else |
| `READ_ONLY_LEGACY_SOURCE` | A legacy system that is inventoried and read without any change (WordPress) |
| `UNKNOWN` | Not yet classified — the default |

A source can hold several entities with different classes (e.g. a workbook tab authoritative for arrivals
and derived for revenue). Classification is per **source × entity**, recorded in the coverage matrix.

## Candidate sources

| ID | Source | Business status | Technical status | Class | Priority / to confirm |
|---|---|---|---|---|---|
| S01 | Google Sheets operational workbook | BUSINESS_KNOWN | UNCONFIRMED | per domain (below) | **first** — stage 1: `stage1-request-S01.md` |
| S02 | Intui exports | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | export format, booking id field, timestamp zone, currency per row |
| S03 | OnWayTransfers exports | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | same as S02 |
| S04 | FindTransfers exports | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | same as S02 |
| S05 | World Transfer exports | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | same as S02 |
| S06 | Direct WhatsApp / manual booking records | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | whether a structured log exists or bookings live only in chats and S01 |
| S07 | B2B partner exports | BUSINESS_KNOWN | UNCONFIRMED | UNKNOWN | which partners, formats, partner booking ids |
| S08 | Travel Hub website / WordPress / WooCommerce | BUSINESS_KNOWN | UNCONFIRMED | **READ_ONLY_LEGACY_SOURCE** | second — stage 1: `stage1-request-S08.md` |
| S09 | Payment / revenue files | UNKNOWN | UNCONFIRMED | UNKNOWN | until inspected |
| S10 | Finance / accounting exports (if any) | UNKNOWN | UNCONFIRMED | UNKNOWN | until inspected (OD-08) |
| S11 | Local operational CSV/XLSX files | UNKNOWN | UNCONFIRMED | UNKNOWN | where they live, who maintains them, overlap with S01 |
| S12 | CRM / customer lists (if separate) | UNKNOWN | UNCONFIRMED | UNKNOWN | overlap with S01 CLIENTS and S08 customers |

## S01 — Google Sheets operational workbook: domains to inventory

Inventory each domain **where present**; each domain is classified **separately** — the workbook never gets one
label; none is assumed authoritative.

| Domain (tab) | Present? | Class (per entity) | Likely canonical target | Notes to verify |
|---|---|---|---|---|
| MASTER_BOOKINGS | ? | UNKNOWN | Booking, BookingItem | is it the system of record or a summary of ARRIVALS/DEPARTURES? |
| ARRIVALS | ? | UNKNOWN | BookingItem (transfer), ServiceSegment (arrival leg) | flight no., pickup time zone, round-trip link |
| DEPARTURES | ? | UNKNOWN | ServiceSegment (departure leg) | same booking id as the arrival leg? |
| TOURS | ? | UNKNOWN | BookingItem (tour) | |
| ACTIVITIES | ? | UNKNOWN | BookingItem (activity) | |
| CLIENTS | ? | UNKNOWN | Customer, Organization, ContactPoint | B2C vs B2B in one list? |
| DRIVERS | ? | UNKNOWN | Driver, Vehicle | passport/ID columns → metadata only |
| SUPPLIERS | ? | UNKNOWN | Supplier, SupplierRate | |
| CHANNELS | ? | UNKNOWN | source system registry (ExternalRecord.provider) | channel names ↔ S02–S05, S07 |
| PAYMENTS | ? | UNKNOWN | Payment, CashCollection | currency per row? |
| REVENUE | ? | UNKNOWN | reconciliation only (likely DERIVED / REPORTING_ONLY) | |
| FOLLOW_UP | ? | UNKNOWN | Task / Inquiry (CRM history) | |

## S08 — WordPress / WooCommerce (READ_ONLY_LEGACY_SOURCE)

Rules: **no install, no plugin, no modification, no write, no database change, no personal-data export.**
WordPress is not a Travel OS target.

Stage 1 collects **only**: schema/table presence, record counts, date ranges, status vocabulary, key names,
product/order types. **No** names, e-mails, phones, addresses, passport values or payment-reference values.
Preferred: a backup copy, or a database account with SELECT-only privileges.

Discovery must determine whether it contains, with counts and date ranges only:

| Question | How (read-only) | Answer |
|---|---|---|
| WooCommerce orders (legacy posts or HPOS tables), by status, currency, period | `wordpress-readonly-discovery.sql` §2–§4 | ? |
| Booking / inquiry records (booking or form plugins) | §1 (table inventory), §6 | ? |
| Customer records (WooCommerce customers, users by role) | §5 | ? |
| Payment references (payment method, transaction id present?) | §3 (meta keys and counts only) | ? |
| Transfer / tour requests (product types, order item meta keys) | §4 | ? |
| Form submissions (form-plugin tables) | §1, §6 | ? |
| Booking ids not present in any other source | after the redacted sample is approved: compare id sets, not personal data | ? |

Order of work: (1) counts and schema, (2) redacted sample of about 50 records per entity — only after the owner
approves, (3) any fuller export only after the mapping is reviewed.
