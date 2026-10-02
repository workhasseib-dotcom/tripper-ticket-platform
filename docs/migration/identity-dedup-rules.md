# Identity and dedup rules

## Booking identity

- Every imported booking keeps `source_system` + `external_booking_id` (ExternalRecord.provider + external_id).
- Duplicate **identity** = same `source_system/channel` **and** same `external_booking_id`. Re-importing the same
  pair updates nothing silently: it is matched to the existing record and differences are listed as conflicts.
- The same real booking seen in two sources (e.g. a channel export and the operational sheet) is linked only
  when the operational source records the channel's booking id; otherwise the pair is a **candidate** for
  review.

## Never deduplicate by

Customer name, phone, route, date or amount — alone or combined. Such matches only create **review-queue
candidates** with the evidence shown; a person decides; nothing merges automatically.

## Round trips

- A round trip is **one booking with two legs only when the source links the legs explicitly** (same booking
  id with leg markers, a round-trip column, or a reference from one leg to the other).
- Two rows with the same customer and mirrored route/dates but no explicit link stay **two bookings** and are
  flagged as a round-trip candidate for review — never merged by inference.
- When a channel issues one id for both legs, the leg is identified by `external_booking_id` + leg (arrival /
  departure) so each leg stays traceable.

## Customers and partners

- Source customer ids are kept per source; a customer appearing in several sources becomes one Customer only
  after review (CustomerMerge with audit), never automatically.
- B2B partners (Organization) are matched by the owner-confirmed partner list, not by name similarity.

## Provenance

Every imported record carries: source system, source table/tab, source row or id, import batch id, payload
hash. An import batch can be reversed as a whole.
