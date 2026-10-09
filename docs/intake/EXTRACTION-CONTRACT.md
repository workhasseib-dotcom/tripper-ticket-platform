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
- **Pax — closed grammar (owner decision on review #18, `src/pax.ts`):** every passenger count — adults, children,
  infants and the total — comes only from a **whole line** in one of the documented forms (an optional bullet `-` `*`
  `•` and a final `.` allowed): `Adults: 3` · `Children: 1` · `Infants: 1` · `Pax: 4` / `Passengers: 4` / `Guests: 4`
  / `No of pax: 4` / `عدد الأفراد: 4` · `3 adults` · `1 child` · `1 infant` · `4 pax` / `4 persons` · up to four items
  of one form or the other on a line separated by `,` `;` `&` `+` `and` `و` or spaces (`2 adults, 1 child`,
  `2 ADT 1 CHD 1 INF`, `Adults: 2, Children: 1`, `2 بالغين و 1 طفل`) · a total label as a header in front of role
  counts (`Pax: 2 adults, 1 child`) · an age in brackets after a child / infant count (`1 child (age 5)`). A count is
  0–99 without a leading zero; each role at most once per line; a total and role counts never on one line. Any other
  line that puts a number next to a passenger word — ranges ("2 to 3 passengers", "2-3 pax"), minimum / maximum /
  "up to" / "at least", per car or per room ("Car 1: 3 pax"), several vehicles, conflicting labels ("Pax: 4; Pax: 5"),
  decimals, sums ("2+1 pax"), totals with prose ("Total 4 pax", "3 pax, 2 adults"), a count inside a sentence
  ("Arrival at 10:20, 2 adults"), unit-before-count without a colon ("ADT 2 CHD 1") — gives **no count** for the roles
  it names, the warning `pax_ambiguous:<role>` and the error `EXTRACTION_LOW_CONFIDENCE` (field `pax`) until the
  operator states the count; never a guess, never a sum. Two different values for one role in the item → ambiguous;
  the same value repeated is kept. Equipment ("1 child seat", "كرسي اطفال 1") and ages ("Child 5 years", "aged 5
  child") are not passenger counts. A total without a split → `pax_split_unknown`, never split by guessing.
- **Prices:** a number followed by a count unit (pax, adults, nights, cars, rooms …) is never an amount ("Total 4
  pax"); a separate "Currency:" label is paired only with a **labelled** price; in free text only on a line with a
  price word (price, total, amount, cost, rate, net, السعر …); a
  deposit, payment, balance, commission, tip, extra, supplement, fee, discount or refund is never the booking price
  (`amount_not_price` warning); an amount without a price word is a warning (`amount_without_price_word`), not a
  price; a symbol such as `$` without an owner mapping → `MISSING_CURRENCY`; "Total (EUR)" headers carry their
  currency.
- Hard guarantee (tested): no price, currency, hotel, flight, passenger count, service date/time or external booking
  id is produced when the source does not state it.
