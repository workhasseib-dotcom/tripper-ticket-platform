# Service recognition

Services: `TRANSFER` (directions `ARRIVAL` / `DEPARTURE` / `POINT_TO_POINT`; a round trip is one booking with two
legs) · `TOUR` · `ACTIVITY` · `HOTEL` · `PACKAGE` · `GUIDE` · `AIRPORT_ASSISTANCE` · `OTHER`.

Keyword families (English and Arabic) score each service (`recognize.ts`); structure adds evidence (a leg with a
direction and a flight → transfer; check-in/nights → hotel). `PACKAGE` when written ("package", "باقة") or when a
stay comes with a transfer or tour. A tie is **not** resolved by guessing → `UNKNOWN_SERVICE`.

## Transfer direction — never without evidence

| Evidence | Method | Confidence |
|---|---|---|
| Label (`Type: Arrival`, `Arrival date: …`) | LABELLED | 0.95 |
| Keyword in the line (arrival / وصول / استقبال; departure / مغادرة / to the airport) | PATTERN | 0.8 |
| Route: airport → elsewhere = arrival; elsewhere → airport = departure; neither = point-to-point | ROUTE | 0.85 (0.7 point-to-point) |
| None of these | — | direction **missing** → `MISSING_REQUIRED_FIELD` (follow-up question) |

Round trip: both an arrival and a departure leg described → one booking, two legs. "Round trip" mentioned without
both legs, or two legs with the same direction → `POTENTIAL_ROUND_TRIP` for a person to decide. Two separate items
with mirrored routes and the same person → `POTENTIAL_ROUND_TRIP` via the shared signal function.

Required fields per service (NEW): transfer — lead name, pax, per leg direction/date/time/pickup/drop-off, flight for
arrivals; tour/activity/guide — lead name, pax, date; hotel — lead name, hotel, check-in, check-out or nights;
package — lead name, pax. AMEND/CANCEL — the booking reference.
