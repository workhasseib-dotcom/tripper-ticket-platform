# TRAVEL HUB — AUTHORITATIVE FULL SYSTEM COMPLETION BOARD v3 (2026-10-08T00:40:36Z)

Supersedes v2. **AUTHORITATIVE**: Lane B reconciled all 45 Feature Registry items against the board (system-discovery-20261008T002908Z, addendum 00:33:30Z; inputs hash-verified: feature-registry 879f6782, completion-board-v2 9b4db3ad; 45/45 mapped, none dropped). Controller adopted Lane B's 44-module final board (M01–M44) and added the blocker / next action / evidence / owner / dependency columns. Authority: OWNER-DECISION-FULL-SYSTEM-SCOPE-v1.md + owner control refinement. P1 / P2 = not required for the current wave — never "not part of the full system". No percentages (counts only). No Production authority. Production states come from recorded read-only evidence 2026-10-05/06, not a live check.

## A. FULL SYSTEM COMPLETION — NOT COMPLETE

44 modules: ACCEPTED 6 · BUILT_NEEDS_REVIEW 4 · PARTIAL 23 · BLOCKED 4 · MISSING 5 · POST_LAUNCH 2.
ACCEPTED = 6, of which live: M01, M10, M44; accepted but not live: M02, M05, M20. Full completion = every module ACCEPTED and live (or explicitly POST_LAUNCH by the owner); the work continues after Wave 1.

## B. LAUNCH WAVE 1 READINESS — NOT READY

Wave 1 = Transfer public booking (non-permit routes; permit routes REQUEST_ONLY) + Ops end-to-end + booking confirmation email + manual WhatsApp fallback. 26 modules are Wave-1 relevant (M01, M02, M03, M04, M05, M06, M08, M10, M11, M13, M14, M15, M16, M18, M19, M20, M23, M24, M25, M26, M27, M28, M29, M30, M31, M32); ready and live: M01, M10 only.

Delta 2026-10-08T01:30:28Z: seats e5deb884 REVIEW_GO_CONDITIONAL → SEATS-S1; SSH check WAITING_OWNER_ACTION.

Wave-1 critical path: SEATS-S1 + review (M03) → Phase D (M29/M30) → Lane E → SSH restored (M28) → W-RUNTIME (M02/M20/M15) → W-RATES (M05) ‖ B2 vehicle config (M06) ‖ Ops action surface + fleet admin (M13/M14) ‖ G4 successor + SHADOW (M08, after form decision) ‖ security F01/F03/F14 (M24/M25/M27) ‖ email proof (M18) ‖ manual WhatsApp number + failure-detection procedure (M19/M32) ‖ infant-restraint decision (M23) → full preflight → owner GO → PUBLIC ON → smoke.

## Board

