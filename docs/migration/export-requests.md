# Export requests

One request per source, approved by the owner before it is sent. Stage 1 is always **structure and counts**
(no personal data); stage 2 a **redacted sample** (~50 rows per table/tab); stage 3 the full export, only after
the mapping is reviewed. Transfer through the approved encrypted channel only — never e-mail attachments or
WhatsApp. Never included: passwords, API keys, card numbers, passport numbers.

| Source | Stage 1 — structure and counts | Stage 2 — redacted sample | Approved | Sent | Received |
|---|---|---|---|---|---|
| S01 Google Sheets | list of workbooks and tabs; per tab: header row, row count, first/last date, formulas present? | 50 rows per tab, P1 replaced, P2 removed | no | no | no |
| S02 Intui | export format and field list; row count; date range; timestamp zone; currency per row? | 50 rows redacted | no | no | no |
| S03 OnWayTransfers | same as S02 | same | no | no | no |
| S04 FindTransfers | same as S02 | same | no | no | no |
| S05 World Transfer | same as S02 | same | no | no | no |
| S06 WhatsApp / manual | does a structured log exist? where? counts | only if a structured log exists | no | no | no |
| S07 B2B partners | partners list (names of companies, not people), formats, counts | 50 rows per partner redacted | no | no | no |
| S08 WordPress / WooCommerce | `wordpress-readonly-discovery.sql` result sets (counts, schema, key names) | after stage 1 review: 50 orders/forms with P1 replaced, P2 removed | no | no | no |
| S09 Payment / revenue files | file list, columns, counts, periods, currencies | 50 rows redacted | no | no | no |
| S10 Finance / accounting | system name, available reports, periods | report headers + totals only | no | no | no |
| S11 Local CSV/XLSX | file list with owner, purpose, columns, counts | 50 rows redacted | no | no | no |
| S12 CRM / customer lists | tool/list name, columns, counts | 50 rows redacted | no | no | no |

## Request text (per source)

> Travel OS migration discovery — source S__ (name). Approved by Mostafa Hasseib on ____.
> Please export **read-only** (no change to the source). Stage __ only: ______.
> Format CSV/XLSX, one file per table/tab, header row included, UTF-8; dates exactly as stored.
> Do not include passwords, keys, card numbers or passport numbers. Send through: ______ (approved channel).
