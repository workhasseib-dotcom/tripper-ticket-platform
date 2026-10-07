# OWNER DECISION REQUIRED — PI-INTERIM-OPS (raised 2026-10-07T17:41Z)

Source: Lane E PI review booking-e-review-pi-20261007T173804Z (PI-M1 medium; PI-L2 = PI-NSP NSP-7 items). Blocks: W-RUNTIME execution
and G5 adoption. Does NOT block REGION-S1 / A2 / A3 / seats (building continues). Nothing here is decided by Travel OS.

Context: under PI, every new permit-route request (outside the zone, D-A incl. live locations 75–78, new Marsa posts until REGION-S1
is live) becomes an Inquiry, never a booking. Today the system has no path that turns a permit-complete Inquiry into an executable
booking. OD-PERMIT-INTERIM point 5 already says Ops may continue the manual permit process.

Q1 (PI-M1 / NSP-7 #4) — how is a permit-route request fulfilled during the interim?
  A: Off-system by Ops (manual permit + manual confirmation), the system keeps only the Inquiry; an in-system path follows later as a
     separate reviewed successor.
  B: Decline permit-route requests until an in-system path exists.
  C: Build the in-system path now (successor before W-RUNTIME) — delays W-RUNTIME.
  Recommendation: A (matches point 5; no new architecture before W-RUNTIME). Trade-off: such bookings sit outside system reporting
  until the successor exists.
Q2 (NSP-7 #1) — when Ops decides a permit can be completed without passport data, what evidence is kept?
  A: a short note on the Inquiry (date, role, permit reference, "no passport data used"), never images or passport numbers.
  B: owner specifies another evidence record.
  Recommendation: A.
Q3 (NSP-7 #2) — where does the passport-free export sheet with passenger names live during the interim?
  The owner must name a restricted company-controlled location outside WordPress Media / notes / CRM / logs / public URLs.
  Travel OS will not choose one.
Q4 (NSP-7 #3) — structured record of checkpoint / submitted / issued for a PI Inquiry (G1 Ops page holds bookings only)?
  A: keep it in the Q3 location during the interim; a system record follows with the Q1 successor.
  B: build a system record now (successor before W-RUNTIME).
  Recommendation: A.
Impact if deferred: W-RUNTIME cannot execute and G5 cannot be adopted; building and reviews continue.
