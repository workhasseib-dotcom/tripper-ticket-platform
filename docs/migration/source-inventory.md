# Source inventory

**Nothing here is confirmed yet.** Each source is a *candidate* given by the owner (2026-10-02) until its
existence, owner, volume and export method are confirmed. "?" = unknown.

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

| ID | Source | Kind | Class (provisional) | To confirm |
|---|---|---|---|---|
| S01 | Google Sheets operational workbook | spreadsheet | UNKNOWN | which workbook(s), tabs, owners, since when |
| S02 | Intui exports | channel export | UNKNOWN | export format, booking id field, timestamp zone, currency per row |
| S03 | OnWayTransfers exports | channel export | UNKNOWN | same as S02 |
| S04 | FindTransfers exports | channel export | UNKNOWN | same as S02 |
| S05 | World Transfer exports | channel export | UNKNOWN | same as S02 |
| S06 | Direct WhatsApp / manual booking records | messages / manual log | UNKNOWN | whether a structured log exists or bookings live only in chats and S01 |
| S07 | B2B partner exports | partner files | UNKNOWN | which partners, formats, partner booking ids |
| S08 | Travel Hub website / WooCommerce | **READ_ONLY_LEGACY_SOURCE** | READ_ONLY_LEGACY_SOURCE | see below |
| S09 | Payment / revenue files | files | UNKNOWN | payment provider statements, bank, cash books; currency handling |
| S10 | Finance / accounting exports (if any) | accounting | UNKNOWN | system name, what history (OD-08) |
| S11 | Local operational CSV/XLSX files | files | UNKNOWN | where they live, who maintains them, overlap with S01 |
| S12 | CRM / customer lists (if separate) | list / tool | UNKNOWN | overlap with S01 CLIENTS and S08 customers |

## S01 — Google Sheets operational workbook: domains to inventory

Inventory each domain **where present**; none is assumed authoritative.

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
