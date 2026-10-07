# OWNER REVIEW DIRECTIVE — TYPED SEAT ADD-ONS (received ~23:04Z, 2026-10-07)

Owner text, layout only. Do not interrupt or widen Lane C's current build scope. Lane C completes the approved typed-seat implementation,
tests it, freezes it, and STOPS for independent Lane E review. The following are mandatory review / launch gates.

1. AUTHORITATIVE SEAT MODEL — typed seats only: Infant Seat, Child Seat, Booster. Price EUR 2.00 per selected seat per leg. Round trip
   quantity × EUR 2 × 2 legs. Combined selected quantity ≤ children + infants. Absolute maximum 8. Infant Seat consumes one physical
   passenger seat. No-seat selection remains optional and equals 0. Invalid, negative, decimal, malformed or > 8 values must be rejected,
   not normalized to zero.
2. LEGACY GENERIC SEAT MODEL — the old generic child-seat concept must NOT become authoritative again. If the existing pricing widget still
   displays or calculates a generic child-seat count, treat that only as temporary compatibility behavior. Before G4 SHADOW: public booking
   must use typed seat selections; generic seat input must not create an authoritative booking; typed seat data must be the source of
   truth; the old generic fee must never create a second charge. No double charging.
3. DRIVER PROJECTION — for the current build, total seat count on the Driver Sheet is acceptable as an interim projection. Before Transfer
   Booking / Public Booking ON, driver-facing output must show the typed operational breakdown (e.g. Infant Seat ×1, Child Seat ×1,
   Booster ×2); a total such as "4 seats" alone is not sufficient for launch. Record TYPED_DRIVER_SEAT_PROJECTION as a hard launch gate. Do
   not widen Lane C's current frozen-unit scope merely to implement that projection if it touches separately pinned release files.
4. LANE E REVIEW REQUIREMENTS (minimum, after Lane C freezes): no-seat booking preserves existing pricing; one-way quantity × EUR 2;
   round-trip quantity × EUR 2 × 2; mixed seat types sum correctly; total selected ≤ children + infants; absolute max 8; invalid values
   rejected; Infant Seat consumes a physical passenger position; no legacy generic fee double-charge; typed selections persist into the
   sealed booking record; Ops sees typed breakdown; Driver projection limitation explicitly carried as a launch gate; order #457 remains
   unchanged; missing / altered pinned seat-pricing data fails closed.
5. DEPENDENCY CARRY-FORWARD — keep active: G4 must add typed seat support before SHADOW; A3-C1 G4 must supply luggage count; A3-C2 / B2
   Minibus and Coach live luggage configuration requires reconciliation against the approved 16 / 40 policy and actual verified vehicle
   evidence; R74-C2 Marsa North / South must never map to legacy post 74.
6. EXECUTION — no new Owner decision is required; no Production write is authorized; do not modify the current frozen bases. Lane C:
   BUILD → TEST → FREEZE → STOP. Lane E: independent review after freeze.

Controller application: Lane C not interrupted (its GO of 22:50Z already matches §1 and §3). New gate items TYPED_DRIVER_SEAT_PROJECTION
(before TB ON / PUBLIC ON), G4-TYPED-SEATS and LEGACY-GENERIC-SEAT-NOT-AUTHORITATIVE (before G4 SHADOW) recorded; §4 becomes the Lane E
review checklist for booking-seats-frozen-*.
