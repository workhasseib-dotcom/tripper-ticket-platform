# Coverage matrix

One row per **source × entity** once the source is confirmed. Until then one row per source, all UNKNOWN.
Updated whenever an owner answer, a count or a sample arrives. "?" = unknown.

| Source | Entity | Available? | Owner | Record count | Date range | Authoritative? (class) | Export method | PII? | Mapped? | Blocker? |
|---|---|---|---|---|---|---|---|---|---|---|
| S01 Google Sheets workbook | MASTER_BOOKINGS, ARRIVALS, DEPARTURES, TOURS, ACTIVITIES, CLIENTS, DRIVERS, SUPPLIERS, CHANNELS, PAYMENTS, REVENUE, FOLLOW_UP | ? | ? | ? | ? | UNKNOWN | ? (sheet download as XLSX/CSV) | likely yes | no | B1, B2 |
| S02 Intui exports | bookings | ? | ? | ? | ? | UNKNOWN | ? | likely yes | no | B1, B3 |
| S03 OnWayTransfers exports | bookings | ? | ? | ? | ? | UNKNOWN | ? | likely yes | no | B1, B3 |
| S04 FindTransfers exports | bookings | ? | ? | ? | ? | UNKNOWN | ? | likely yes | no | B1, B3 |
| S05 World Transfer exports | bookings | ? | ? | ? | ? | UNKNOWN | ? | likely yes | no | B1, B3 |
| S06 WhatsApp / manual bookings | bookings | ? | ? | ? | ? | UNKNOWN | ? | yes | no | B1 |
| S07 B2B partner exports | bookings, partners | ? | ? | ? | ? | UNKNOWN | ? | likely yes | no | B1, B3 |
| S08 WordPress / WooCommerce | orders, inquiries, customers, forms, payment refs | ? | ? | ? | ? | READ_ONLY_LEGACY_SOURCE | read-only SQL (counts/schema) → redacted sample | yes | no | B4 |
| S09 Payment / revenue files | payments, revenue | ? | ? | ? | ? | UNKNOWN | ? | possibly | no | B1, B5 |
| S10 Finance / accounting exports | invoices, receivables, payables | ? | ? | ? | ? | UNKNOWN | ? | possibly | no | B1, B5 |
| S11 Local CSV/XLSX files | ? | ? | ? | ? | ? | UNKNOWN | file copy | ? | no | B1 |
| S12 CRM / customer lists | customers, leads | ? | ? | ? | ? | UNKNOWN | ? | yes | no | B1 |

Blockers referenced: see `progress.md` ("Blockers").
