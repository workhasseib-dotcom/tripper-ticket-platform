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

`derived_status` is computed from the active contract and hotel-wide `stop_sale` rows;
an authorized user may set a separate `override_status` (`SUSPENDED` or `ON_REQUEST`) with
reason and optional expiry, which the recompute never overwrites. Effective-status
precedence: SUSPENDED override > derived STOP_SALE > ON_REQUEST override > derived. Date-bounded stop-sales exist only as `stop_sale` records
(owned by contracting). Full rules: STATE-MACHINES §3.

## 2. Contract lifecycle

```
NOT_CONTACTED → CONTRACT_REQUESTED → NEGOTIATING → CONTRACT_RECEIVED → UNDER_REVIEW
→ SIGNED → ACTIVE → EXPIRING → EXPIRED
```

- `UNDER_REVIEW → NEGOTIATING` allowed (changes requested).
- `SIGNED` requires the signed document uploaded (private file) and approval by a user
  other than the entrant (four-eyes, **no exceptions, including OWNER**).
- `ACTIVE` when `valid_from ≤ today` (job) and rates loaded and validated.
- `EXPIRING` set by job at N days before `valid_to` (N = OD-10, default 45) → creates
  renewal task for CONTRACTING.
- `EXPIRED` at `valid_to` → hotel status recomputed (typically → `ON_REQUEST`).
- Terminal also: `TERMINATED` (with `terminated_reason`) — real contracts end early.

Rates are entered only by CONTRACTING (`contracting.rate.manage`), validated (no overlap for the same
room/board/occupancy — enforced by a GiST exclusion constraint; currency matches contract;
no zero/negative rates) and never created by AI. Contract markets are a join table
(`contract_market`).

## 3. Multi-hotel RFQ

### Request fields

market, nationality, residence country, check-in, check-out, rooms, room type, adults,
children, child ages, board, special requirements, FIT/GROUP, budget (optional), currency,
response deadline. Occupancy is captured **per room** (`hotel_request_room`: adults,
children, child ages). Validation: check-out > check-in; per room `len(child_ages) =
children`; ages 0–17; per-room occupancy ≤ room type max (warning if room type unknown).
Hotel inquiries in CRM are realized as a `hotel_request` linked by `inquiry_id`.

### Two levels of state

A request goes to **several hotels**. The header tracks the client journey; each
`hotel_request_line` tracks one hotel's response.

**Line states:** `MATCHED → SENT → WAITING → OFFER_RECEIVED | NO_AVAILABILITY | DECLINED
| EXPIRED`, or `SKIPPED` (removed before sending, with `skip_reason`).

**Header pipeline (client journey, as displayed):**

```
NEW → HOTEL_MATCHED → CONTRACT_CHECK → REQUEST_SENT → WAITING_HOTEL → OFFER_RECEIVED
→ INTERNAL_REVIEW → VERIFIED → SENT_TO_CLIENT → FOLLOW_UP → CLIENT_ACCEPTED
→ BOOKING_REQUEST_SENT → HOTEL_CONFIRMED → PAYMENT_CREDIT → VOUCHER → PRE_ARRIVAL
→ COMPLETED
```

Terminal: `NO_AVAILABILITY`, `REJECTED`, `EXPIRED`, `CANCELLED`.

Only the pre-quote part (`NEW … VERIFIED` and terminals `NO_AVAILABILITY`, `EXPIRED`,
`CANCELLED`) is **stored** on the request. From `SENT_TO_CLIENT` onward the displayed
status is **derived** from the linked quote (`quote.hotel_request_id`) and its booking —
exact mapping in STATE-MACHINES §4 (DEC-010).

Rules:
- `CONTRACT_CHECK`: for each matched hotel, check active contract, market restriction,
  stop-sale and allotment for the dates. Contracted hotels may be quoted from contract
  rates (still produces a supplier-offer record of source `contract`, which must be
  verified like any other offer); others are sent as requests.
- `OFFER_RECEIVED` when ≥1 line has an offer; `NO_AVAILABILITY` when all lines are
  terminal without offers.
- `VERIFIED` requires ≥1 offer with `status = VERIFIED` and not expired.
- `SENT_TO_CLIENT` requires an approved quote built only from VERIFIED offers.
- `FOLLOW_UP` automatically creates follow-up tasks (cadence OD-11).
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
4. `four_eyes_required` is recomputed on every commercial-field edit and at verification
   against the `offer_four_eyes` policy applicable to the offer's scope — **true if no
   ACTIVE policy applies to that scope** (fail-closed) — and is **monotonic** (once true, never false). If the offer currency differs from the policy threshold currency and no
   `fx_snapshot` exists per the rule in STATE-MACHINES §8, four-eyes is required. When required, the verifier
   must differ from the entrant and from every user who edited a commercial field — no
   exceptions.
5. Only `VERIFIED`, unexpired offers can be referenced by a hotel quote line
   (`CHECK (kind <> 'hotel' OR supplier_offer_id IS NOT NULL)` + trigger checking status +
   domain rule + test). The quote's `valid_until` may not exceed the earliest referenced
   offer `expires_at`.
6. Editing a commercial field of a VERIFIED offer resets it to `UNVERIFIED` **only while it
   is unlocked**. Once a non-DRAFT quote references it, the offer is locked (immutable by
   trigger); corrections create a new offer (`supersedes_id`) and a new quote revision.

Offers carry `rate_type` (`net` / `commissionable`) and `commission_bp`, which determine the
booking line's revenue model (FINANCE-MODEL §6).

Offer sources: `manual`, `email`, `whatsapp`, `phone`, `pdf`, `contract` (linked to the
contract rates used via `supplier_offer_rate_basis`), `ai_parsed` (MVP 3).

## 5. Booking & fulfilment (MVP 1, manual payment facts)

Client acceptance of a quote option creates the booking atomically (state machine:
STATE-MACHINES §6, incl. `HOTEL_DECLINED` which reopens the request). Steps: request to hotel →
hotel confirmation number recorded → payment or credit terms recorded by FINANCE
(`payment_record`, no card data) → voucher generated (PDF, private, branded with supplied
logo) → pre-arrival checklist task → completed after check-out. Cancellations (line or
whole booking) record customer and supplier cancellation charges per line and post the
entries in FINANCE-MODEL §3 (STATE-MACHINES §6, §8).
