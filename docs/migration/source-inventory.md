# Source inventory (discovery, step 1)

One section per data source that Travel Hub Egypt uses **outside WordPress**. Nothing below is assumed:
every row marked "?" is filled from the owner's answers or from a sample export. Candidate sources are listed
only so that none is forgotten; strike the ones that do not exist.

## Candidate sources to confirm

| # | Candidate | Exists? | Owner (person/role) | Notes |
|---|---|---|---|---|
| S1 | Google Sheets used in operations (`20` §1) — bookings, transfers, daily job lists | ? | ? | which sheets, tabs, since when |
| S2 | Customer / agent lists (B2B partners, direct customers) | ? | ? | |
| S3 | Supplier lists and contracted rates (hotels, transport companies, guides, activity providers) | ? | ? | |
| S4 | Drivers, representatives, vehicles | ? | ? | |
| S5 | Selling price lists (transfers, excursions, packages) | ? | ? | |
| S6 | Payments: payment provider exports, bank statements, cash books | ? | ? | |
| S7 | Accounting system or files (invoices, receivables, payables) | ? | ? | OD-08 decides how much history |
| S8 | Booking e-mails / provider booking notifications | ? | ? | also feeds intake (P3) |
| S9 | WhatsApp business chats with customers, drivers, suppliers | ? | ? | usually not migrated as data; templates and contacts only |
| S10 | Any other internal tool or app | ? | ? | |

## Per source (copy this block for each confirmed source)

### S? — name

| Question | Answer |
|---|---|
| What it holds (entities) | ? |
| Where it lives (tool, file, account) and who owns it | ? |
| Period covered (from – to) and how often it changes | ? |
| Volume (rows / records per entity) | ? |
| Is it the system of record today, or a copy? | ? |
| Columns / fields (header row or field list) | ? |
| Identifiers used (booking no., customer code, phone as key, …) | ? |
| Money: currency per row? amounts with decimals? VAT/fees? | ? |
| Dates/times: local Cairo time? format? flight times? | ? |
| Personal data present (names, phones, e-mails, passports) | ? |
| Known quality problems (duplicates, free-text, merged cells, missing values) | ? |
| Read-only export method (CSV/XLSX download, API, report) | ? |
| Sample export received (anonymized) | not yet |
| Maps to (Travel OS entities) | see `mapping-spec.md` |
