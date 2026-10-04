# OWNER-TRANSFER-PRICING-v1 — OWNER COMMERCIAL OVERRIDE (OWNER DIRECT, chat, received 2026-10-04T22:49Z)

Source: owner message "OWNER COMMERCIAL OVERRIDE — TRANSFER PRICING v1" (direct, not relayed). Production writes 0.

## Owner rules (recorded as given)
- The 264-row Red Sea pack (PUBLIC-TRANSFER-COMMERCIAL-PACK-v1 §A, OQ-GEO-16) is NOT the final go-live public pricing source.
- New commercial source-of-truth CANDIDATE: THE_AllPrices_v2.xlsx (owner machine). It becomes final only after the
  Lane E review of the canonical pricing-data delta + owner commercial GO.
- Currency EUR. Public selling price = SOURCE_PRICE × 1.05.
- SAME_ZONE: the fixed zone transfer price for launch, including Hotel→Hotel inside the same zone.
- BASE_ZONE (Base/Airport ↔ Zone): the same fixed price in both directions.
- INTER_ZONE (Zone→Zone): NO universal base-sum pricing. Only an explicit operational route graph. Owner examples:
  El Gouna → Sahl Hasheesh = Hurghada→El Gouna + Hurghada→Sahl Hasheesh;
  Sahl Hasheesh → Cairo = Hurghada→Sahl Hasheesh + Hurghada→Cairo.
- Any Zone→Zone route without an explicitly approved operational rule → REQUEST_ONLY / WHATSAPP. Never an invented price.
- Operational anchors: Hurghada, Marsa Alam, Sharm El Sheikh, Cairo, Luxor, Aswan, El Alamein / North Coast corridor.
- Future zones to add: Kom Ombo, Edfu, Abu Simbel, Marsa Matrouh, Alexandria.

## Carried-over constraints (unchanged unless the owner says otherwise)
Direct zone endpoints never auto-price (ZONE_GIVEN_DIRECTLY); BOUNDARY never priced; Jaz Aquaviva stays
PENDING_COMMERCIAL_APPROVAL until the owner approves its row in the new source; order #457 untouched; OD-4 (payment) and
OD-7 (capacity) still open and unaffected.

## Open points for the owner (surfaced, NOT decided; implementers must not assume)
- Q1 rounding of SOURCE × 1.05 (e.g. 2 dp HALF_UP vs whole euro). Until decided Lane F reports the exact product unrounded.
- Q2 INTER_ZONE: is +5% applied to the sum or to each component (differs only by rounding)? Do the two example rules also
  apply in reverse (Sahl Hasheesh → El Gouna; Cairo → Sahl Hasheesh)? Until decided: forward direction only = APPROVED;
  reverse = PROPOSED (REQUEST_ONLY).

## LANE F — DATA-ONLY canonical pricing conversion (geo code stays FROZEN at 8101613e)
Locate THE_AllPrices_v2.xlsx on the owner machine; record its path, size, sha256 and sheet list. If not found or more than
one differing copy → STOP and report (do not choose). Read-only on the workbook. Output in lane-f/pricing-v2/:
normalized zones (with mapping to GEO-MEMBERSHIP-v1 zones and to the 7 anchors; unmapped listed) · normalized DIRECTED
routes · source EUR price (verbatim cell value + sheet!cell reference) · public price = source × 1.05 (exact, unrounded
until Q1) · vehicle/class mapping to live vehicles 79/80/81/82 (unmapped listed, never guessed) · classification
SAME_ZONE / BASE_ZONE / INTER_ZONE / REQUEST_ONLY · route_rule_id for INTER_ZONE (IZ-OWNER-1 El Gouna→Sahl Hasheesh,
IZ-OWNER-2 Sahl Hasheesh→Cairo = APPROVED; any other graph rule = PROPOSED, not priced) · missing routes · duplicates /
conflicts (same key, different price → CONFLICT, never resolved by choice) · Aswan and North Coast gaps · future zones
(Kom Ombo, Edfu, Abu Simbel, Marsa Matrouh, Alexandria) as zone stubs with 0 prices unless the workbook has them · diff vs
the current live rate rows (ids 1–44) per key. SHA256SUMS. Event geo-pricing-v2-ready-<UTC>. No invented price, no
geo code change, no Production write.

## LANE C — bounded data/config delta on 8fb22f70
8fb22f70 stays intact as the application baseline. Do NOT rebuild the booking flow. After Lane F delivers, integrate the
canonical pricing output as a bounded data/config delta on a new commit on transfer/public-booking-v1 (list every changed
file; code changes only if the data shape strictly requires it, each one named). Any route without an approved price/rule
→ REQUEST_ONLY. Do NOT weaken: signed offer, re-price before booking, PRICE_CHANGED protection, capacity checks, T1/T2
handoff. Re-run the full test set + a pricing-data parity test against Lane F's output. Event booking-pricing-delta-<UTC>
(SHA). Production writes 0.

## LANE E
Review 8fb22f70 for engineering correctness now (control/review-request-public-booking-v1), without waiting for the
pricing data. That verdict alone never makes Public Booking PRODUCTION_READY. Final commercial GO additionally requires a
Lane E review of the canonical THE_AllPrices_v2 pricing-data delta (Lane F output + Lane C data delta) — a separate request.
