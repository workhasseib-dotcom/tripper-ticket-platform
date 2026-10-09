# Extraction contract (DRAFT — not finalized)

Reuses existing contracts: the output is the approved **CanonicalBookingDraft v1**
(`../contracts/adapters/canonical-booking-draft.schema.json`, field-level `value` + `confidence` + `evidence`); the
item is the approved **IntakeItem**. The candidate fields below are the extractor's working set
(`ExtractedBooking`, `packages/intake/src/types.ts`) — not a new booking model.

| Candidate field | Draft field | Notes |
|---|---|---|
| tenant_id | (item) | from the session, never from the input |
| source / provider | `source.provider`, `source.kind` | provider recognition; channel → `source.kind` |
| external_booking_id | `source.external_booking_id` | labelled only (Order ID, Booking ref, رقم الحجز …) |
| intent | `intent` | explicit phrases or an owner-mapped status word; default NEW (flagged `intent_default_new`) |
| status_raw | `source.provider_status` | verbatim; unknown word → `UNKNOWN_STATUS` |
| lead traveller, phone, e-mail | `customer.*`, `party.lead_traveller` | |
| adults, children, infants, pax total | `party.*` | total without split → warning `pax_split_unknown`, never split by guessing |
| service type | `items[].service_type` | service recognition |
| legs: direction, local date, local time, zone, pickup, drop-off, flight | `items[].segments[]` (`arrival`/`departure`/`inter_hotel`/`tour_day`/`stay`/`activity`) | zone from the tenant place catalogue |
| hotel | `segments[].hotel` | arrival ends at the hotel, departure starts there (documented structural rule, method ROUTE) |
| price (amount minor, currency, original text) | `items[].price` | original kept; currency never assumed |
| product hint (tour name) | `items[].product_hint` | |
| stay: check-in, check-out, nights | segments `stay` | |
| room number | — | presence only (`room_number_present`) |
| passport number | — | **SENSITIVE_EXCLUDED_FIELD**: value redacted before storage; requirement PASSPORT = RECEIVED (metadata) |
| missing information, warnings | `missing_information`, `warnings` | |
| created_at, received_at | `source.received_at`, item | |

Every field carries `method` (STRUCTURED, LABELLED, PATTERN, ROUTE, TENANT_RULE, AI, OPERATOR), `confidence` and
`evidence` (artifact ref + character span in the stored text, page or row). Values that cannot be read are left
empty with a warning — never filled in. Dates: ISO, numeric (day/month order only from the tenant's confirmed
setting; `03/11/2026` is otherwise ambiguous → `INVALID_DATE`), month names (English, Arabic); a date without a
year is not completed. Times: 24 h, am/pm, ص/م. Flights: two-character airline designator + 1–4 digits.
Money: separators decided from the digits (`1,250.00`, `1.250,00`, `45,50`), `$`/`£`/`€`/words only through the
tenant's owner-confirmed table.

## Anti-fabrication rules (after the independent review)

- **Anchoring:** a date or time in free text attaches to a leg only with an anchor — a direction word, a route, a
  service word, a flight keyword, or the leg opened by the previous lines; record dates ("Booking date", "Issued",
  "Sent") are never service dates; forwarded e-mail header lines (From/To/Sent/Date/Subject/Cc) are removed.
- **Pickup time ≠ flight time (owner hard invariant):** explicit labels are kept — "Pickup time", "Collection",
  "Meeting time", "ميعاد الاستلام" → pickup time; "Flight time", "Departure time", "ETD", "ميعاد الطيارة",
  "flight … at 14:30" → flight time. A **generic** time ("Time: 18:45", "الساعة 18:45", "Departure: 10 Nov 18:45", a
  single bare time in free text) is assigned only when deterministic: an arrival's time is its arrival/meeting time; a
  point-to-point or flightless leg's time is its pickup time. On a departure (or an undirected leg with a flight) it is
  assigned to **neither** → recorded on the leg (`ambiguousTime`, with evidence) + `EXTRACTION_LOW_CONFIDENCE`
  "AMBIGUOUS_TIME …" (review required); an operator who states that leg's pickup time or flight time resolves it.
  Several unanchored times are not chosen between.
