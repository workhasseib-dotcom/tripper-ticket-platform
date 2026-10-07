# OWNER DECISIONS — G5-ADOPTION + OD-REGION-74 (received ~19:00Z, 2026-10-07)

Recorded by Travel OS (controller). Owner text, layout only.

## 1. G5-ADOPTION — Option A — ADOPTED (CLOSED)

The owner adopts G5 docs 13–16 (c9fd8930..44018ffc) as the approved operational policy. This allows W-RUNTIME preparation /
execution to continue. It does NOT mean the permit workflow is technically complete. The interim state remains FAIL-CLOSED. For every
permit-required route:
- customer outcome remains REQUEST_ONLY;
- no booking / order / snapshot is created by the interim request path;
- nothing becomes dispatchable;
- no passport number or passport image may be collected through an unreviewed workaround;
- no standalone permit export / file / sheet may be created through an unreviewed workaround;
- no request may be silently converted into a booking.

Explicit technical dependencies (follow-up capabilities): (1) structured permit fields on the Inquiry / Ops record; (2) structured
Inquiry → later Booking linkage; (3) reviewed operator path for creating the real booking after permit completion; (4) Secure Permit
Export. They do NOT block W-RUNTIME for non-permit transfers (PI keeps permit routes REQUEST_ONLY). They DO block enabling the complete
permit workflow. Secure Permit Export and any required passport-handling capability remain mandatory before any flow that actually
requires those data / capabilities is enabled. G5 adoption is NOT authorization to collect, store, export or transmit sensitive
passport data.

## 2. OD-REGION-74 — Option B — CLOSED

Legacy post 74 resolves to NO REGION for NEW booking classification — an independent fail-closed layer in addition to G3 pricing.
Post 74 remains LEGACY · AMBIGUOUS · NOT MARSA NORTH · NOT MARSA SOUTH. Do not delete it; do not reassign it; do not rewrite historical
bookings; existing sealed / historical bookings are not reclassified. NEW classification: post 74 → region unresolved → conservative
REQUEST_ONLY path, even if a rate touching post 74 exists.

## 3. Resolver safety

The post-74 deny / no-region rule takes precedence over any stable-tag fallback. A manually or accidentally added Marsa location-code
tag must NOT let post 74 resolve as North or South: post_id = 74 → NO REGION, regardless of any Marsa tag. OD-MARSA-74 stays
fail-closed independently of pricing state and of accidental / manual tagging.

## 4. Do not amend accepted REGION-S1

A2 builds on the accepted REGION-S1 lineage; do not amend / rewrite REGION-S1 underneath A2; do not move A2's base. Sequence:
A2 freeze → independent A2 review → if REVIEW_GO: R74-HARDENING successor → freeze → independent review → A3. R74 is narrow: the
canonical region-resolution / data layer plus its tests / evidence.

## 5. R74-HARDENING acceptance tests (minimum)

1. post 74 with no tag → no region; 2. post 74 with a Marsa North tag → still no region; 3. post 74 with a Marsa South tag → still no
region; 4. a new booking touching post 74 cannot AUTO_CONFIRM even if a rate exists; 5. canonical Marsa North resolves normally;
6. canonical Marsa South resolves normally; 7. existing other location ids remain byte / behaviour compatible; 8. historical bookings
are not reclassified; 9. G4 preview and T1 sealing remain aligned for the affected path. No Production write is authorized.

## 6. W-RATES / post 74

Keep G3 S3 accepted. Keep G3 S4 as the independent W-RATES pre / post-window protection. The 16 approved legacy deactivations remain a
separate list; the four post-74 rows remain a separate fail-closed set; do not merge the two control sets. Any unexpected additional
post-74 rate at window preflight: STOP → report → owner decision; never silently alter it.

## 7. SEC-1

The controller-approved durable dashboard mirror is acceptable for this read-only order only if the lane independently verifies all
expected hashes before SSH access. Any hash differs: STOP, NO SSH. SEC-1 remains read-only and parallel.

## 8. Critical path

A1 → PI → REGION-S1 → A2 → R74-HARDENING → A3 → typed seat add-ons → reconciliation / final re-pin → W-RUNTIME → W-RATES → G4 SHADOW
→ PUBLIC ON. No Production authorization is implied.
