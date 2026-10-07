# OWNER DECISIONS REQUIRED — G5-ADOPTION + OD-REGION-74 (raised 2026-10-07T18:48Z)

## G5-ADOPTION (blocks W-RUNTIME execution; not REGION-S1 / A2 / A3 / seats)

Context: G5 docs (docs/release/step15/13–16, complete range c9fd8930..44018ffc) are independently reviewed — S3 ac35a25c REVIEW_GO,
S4 44018ffc REVIEW_GO (booking-e-review-g5-s4-20261007T182439Z, 0/0/2, READY_FOR_OWNER_ADOPTION YES). Doc 16 §0 point 5 now cites
PI-NSP (0312f455) + your PI-INTERIM-OPS record. Lane E's S4-L2 states the practical consequence: the three dependencies are NOT
PRESENT (structured Inquiry permit metadata; source_inquiry_id linkage; Secure Permit Export) and PI intake classifies every
permit route REQUEST_ONLY — so during the interim NO permit-route request can become an executable booking; they stay
REQUEST_ONLY / PENDING. Today's live T1 (PRE) already refuses permit routes, so W-RUNTIME does not make this worse than today.
  A: Adopt docs 13–16 now, accepting that permit routes stay REQUEST_ONLY / PENDING after W-RUNTIME until reviewed successors add
     the structured permit metadata + inquiry linkage + operator booking path (and, separately, Secure Permit Export).
  B: Adopt now, but require those successors before W-RUNTIME (delays W-RUNTIME).
  C: Defer adoption.
  Recommendation: A — no regression versus today; W-RUNTIME stays on schedule; the successors are queued as the next transfer
  work after W-RUNTIME. Byte fidelity of your record (Lane E S4-L1) is being verified via the dashboard mirror.
  Impact if deferred: W-RUNTIME cannot execute.

## OD-REGION-74 (Lane E RS1-M1; non-blocking now; before W-RUNTIME)

Context: REGION-S1 (e1a11cec, REVIEW_GO_CONDITIONAL) never resolves or re-routes post 74 through the new code seam, but post 74
keeps its existing evidenced id entry (RED_SEA inside). So OD-MARSA-74 ("fail closed for new automatic bookings") is enforced by
the rates layer only (G3 S3 deactivations + the G3 S4 W-RATES pre/postflight check). Any active rate touching 74 outside a window
(manual Rate Manager edit, restore) would auto-confirm.
  A: Keep 74's id entry — rates-only protection.
  B: Make 74 unresolved (one data row in location-regions.json) → unresolved region → D-A → PI REQUEST_ONLY: a second, rate-
     independent layer. Historical sealed bookings are not re-classified (PI review: replay not re-classified); no deletion /
     reassignment of post 74.
  Recommendation: B — defense in depth matching OD-MARSA-74; a small reviewed successor (Lane C), sequenced after the A2 freeze so
  A2's base does not move, and included in the final reconciliation before W-RUNTIME.
  Impact if deferred: none until W-RUNTIME.
