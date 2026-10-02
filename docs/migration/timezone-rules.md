# Timezone rules

Correction (owner, 2026-10-02): timestamps are **not** assumed to be Cairo time.

For every time-bearing field the field dictionary records:

| Column | Meaning |
|---|---|
| `SOURCE_TIMEZONE` | the zone the source uses for that field: an IANA name (`Africa/Cairo`, `Europe/Berlin`), `UTC`, or `UNKNOWN` |
| `ORIGINAL_TIMESTAMP` | the value exactly as exported (string), kept in the import staging record |
| `NORMALIZED_TIMESTAMP` | the derived value Travel OS stores (below) |

Rules:

1. **Travel facts** (pickup, flight, tour start) are stored as local date + local time + IANA zone of the
   **place where the service happens** (ADR-0020). `Africa/Cairo` is used only when the source is known to
   record local Egyptian time for that field.
2. **Record timestamps** (created, paid, modified) are stored as instants: a value with an explicit offset or
   `Z` is read as such; a value without one is read in `SOURCE_TIMEZONE`; if that is `UNKNOWN` the row is
   **quarantined**.
3. **Channel/API exports** (S02–S05, S07) may use UTC or the channel's own zone; each is confirmed from the
   channel's documentation or by comparing a few known bookings with the operational sheet.
4. **WordPress** (S08): `post_date` is in the site's configured zone (`timezone_string`/`gmt_offset`,
   `wordpress-readonly-discovery.sql` §0); `*_gmt` columns are UTC — the `_gmt` value is preferred.
5. **Flight times** are local to the airport named in the flight leg.
6. A local time that falls in a DST gap or overlap is resolved by the domain-kernel rule (after the gap /
   earlier instant) and listed in the dry-run report for review.
7. Spreadsheet serial dates (e.g. `45567.5`) are converted with the workbook's date system (1900/1904),
   recorded per source.
