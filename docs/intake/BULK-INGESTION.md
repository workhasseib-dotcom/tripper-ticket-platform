# Bulk ingestion (CSV / XLSX)

- Each data row becomes `Header: value` lines and runs through **the same extractor** as every other channel
  (header names are matched against the same label vocabulary). Evidence carries the row number.
- Rows with the same provider reference are legs of **one** booking (round trip = one booking, several legs).
- Same reference + same direction + same content → in-file duplicate (counted, ignored). Same reference + same
  direction + different content → `IDENTITY_CONFLICT`.
- Booking-level facts are taken from the first row that states them; they must agree across the rows of one
  booking — a difference → `IDENTITY_CONFLICT` (a data conflict: `QUARANTINED`, sticky, not acknowledgeable; fix the
  file and upload again). Prices on several rows are left open (`multi_row_price_unconfirmed`): whether a
  row price is per leg or per booking is not known, so it is never summed or picked. Rows are grouped by provider
  label + reference. Evidence spans point into the joined sanitized rows (with row numbers).
- Provider: provider column, a brand name in the file name, or the tenant's channel default; otherwise UNKNOWN.
- Summary per upload: **TOTAL** (bookings) · **VALID** (passed validation) · **READY** · **DUPLICATE** (items +
  in-file rows) · **CONFLICT** · **QUARANTINED** · **REJECTED**, plus the number of rows.
- Spreadsheets are never auto-ready (unauthenticated upload). A structured import in a format declared by an
  approved connector contract could become an authenticated source later (`23` §10 condition 2).
- CSV: built (`csv-parse`, already used by migration-kit). XLSX: `SpreadsheetReader` port tested with a fake; the
  library is an owner decision (OD-29) — without it an XLSX upload is `UNSUPPORTED_SOURCE_SHAPE`.

Migration imports (P14) keep their own batch runner (`packages/migration-kit`) because historical import has its own
reconciliation; they share the money/time primitives and the duplicate-signal function with intake.