- **Flights (owner hard invariant)** need direct evidence: a flight keyword within 30 characters before the code,
  times removed first, common words never airline codes (at/on/is/in/to/by/no/…), and digits followed by a count unit
  or a date separator never complete a code (English, airline-code, Arabic and Russian count words: adults, ADT/CHD/INF, babies, pax, travellers, بالغين، أفراد، نفر، взр, реб, чел …);
  short digits written apart from the code and followed by "+", "&", ",", "/", "(", "and" or another number are a count or a
  time: no `AT1430`, `NO4521`, `IS10`, `MS2` from "flight MS 2 adults" / "MS 2+1 pax" / "رحلة MS 2 بالغين", `BA3`
  from "flight BA 3 pax", `MS18` from "flight MS 18 45". Consequence: an airline whose
  code is such a word (e.g. NO) is not read from free text and is asked for.
- **Intent** comes only from imperative or status statements ("please cancel", "the booking has been cancelled",
  "please change …"), the e-mail subject, or an owner-mapped status word; instructions and policy text ("To cancel
  this booking, contact …", "Amendment requests must be sent …"), remarks/notes and conditional sentences never set
  CANCEL/AMEND.
- **Several dates on one line** ("Booked on 1 Oct, arrival 12 Oct"): none is chosen; the date stays missing.
- **Unit prices** ("25 EUR per person", "pp", "each") are not booking totals: kept as a warning, never the draft
  price. Amounts next to any ISO code are read; unsupported currencies are flagged (`MISSING_CURRENCY`), not guessed.
- **Conflicting values** for one fact → `EXTRACTION_LOW_CONFIDENCE`, never resolved by picking one.
- **Pax:** every passenger count — adults, children, infants **and the total** — comes from one parser (`src/pax.ts`,
  FC-7; review #17: no other pattern extracts a count). "2+1 pax" = total 3, split unknown (`pax_split_unknown`); a
  total is never split by guessing; a total word binds a following count only through a separator ("Guests: 4", not
  "Guest 018"); ranges, decimals and sums next to a unit ("1-3 persons", "2.5 persons", "2+1 adults"), capacity or
  limits ("max 4 persons per car", "up to 6 pax", "capacity 50 passengers", "2 rooms x 2 persons") and per-vehicle
  breakdowns are never a count → `pax_ambiguous`; equipment
  requests ("1 child seat", "1 baby seat", cots, boosters) are never passenger counts. Pax counts are extracted only
  when deterministic (owner decision 2026-10-03, FC-7; `src/pax.ts`): each segment of a line (split at `,` `;` `|`,
  brackets and each `Label:`) is read in exactly one notation that assigns every pax number in it — count before unit
  ("2 adults 1 child", "2 ADT 1 CHD") or unit before count ("Adults: 3 children 1", "ADT 2 CHD 1", "Adults-2"). A pax
  number is a stand-alone count of ≤ 3 digits next to a pax unit; ages ("5 years", "aged 5"), equipment, ranges, times,
  dates and sums are not pax numbers. Both or neither notation fitting, a role read twice on one line, a per-group
  breakdown ("Room 1: 2 adults; Room 2: …", "2 rooms", "each"), or two different values for one role in the item → no
  count for those roles, warning `pax_ambiguous:<role>` and the error `EXTRACTION_LOW_CONFIDENCE` (field `pax`) until
  the operator states the count — never a guess. The same value repeated on another line is kept.
- **Prices:** a number followed by a count unit (pax, adults, nights, cars, rooms …) is never an amount ("Total 4
  pax"); a separate "Currency:" label is paired only with a **labelled** price; in free text only on a line with a
  price word (price, total, amount, cost, rate, net, السعر …); a
  deposit, payment, balance, commission, tip, extra, supplement, fee, discount or refund is never the booking price
  (`amount_not_price` warning); an amount without a price word is a warning (`amount_without_price_word`), not a
  price; a symbol such as `$` without an owner mapping → `MISSING_CURRENCY`; "Total (EUR)" headers carry their
  currency.
- Hard guarantee (tested): no price, currency, hotel, flight, passenger count, service date/time or external booking
  id is produced when the source does not state it.
