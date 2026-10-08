# Lane bootstrap orders — M13 dispatch lane and FORM / G4 lane (2026-10-08 ~01:41Z)

These orders are ready to dispatch as soon as the owner opens fresh Remote Control sessions on the owner's machine.
- Authority: OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md (sha256 93d817ed…).
- Both lanes verify the dashboard mirror control_docs/owner-directive-v1-critical-path-v1 before acting.
- PRODUCTION: NO for both.

## ORDER M13 — MINIMUM OPS DISPATCH (hard P0; single writer on dispatch / job lifecycle)

**Scope.** Build the minimum production-grade operational lifecycle:

Public Booking → Validated Booking → Ops Notification → Driver + Vehicle Assignment → Execution / Cancellation State → Job Closure →
Collection / Payment State.

**Rules.**
- Manual WhatsApp is the communication channel only. Assignment and closure must be RECORDED (who / when / what), with an audit trail.
- DRIVER-W1 (controller decision): Ops records the assignment. The system produces the driver job text, including typed seats via the
  M04 projection once it exists. Ops sends that text by WhatsApp. There are no driver accounts in Wave 1.

**Inputs and dependencies.**
- REVISED 01:51Z (controller D1): 792f4e23 + ab4d235b (SupplierAdmin, FieldPersonnelAdmin) now belong to M14 (Lane F). M13 takes
  only 00f57fb4 (OperationsAdmin board) and BASES ON THE FROZEN M14 OUTPUT. Bring it into the reviewed lineage as a successor; do not
  merge whole branches blindly.
- Drivers / vehicles / suppliers come only through the M14 read interface (Lane F; event ops-m14-plan-* / ops-m14-frozen-*).
  - Until M14 freezes, code against its published interface spec.
  - Vehicle eligibility UNKNOWN = not auto-assignable (REQUEST_ONLY).
- The typed seat breakdown comes only through the M04 projection (Lane C, after SEATS-S1). Never read the legacy generic child_seats
  as authoritative.

**INFANT INTERIM SAFETY (owner governance correction §6, added 2026-10-08T01:57Z).** Until INFANT-RESTRAINT-1 is closed, no
manual or Ops workflow may convert an unresolved infant case into an automatically approved service. Bookings carrying infants
keep their fail-closed status, and only an explicit Ops decision may advance them.

**FAILURE DETECTION (M32, gate G20).** Deliver the minimum failure-detection procedure (failed booking / email / payment) together
with the Ops notification work.

**EMAIL-W1 (delegated).** On the local Production clone with mail capture, prove:
- the customer receives the correct booking message;
- Ops receives the required new-booking notice;
- booking / payment status is represented correctly.

If the current WooCommerce mail path fails, propose the smallest supported provider successor. The Production proof (a
TEST-DO-NOT-CONTACT order) needs a window GO later.

**Do not touch.** T1 lineage, the seats files, G3, the engine, the TB plugin, public-transfer, step15 / contracts / payload (Lane B),
and the M14 scope (travelhub-fleet / field-personnel / suppliers successor).

**Steps.**
1. Plan event "ops-m13-plan-<UTC>". Then build and test: unit, e2e on the clone, regression 13,967, #457 unchanged, gitleaks, PII.
2. Freeze event "ops-m13-frozen-<UTC>". STOP for Lane E.

## ORDER FORM-EQ — PUBLIC FORM TECHNICAL EQUIVALENCE REPORT → G4 (single writer on public-transfer / G4)

**Step 1 — report (read-only).** Write the PUBLIC FORM TECHNICAL EQUIVALENCE REPORT, comparing the T1 shortcode form with G4
(22f4e846 GO_CONDITIONAL + the 10-item successor delta). For each of the owner's 10 criteria, give PROVEN / NOT PROVEN with evidence
(test, file, sha):
1. typed seats;
2. luggage count;
3. infant fail-closed handling;
4. vehicle suitability;
5. Marsa / post-74 alignment;
6. server-side pricing validation;
7. cart / order price consistency;
8. malformed / missing input rejection;
9. permit fail-closed;
10. public acceptance / SHADOW evidence.

Changing the visible form must not bypass the G4 behavioural gates.

**Report verdict.**
- T1_FULL_EQUIVALENCE (T1 may be proposed as the Wave-1 UI), or
- G4_REQUIRED (G4 remains the required public-booking path).

Post it as the event "public-form-equivalence-<UTC>". It is reviewed by Lane E.

**Step 2 — only if G4 is required.** Build the G4 successor on the 10-item delta:
- typed seats (generic child_seats never authoritative);
- seat-line parity;
- luggage;
- infants fail-closed;
- id-map never 74;
- vehicle-category preview binding;
- pre-PI test pins;
- …

Then freeze with the event "public-booking-g4-s2-frozen-<UTC>" and STOP for Lane E.

**Do not touch.** T1 lineage, the seats files, M13 / M14, step15 / contracts / payload.
