# Data quality rules

Each rule yields **accept**, **quarantine** (kept aside with the reason, fixable and re-importable) or
**reject** (not importable). Every quarantined or rejected row appears in the dry-run report with its source
row reference.

| # | Rule | Outcome |
|---|---|---|
| Q1 | Required canonical field missing (e.g. service date, pax, currency on a priced row) | quarantine |
| Q2 | Currency missing or ambiguous | quarantine (`currency-rules.md`) |
| Q3 | Status value not in the crosswalk | quarantine (`status-crosswalk.md`) |
| Q4 | Time without a known source zone | quarantine (`timezone-rules.md`) |
| Q5 | Duplicate identity (same source + external id) with differing content | conflict list for review |
| Q6 | Duplicate candidate (similar customer/route/date/amount) | review queue, imported as separate records |
| Q7 | Money with more decimals than the currency allows, or non-numeric | reject |
| Q8 | Dates impossible (31 Feb), or outside the source's period | quarantine |
| Q9 | Pax not a whole number, or 0 on a priced service | quarantine |
| Q10 | Reference to a missing parent (payment for an unknown booking) | quarantine as orphan |
| Q11 | Merged cells, formulas or totals rows in sheets | skipped and listed (not data rows) |
| Q12 | Passport/ID number present in a field | value discarded at extraction; only `passport_received` kept |
| Q13 | Free-text field containing personal data | kept only as an encrypted note when approved; never in reports |
