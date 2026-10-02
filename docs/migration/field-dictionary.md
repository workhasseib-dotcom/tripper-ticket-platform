# Field dictionary

One entry per **real** source field, filled from a header row or schema result (§1b of the WordPress script)
plus a redacted sample. Until a sample arrives, each domain lists the facts Travel OS needs and therefore the
fields discovery must look for — these are **hypotheses to verify, not claims about the sources**.

## Entry format (per source field)

| Source | Table/tab | Field (exact header) | Meaning (confirmed by owner) | Type / format | Example (redacted) | Null % | Distinct values (for codes) | Time zone (if time) | Currency (if money) | PII class | Verified |
|---|---|---|---|---|---|---|---|---|---|---|---|

## Facts Travel OS needs, per domain (look for these)

| Domain | Needed facts (canonical) | Typical source columns to look for (hypothesis) |
|---|---|---|
| Booking identity | source system, external booking id, booking date, channel, B2C/B2B, partner | booking no., channel ref., agent, created date |
| Transfer legs | arrival/departure, local date, local time, time zone, flight no., pickup/drop-off place, pax (adults/children/infants), vehicle type, round-trip link | date, time, flight, from/to, hotel, pax, car type, "RT" marker |
| Tours / activities | product, local date, start time, pax, pickup place, language | tour name, date, time, pax, hotel |
| Customer / traveller | name, contact points, nationality, partner reference | name, phone, e-mail, country |
| Passport-related (metadata only) | passport_required, passport_received, permit_required, permit_status | passport column (values NOT copied), permit column |
| Selling price | amount, currency, per booking/item, payment terms | price, currency, paid/unpaid, commission |
| Cost | supplier/driver cost, currency | cost, driver fee, supplier |
| Payments | amount, currency, method, date, reference, refund | paid amount, method, transaction ref. |
| Status | booking/item status, cancellation, no-show | status, cancelled, no show |
| Operations | assigned driver/supplier, vehicle, follow-up | driver, car, plate, notes |

## Entries

None yet — no sample has been received.
