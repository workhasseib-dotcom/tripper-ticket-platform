# Hotel Master, Contracting, RFQ and Offer Verification

## 1. Hotel master

A hotel record holds: property facts, destination, contacts, allowed/restricted markets,
contracts, rates, availability signals (allotments, stop-sales), documents, request
history, commercial notes and performance (requests, response rate, response time,
offers, conversion, bookings, margin).

### Hotel commercial status

| Status | Meaning | Can be offered? |
|---|---|---|
| `CONTRACTED` | Active contract covering the dates/market | Yes, from contract rates (subject to stop-sale/allotment) |
| `ON_REQUEST` | No active contract; rates via RFQ | Yes, only via verified RFQ offer |
| `STOP_SALE` | Sales stopped (hotel-wide or by room/date via `stop_sale`) | No, for affected dates |
| `SUSPENDED` | Internal suspension (quality, payment, dispute) | No |

Derived from the active contract, with an authorized manual override (reason + audit).
Date-bounded stop-sales are records, not a global flag.

## 2. Contract lifecycle

```
NOT_CONTACTED → CONTRACT_REQUESTED → NEGOTIATING → CONTRACT_RECEIVED → UNDER_REVIEW
→ SIGNED → ACTIVE → EXPIRING → EXPIRED
```

- `UNDER_REVIEW → NEGOTIATING` allowed (changes requested).
- `SIGNED` requires the signed document uploaded (private file) and approval by a user
  other than the entrant (four-eyes).
- `ACTIVE` when `valid_from ≤ today` (job) and rates loaded and validated.
- `EXPIRING` set by job at N days before `valid_to` (N = OD-10, default 45) → creates
  renewal task for CONTRACTING.
- `EXPIRED` at `valid_to` → hotel status recomputed (typically → `ON_REQUEST`).
- Terminal also: `TERMINATED` (with reason) — added because real contracts end early.

Rates are entered only by CONTRACTING, validated (dates don't overlap for the same
room/board/occupancy, currency matches contract, no zero/negative rates) and never
created by AI.

## 3. Multi-hotel RFQ

### Request fields

market, nationality, residence country, check-in, check-out, rooms, room type, adults,
children, child ages, board, special requirements, FIT/GROUP, budget (optional), currency,
response deadline. Validation: check-out > check-in; `len(child_ages) = children`; ages
0–17; occupancy per room ≤ room type max (warning if unknown).

### Two levels of state

A request goes to **several hotels**. The header tracks the client journey; each
`hotel_request_line` tracks one hotel's response.

**Line states:** `MATCHED → SENT → WAITING → OFFER_RECEIVED | NO_AVAILABILITY | DECLINED
| EXPIRED`, or `SKIPPED` (removed before sending, with reason).

**Header states (client journey):**

```
NEW → HOTEL_MATCHED → CONTRACT_CHECK → REQUEST_SENT → WAITING_HOTEL → OFFER_RECEIVED
→ INTERNAL_REVIEW → VERIFIED → SENT_TO_CLIENT → FOLLOW_UP → CLIENT_ACCEPTED
→ BOOKING_REQUEST_SENT → HOTEL_CONFIRMED → PAYMENT_CREDIT → VOUCHER → PRE_ARRIVAL
→ COMPLETED
```

Terminal: `NO_AVAILABILITY`, `REJECTED`, `EXPIRED`, `CANCELLED`.

Rules:
- `CONTRACT_CHECK`: for each matched hotel, check active contract, market restriction,
  stop-sale and allotment for the dates. Contracted hotels may be quoted from contract
  rates (still produces a supplier-offer record of source `contract`, which must be
  verified like any other offer); others are sent as requests.
- `OFFER_RECEIVED` when ≥1 line has an offer; `NO_AVAILABILITY` when all lines are
  terminal without offers.
- `VERIFIED` requires ≥1 offer with `verification_status = VERIFIED` and not expired.
- `SENT_TO_CLIENT` requires an approved quote built only from VERIFIED offers.
- `FOLLOW_UP` automatically creates follow-up tasks (cadence OD-11).
- From `BOOKING_REQUEST_SENT` onward the header state is a **projection of the booking's
  state** (owned by `bookings`), not an independent status — prevents duplicate authority
  (DEC-010).
- Deadlines: `response_deadline` passing on waiting lines sets them `EXPIRED` and alerts
  the owner; offer `expires_at` passing sets the offer `EXPIRED` and blocks quoting.

## 4. Offer verification

Offers arrive by email, WhatsApp, phone, PDF or contract lookup. AI (MVP 3; manual in
MVP 1) may **extract**: room, board, rate, currency, tax, supplements, cancellation,
release, payment deadline, expiry.

**AI never makes an offer commercially valid.** Process:

1. Offer stored as `UNVERIFIED` with the raw source document attached (private file).
2. Every extracted field carries provenance (`ai` / `human`), shown side-by-side with the
   source document.
3. An authorized human (RESERVATIONS / CONTRACTING, `rfq.offer.verify`) confirms or
   corrects **each commercial field** (rate, currency, tax, cancellation, payment deadline,
   expiry) and marks the offer `VERIFIED` or `REJECTED` with a note.
4. Above the threshold (OD-05), the verifier must differ from the entrant.
5. Only `VERIFIED`, unexpired offers can be referenced by a quote line (DB constraint via
   trigger + domain rule + test).
6. Any edit to a verified offer's commercial field resets it to `UNVERIFIED`.

## 5. Booking & fulfilment (MVP 1, manual payment facts)

`CLIENT_ACCEPTED` creates a booking from the accepted quote. Steps: request to hotel →
hotel confirmation number recorded → payment or credit terms recorded by FINANCE
(`payment_record`, no card data) → voucher generated (PDF, private, branded with supplied
logo) → pre-arrival checklist task → completed after check-out. Cancellations record
the supplier cancellation policy outcome and create finance entries.