| # | MODULE | REGISTRY ITEMS | FULL-SYSTEM STATUS | WAVE-1 REQUIREMENT | P | EXACT BLOCKER | NEXT ACTION | EVIDENCE | OWNER NEEDED? | DEPENDENCY |
|---|---|---|---|---|---|---|---|---|---|---|
| M01 | Transfer Engine | transfer-engine | ACCEPTED (live) | REQUIRED_WAVE1 | P0 | — | none; the seat rule lands through thte_pricing_rules (M03), not as an engine change | discovery (recorded Production evidence 2026-10-05/06, not a live check) | no | — |
| M02 | T1 + booking-status lineage (G1, A1, PI, REGION-S1, A2, R74, A3) | t1-booking-status; vehicle-category (A1); passenger-capacity (A2); luggage-capacity (A3); location-mapping (REGION-S1/R74); multichannel-ingestion (T1 intake) | ACCEPTED (not live) | REQUIRED_WAVE1 | P0 | not deployed: needs the Phase D re-pin (M30) and the W-RUNTIME window (M31) | finalize Phase D after the seats REVIEW_GO | Lane E GO / GO_CONDITIONAL: A1 71a0d414, PI 0312f455, REGION-S1 e1a11cec, A2 3f6ec913, R74 be70a720, A3 0f32a15d | W-RUNTIME window GO | M03, M28, M30 |
| M03 | Typed seats (Infant / Child / Booster) | typed-seat-addons | BUILT_NEEDS_REVIEW (e5deb884 REVIEW_GO_CONDITIONAL 01:22Z; successor SEATS-S1 building) | REQUIRED_WAVE1 if seats are sold | P0 if sold | SEATS-S1: M1 array field must be INVALID; L1 gate token; OQ-1 = B (price only T1 typed requests) | Lane C builds SEATS-S1 (dispatched 01:29Z), then Lane E reviews | booking-e-review-seats-20261008T012220Z (12/14 PASS; 0 blocking, 2 medium, 3 low) | LIVE-2 Q4; SEATS-OQ-1 default B (owner may override) | A3 0f32a15d |
| M04 | Typed driver-seat projection | typed-seat-addons; driver-projection | MISSING (driver surface shows the total only) | REQUIRED_WAVE1 if seats are sold (hard gate TYPED_DRIVER_SEAT_PROJECTION) | P0 conditional | not built; the driver surface is pinned | writer successor after Phase D (needs writer-lane capacity) | gate in OWNER-DIRECTIVE-TYPED-SEATS-REVIEW-v1 | no | M03, M16, M30 |
| M05 | Rates G3 + Marsa N/S + W-RATES package | r3-rates; marsa-pricing; w-rates-package | ACCEPTED (reviewed, not executed; runbook DRAFT) | REQUIRED_WAVE1 | P0 | W-RUNTIME must land first; runbook still DRAFT | refresh the runbook after Phase D; then the W-RATES window | G3 S3 0a5deb49 / S4 4662464c / S5 85ddff2c REVIEW_GO | W-RATES window GO | M02, M06, M31 |
| M06 | Vehicle config B2 | vehicle-category; luggage-capacity | MISSING (plan received (pricing-b2-plan-20261008T001017Z)) | REQUIRED_WAVE1 | P0 | live luggage meta 81 = 12 / 82 = 35 vs owner 16 / 40; Coach pax 35 vs 40; Comfort vehicle absent | owner B2 inputs (LIVE-2 Q8), then Lane F builds, then Lane E reviews | A3-C2; B2 plan event | yes: Comfort title/slug, Comfort seat headcount, fleet bag capacity confirmation | — |
| M07 | Location coverage | location-mapping | PARTIAL (75–78 and Cairo) | NOT_REQUIRED_WAVE1 (unmapped routes stay REQUEST_ONLY, fail-closed) | P1 | coverage partial | owner names the Wave-1 auto-bookable routes (LIVE-2 Q5) | REGION-S1 e1a11cec; R74 be70a720 | LIVE-2 Q5: route scope | M02 |
| M08 | Public booking G4 (form choice, mount, priced upgrade) | g4-public-booking; luggage-capacity (upgrade UX) | PARTIAL (22f4e846 GO_CONDITIONAL; out of step with the lineage) | REQUIRED_WAVE1 if G4 is the public form | P0 | form decision; 10-item successor delta (typed seats, seat-line parity, luggage, infants, id-map never 74, vehicle-category preview binding, pre-PI test pins, ...) | owner form decision, then a G4 successor writer, then Lane E, then SHADOW | G4-SUCCESSOR-22f4e846-INGEST-v1; A3-C1; R74-C2 | LIVE-2 Q2: T1 shortcode vs G4 | M02, M03, M23, M30 |
| M09 | Transfer Booking (TB) plugin | — (board row; sub-feature Channel Imports) | POST_LAUNCH (OFF) | NOT_REQUIRED_WAVE1 (the Wave-1 path is T1 → T2) | P2 | L1 fail-open (A3-L1) | after Wave 1 | A3 L1; discovery | no | M02 |
| M10 | WooCommerce T2 | woocommerce-integration | ACCEPTED (live (recorded evidence)) | REQUIRED_WAVE1 | P1 | the lineage re-price needs review; covered by Phase D and preflight | Phase D + preflight | discovery; T2 ON evidence 2026-10-05/06 | no | M30 |
| M11 | Payments (COD Wave 1 / gateway later) | payments | PARTIAL (COD works; no gateway, no refunds) | REQUIRED_WAVE1 (COD only) | P1 | owner has not confirmed COD-only | LIVE-2 Q3 | discovery | yes: COD-only | — |
| M12 | Payments reconciliation | payments | PARTIAL | NOT_REQUIRED_WAVE1 | P1 | — | after Wave 1 | Registry | later | M11 |
| M13 | Ops dispatch & job lifecycle | ops-workflow | PARTIAL (no live action surface) | REQUIRED_WAVE1 | P0 | no screen / REST / CLI to assign a driver or vehicle, or to advance or close jobs; the F admin UI (00f57fb4, 792f4e23, ab4d235b) is off-lineage | writer: bring the F admin UI into the lineage, then Lane E (needs writer-lane capacity) | discovery gap 2 | no | M02, M14 |
| M14 | Drivers / suppliers / fleet registers + accounts | drivers-suppliers-mgmt | PARTIAL (fleet admin MISSING; registers presumably empty) | REQUIRED_WAVE1 | P0 | no fleet admin; no driver accounts; no register data | writer: fleet admin; owner: register data | discovery gap 3 | yes: driver / vehicle / supplier data and accounts (LIVE-2 Q9) | M13 |
| M15 | Ops dashboard + booking-status page | ops-dashboard | PARTIAL (read-only) | REQUIRED_WAVE1 | P0 | G1 status is not live (needs W-RUNTIME) | after W-RUNTIME; end-to-end check at preflight | discovery | no | M02, M31 |
| M16 | Driver / rep projection | driver-projection | PARTIAL (no screen; no driver accounts; DriverSheetProjection orphan) | REQUIRED_WAVE1 | P1 (P0 if there is no manual fallback) | owner choice pending | LIVE-2 Q6 | discovery | yes: driver sheet vs manual WhatsApp | M14 |
| M17 | Reservations / back-office | ops-workflow | BLOCKED (TB OFF) | NOT_REQUIRED_WAVE1 | P1 | TB OFF | after Wave 1 | discovery | later | M09 |
| M18 | Customer confirmation + Ops notice email | email | PARTIAL (Woo defaults over PHP mail() only; comms not deployed; no SMTP) | REQUIRED_WAVE1 | P0 | delivery unverified; provider decision open | owner D-03 or accept Woo defaults, then prove it with a TEST-DO-NOT-CONTACT order | discovery gap 4 | yes: LIVE-2 Q7 | M31 |
| M19 | WhatsApp | whatsapp | PARTIAL (manual wa.me exists; API is an external dependency) | REQUIRED_WAVE1 (manual) | P0 manual / P2 API | the manual number is a placeholder in the legacy search template; the thank-you link shows only in test mode | owner supplies the Ops WhatsApp number; a writer puts it on every surface | discovery gap 8 | yes: Ops WhatsApp number (LIVE-2 Q10) | M08 |
| M20 | Permit workflow (interim REQUEST_ONLY) | permit-security | ACCEPTED (not live) | REQUIRED_WAVE1 (fail-closed) | P0 | not deployed (rides W-RUNTIME) | Phase D | PI 0312f455; G5 adopted | no | M30, M31 |
| M21 | Secure passport handling | secure-passport | MISSING | NOT_REQUIRED_WAVE1 | P1 | — | design a successor after the Wave-1 P0 items | G5 | later | — |
| M22 | Secure permit export (+ inquiry permit fields, inquiry → booking link) | secure-permit-export | MISSING | NOT_REQUIRED_WAVE1 | P1 | — | after M21 | G5 | later | M21 |
| M23 | Infant restraint compliance | — (launch gate COMPLIANCE-INFANT-RESTRAINT) | BLOCKED (decision packet ready) | REQUIRED_WAVE1 gate (if infants or seats are sold) | P0 | owner policy decision | INFANT-RESTRAINT-1 (LIVE-2 Q1; recommendation B) | INFANT-RESTRAINT-DECISION-PACKET-v1 (sha 69771a35; nothing VERIFIED) | yes: decision | M03, M08 |
| M24 | Security F01 (roles) | sec1-hardening | PARTIAL (package ready) | REQUIRED_WAVE1 | P0 | package not yet reviewed; window W-SEC1-CONFIG-1; SSH | Lane E reviews the package after seats, then owner window GO | sec1-remediation-pack-20261008T001124Z | window GO | M28 |
| M25 | Security F03 (admin 2FA) | sec1-hardening | PARTIAL (package ready) | REQUIRED_WAVE1 | P0 | method decision; owner must be present for enrollment | LIVE-2 Q11 (recommendation B + D) | sec1-remediation-pack | yes: method + window | M28 |
| M26 | Security F02 (Production files) | sec1-hardening | PARTIAL (contained (17 files return 403)) | REQUIRED_WAVE1 (stay contained) | P0 | SSH; Production exact-file deletion successor | after SSH is restored: cleanup order | W-SEC1-F02-CONTAIN-1 | deletion-window GO | M28 |
| M27 | Security F04–F13 + F14 lookup | sec1-hardening | PARTIAL (triaged) | F14 REQUIRED_WAVE1; F04–F13 do not block Public ON | P0 (F14) / P1 | F14 vulnerability lookup not done | read-only lookup (lane) | sec1-remediation-pack | no | — |
| M28 | Production SSH access | sec1-hardening (operations) | BLOCKED (handshake fails) | REQUIRED_WAVE1 | P0 | WAITING_OWNER_ACTION: nothing inspected yet (owner stopped the lane's panel navigation ~00:19Z) | owner views cPanel / WHM security pages read-only, or gives a fresh GO in the SEC-1 chat for read-only viewing | sec1-ssh-access-check-20261008T011858Z | yes: read-only view or GO (no unblock) | — |
| M29 | Core contracts 1.0.7 | core-contracts | BUILT_NEEDS_REVIEW | REQUIRED_WAVE1 | P0 | #100–#104 review; vehicle-category seam row missing | part of the Phase D order | discovery | no | M30 |
| M30 | Release / Phase D re-pin | release-governance | BUILT_NEEDS_REVIEW (successor MISSING) | REQUIRED_WAVE1 | P0 | must pin SEATS-S1 (not e5deb884); 13 files differ; payload 23 → 27 / 29 | Lane B prepares on A3, adds SEATS-L3 to the runbook, freezes after the SEATS-S1 GO, then Lane E reviews | discovery gap 1; seats review | no | M03 |
| M31 | Windows: W-RUNTIME / W-RATES / G4 SHADOW / PUBLIC ON | w-runtime-readiness; w-rates-readiness; public-booking-readiness; w-rates-package | BLOCKED | REQUIRED_WAVE1 | P0 | Phase D; SSH; owner windows | runbook refresh after Phase D | — | window GO (each) | M28, M30 |
| M32 | Monitoring / failure detection | monitoring-evidence | PARTIAL (no alerting for a failed booking, email or payment) | REQUIRED_WAVE1 (manual procedure) | P0 manual / P1 | no failure-detection procedure | write the manual failure-detection procedure | discovery gap 8 | no | M18 |
| M33 | PII / privacy | pii-privacy | PARTIAL | NOT_REQUIRED_WAVE1 | P1 | D-16 open | after Wave 1 | Registry | D-16 (later) | — |
| M34 | Ingestion / AI parsing | multichannel-ingestion; ai-parser | PARTIAL (parsing MISSING) | NOT_REQUIRED_WAVE1 | P1/P2 | — | after Wave 1 | discovery | later | — |
| M35 | CRM / upselling | crm; upselling | PARTIAL (upselling MISSING) | NOT_REQUIRED_WAVE1 | P1 | — | after Wave 1 | discovery | later | — |
| M36 | AI Ops / AI CRM-upsell | ai-ops; ai-crm-upsell | PARTIAL (AI CRM-upsell BUILT_NEEDS_REVIEW, not deployed) | NOT_REQUIRED_WAVE1 | P2 | D-07 | after Wave 1 | discovery | D-07 (later) | M35 |
| M37 | Revenue / KPIs / reporting | revenue-profitability; kpis-reporting | PARTIAL | NOT_REQUIRED_WAVE1 | P1 | D-10 | after Wave 1 | Registry | D-10 (later) | M12 |
| M38 | Tours / activities | tours-activities | PARTIAL (tours live) | NOT_REQUIRED_WAVE1 | P1 | — | after Wave 1 | discovery | later | — |
| M39 | Hotels / packages | hotels-packages | PARTIAL (packages MISSING) | NOT_REQUIRED_WAVE1 | P1 | — | after Wave 1 | discovery | later | — |
| M40 | B2B / agents | b2b-suppliers-agents | MISSING (agent-portal mock) | NOT_REQUIRED_WAVE1 | P1 | — | after Wave 1 | discovery | later | M14 |
| M41 | Frontend / premium UI | frontend-architecture; premium-ui | PARTIAL (ACCEPTED live base; 5ec1b490 BUILT_NEEDS_REVIEW; reskin PARTIAL) | NOT_REQUIRED_WAVE1 (form mount is in M08) | P1 | — | after Wave 1 | discovery | later | — |
| M42 | Three.js | threejs | POST_LAUNCH (MISSING) | NOT_REQUIRED_WAVE1 | P2 | — | — | Registry | — | — |
| M43 | Content OS (Lane G) | — (board-only) | BUILT_NEEDS_REVIEW (activation BLOCKED) | NOT_REQUIRED_WAVE1 | P2 | activation blocked | after Wave 1 | Content OS records | later | — |
| M44 | Travel OS / dashboard | travel-os-control-center | ACCEPTED (live; Control Center repo is external) | — | P2 | — | DUX refinements parked | DUX Phase 2 | — | — |

## Feature Registry reconciliation (45 / 45)

| # | REGISTRY ITEM | BOARD MODULE(S) |
|---|---|---|
| 1 | travel-os-control-center | M44 |
| 2 | release-governance | M30 |
| 3 | core-contracts | M29 |
| 4 | transfer-engine | M01 |
| 5 | t1-booking-status | M02 |
| 6 | vehicle-category | M02, M06 |
| 7 | passenger-capacity | M02 |
| 8 | luggage-capacity | M02, M06, M08 |
| 9 | r3-rates | M05 |
| 10 | marsa-pricing | M05 |
| 11 | location-mapping | M02, M07 |
| 12 | w-rates-package | M05, M31 |
| 13 | g4-public-booking | M08 |
| 14 | woocommerce-integration | M10 |
| 15 | ops-workflow | M13, M17 |
| 16 | permit-security | M20 |
| 17 | secure-passport | M21 |
| 18 | secure-permit-export | M22 |
| 19 | typed-seat-addons | M03, M04 |
| 20 | driver-projection | M04, M16 |
| 21 | ops-dashboard | M15 |
| 22 | whatsapp | M19 |
| 23 | email | M18 |
| 24 | crm | M35 |
| 25 | upselling | M35 |
| 26 | tours-activities | M38 |
| 27 | hotels-packages | M39 |
| 28 | b2b-suppliers-agents | M40 |
| 29 | drivers-suppliers-mgmt | M14 |
| 30 | payments | M11, M12 |
| 31 | revenue-profitability | M37 |
| 32 | kpis-reporting | M37 |
| 33 | ai-parser | M34 |
| 34 | ai-ops | M36 |
| 35 | ai-crm-upsell | M36 |
| 36 | multichannel-ingestion | M02, M34 |
| 37 | frontend-architecture | M41 |
| 38 | premium-ui | M41 |
| 39 | threejs | M42 |
| 40 | sec1-hardening | M24, M25, M26, M27, M28 |
| 41 | pii-privacy | M33 |
| 42 | monitoring-evidence | M32 |
| 43 | w-runtime-readiness | M31 |
| 44 | w-rates-readiness | M31 |
| 45 | public-booking-readiness | M31 |

Board-only modules (not in the registry): M09 TB plugin, M23 infant-restraint gate, M43 Content OS. Splits: ops-workflow → M13 + M17; payments → M11 + M12; sec1-hardening → M24–M28; typed-seat-addons → M03 + M04. Control items w-runtime-readiness / w-rates-readiness / public-booking-readiness → M31; travel-os-control-center → M44.

## Corrections recorded with this board

- Registry states were stale (A2 / A3 / regions PLANNED; seats null). Each registry item now carries its board module(s) and v3 status (FEATURE-REGISTRY.json `board_v3`); progress_pct is unchanged by this reconciliation (status mapping only, no new pct evidence) and stays under the registry change_rule; no percentages are reported on this board.
- Dashboard production.t2 OFF was stale: T2 is ON per the recorded evidence of 2026-10-05/06 (not a live check).
- The G3 STOP of 2026-10-07 is superseded (S3–S5 REVIEW_GO).
- Items found that the controller was not tracking: F admin UI commits; travelhub-routing (live, Google provider); travelhub-documents (live); b6-ops legacy batch; DriverSheetProjection orphan; TB Channel Imports; agent-portal mock; site-pages / site-setup not on main HEAD; step15 / v33-cgate eaa933fd not an ancestor of G2 base a6562049; service-registry SQL migrations in no ref; stale _deployed mirror. These are folded into M13, M16, M09, M40, M41 and M30.

## Parked (not deleted)

SEC1-F02-HUMAN-CLASSIFY (optional); local F02 copy deletion (owner-run script); S-02..S-18 → SEC1-F07 inventory; backups B-01..B-04 restricted until rotation; DUX refinements; non-blocking R&D.
