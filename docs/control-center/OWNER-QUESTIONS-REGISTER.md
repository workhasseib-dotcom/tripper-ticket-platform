# OWNER QUESTIONS REGISTER

Rebuilt 2026-10-05T00:45Z, updated 2026-10-05T02:22Z (contract v3 + T10 + S1/S4/S5), 2026-10-05T06:25Z (overnight evidence: C3 raised; C2 evidence recorded), 2026-10-05T11:56Z (C1 + C3 OWNER_DECIDED) and 2026-10-05T21:54:37Z (P4-ACCEPT raised 21:42:30Z and closed by the owner), under OWNER-OPERATING-CONTRACT-v3 §1 (30c22668…) and OWNER-DECISIONS-CONSOLIDATED-v1. It holds ONLY
questions that genuinely need owner business or operational judgment. Already-answered questions are not carried forward;
agent-answerable facts are resolved from evidence and not counted. Owner answers are APPROVED · DEFER · DECIDE_FOR_ME.

## OPEN OWNER QUESTIONS — TRANSFER LAUNCH: 0

C1 and C3 closed by the owner 2026-10-05T11:55Z (OWNER-DECISIONS-C1-C3-v1). P4-ACCEPT (raised 21:42:30Z) closed by the owner "PHASE 4 FINALIZATION" (received 2026-10-05, before 21:54Z). P3 and C2 stay not counted (owner correction 2026-10-05T04:30Z).

## NOT COUNTED — scheduling / evidence states (owner correction 2026-10-05T04:30Z)

| # | State | Meaning |
|---|---|---|
| P3 | **WAITING_OWNER_AVAILABILITY** | Next Phase 3 window (W-PHASE3-4) is an availability / scheduling hold (OWNER-AVAILABILITY-HOLD-v1), not a business or technical question. When the owner returns: owner slot + named operator for the full window. |
| C2 | **EVIDENCE_REQUIRED** | Permit / passport data. Lane C evidence 04:42:58Z (C2-PERMIT-EVIDENCE cafc1afb…): PERMIT_DATA_REQUIRED = lead-traveller passport number (encrypted DocumentVault) + traveller given / family names on permit routes (+ nationality optional); COLLECTION_POINT_RECOMMENDATION = secure post-booking Ops flow; no new checkout PII fields. Missing input is evidence, not a choice: the permit authority's actual field list, from Ops. Becomes an owner question only if that list forces a business choice. |

## OPEN THEME OWNER QUESTIONS (Theme Production gate): 0

TH-1, TH-2 closed (OWNER-DECISIONS-TH1-TH2-v1); TH-3, TH-4, TH-5 closed (OWNER-DECISIONS-TH3-TH5-v1). See Closed.

## OPEN CONTENT OS OWNER QUESTIONS (workstream content_os, not launch-critical): 0

All CO-1 … CO-8 decided (OWNER-DECISIONS-CO-v1, OWNER-DECISIONS-CO4-CO5-v1). CO-4 APPROVED (no permalink migration; hub
"Egypt Travel Guide" / nav "Travel Guide" at https://www.travelhubegypt.com/travel-guide/; EN root, /ar/, /ru/); CO-5 APPROVED
(Content Studio = single SEO owner for Content Studio posts + the hub only; no Rank Math / Yoast; one emitter per field).

## PARKED OWNER QUESTIONS — NON-TRANSFER-CRITICAL: 7

Kept apart from the Transfer go-live counter (owner 2026-10-05T01:01Z). Details and recommendations are in the referenced packs.

| # | Item | Reference |
|---|---|---|
| N1 | Post-go-live security: Hajj owner ZIP secret review; Hajj residual dev files; revocation certificate on offline media (UNVERIFIED); off-host backup D-08 (NOT_BOUND); shared account isolation C6 | dashboard `core`; DECISIONS POST-GOLIVE-SEC |
| N2 | OD-5 R5P-1 301 + N-1/N-2 sign-off (R5P-1 PARKED) | dashboard `core` |
| N3 | Travel OS OS-0: repo A/B, domain, P0 infra | dashboard `os0` |
| N4 | Travel OS OS-1: OD-06, OD-19, OQ-OPS-1 | dashboard `os1` |
| N5 | Travel OS OS-2: KI defaults, OQ-P2-0..14, OD-13 | dashboard `os2` |
| N6 | Travel OS OS-3: addenda A1–A12, N-4, OQ-INT-2, OD-13, Intui OD-25A/C + sandbox request | dashboard `os3` |
| N7 | Travel OS OS-4: OQ-OPS-2, OD-12, OD-11, CR-P4-01..32, OQ-P4-1..9, KI-1..KI-12, G-36 | dashboard `os4` |

## Pending — not yet an owner question

None. (The 1.0A launch scope was REJECTED by the owner on 2026-10-05T02:20Z — OWNER-DECISIONS-S1-S4-S5-v1.)

## Agent-answerable — resolve from evidence (not counted)

| Item | Owner | Basis / status |
|---|---|---|
| Red Sea operating zone membership of every zone (formerly T3) | Lane F | Pricing r2 (273d6b4c…): 39 zones, 10 classified Red Sea; Lane E noted a Kalawy GEO leaf missing (endpoints REQUEST_ONLY). Reconcile 10 vs the earlier 11-zone PS-RS set from evidence; only a zone the evidence cannot place becomes an owner question. |
| Live ids 79/80/81/82 → Economy / Comfort / Minbus / Coaster / Bus | Lane C | Owner class definitions are now fixed; mapping from product evidence. |
| 25 workbook zones → GEO-MEMBERSHIP-v1 mapping | Lane F | In pricing-v2 r2. |
| Lane F pricing-v2 Q3–Q7 | Lane F | RESOLVED: all OWNER_DECIDED (Lane F ACK 05:32:21Z; README-R2 §6); stale questions reopened 0. |
| OD-4 COD detail fields D-1..D-3 | Lane C | Publish VERBATIM; COD_ONLY is decided. |
| SUPPLIER COST source for the required margin display before an Ops upgrade approval | Lane C (+ Travel OS evidence) | If no supplier-cost source exists, report it as a data gap; it becomes an owner question only then. |
| Live configuration facts vs v2 (capacities, statuses, vehicle meta) | Lane C | Conformance gaps; no change. |

## Closed — OWNER_DECIDED (do not reopen unless materially contradictory evidence appears)

| Decision | Source |
|---|---|
| C1 Comfort: classes Sedan · Comfort · Minivan · Minibus · Coach; Comfort = SUV / MPV / H1; COMFORT_BASE = approved SEDAN_BASE × 1.15; public = CEIL(SEDAN_BASE × 1.15 × 1.05) once; composite = sum raw Sedan legs → +15% once → +5% once → round up once; no Sedan base → no Comfort price | OWNER-DECISIONS-C1-C3-v1 |
| C3 Coach / Bus = 17–40 pax, vehicle-based: the existing Coach (workbook column K) price applies to 17–40 pax; no surcharge 36–40; no separate 40-seat price; never REQUEST_ONLY for 36–40 because of the "17-35" label | OWNER-DECISIONS-C1-C3-v1 |
| P4-ACCEPT: **PHASE 4 = PRODUCTION_ACCEPTED** (W-PHASE4-1 PASS); #457 fingerprint v2 f316451a… = the full baseline, v1 3205078e… = historical continuity only (F-457-FP-1) | W-PHASE4-1-RESULT-v1 |
| D-A unresolved region (live-priced, ≥4 h, capacity-valid, valid contact) → AUTO_CONFIRMED + PENDING_PERMIT, reason UNRESOLVED_REGION_PERMIT_FALLBACK; not REQUEST_ONLY | OWNER-DECISION-D-A-v1 |
| TH-1 APPROVED WITH PLATE PRIVACY: publish the real Hiace fleet photo + authentic decal; anonymize plates only; decal / logo / all other content unchanged | OWNER-DECISIONS-TH1-TH2-v1 |
| TH-2 APPROVED HAJJ EXTERNAL-ONLY: remove Hajj & Umrah from home search tabs; legacy Hajj page only as 302 → https://hajj.umrah.travelhubegypt.com/; no Hajj booking inside the main site | OWNER-DECISIONS-TH1-TH2-v1 |
| TH-3 APPROVED: no Hajj/Umrah 302 on the main site (NO_SOURCE_URL_FOUND); no invented source URL; external-only via theme links to https://hajj.umrah.travelhubegypt.com/ | OWNER-DECISIONS-TH3-TH5-v1 |
| TH-4 APPROVED: hidden rollback theme folder untouched (no delete / modify / expose); path recorded in pack evidence; publicly reachable instead of 403 → STOP | OWNER-DECISIONS-TH3-TH5-v1 |
| TH-5 APPROVED: no redirect or replacement routing for historical service-hajj.jpg | OWNER-DECISIONS-TH3-TH5-v1 |
| P2 APPROVED: corrected Phase 3 backup condition = newest DAILY 5/5 encrypted artifacts on the current key + checksums PASS + result OK, AND the restore-proven WEEKLY 20261004T184648Z for the code archive (never 6/6 for a daily); W-PHASE3-3 authorized, same scope d8e50086 | OWNER-DECISION-P2-W-PHASE3-3-v1 |
| S1 REJECTED: permit routes are never downgraded to REQUEST_ONLY for needing a permit; ≥ 4 h valid → AUTO_CONFIRMED + OPS_STATUS PENDING_PERMIT; replace the T1 PERMIT_ROUTE_REQUIRES_SECURE_CHECKOUT rejection via a gated change | OWNER-DECISIONS-S1-S4-S5-v1 |
| S4 REJECTED: no per-request T2 listener bypass; proper T1/T2/Public Booking path; a new T1/T2 candidate if needed, gated normally | same |
| S5 Booster: Arrival FREE already correct (preserve; not a gap); non-Arrival EUR 2 per seat in the canonical pricing engine with quote/re-price/book parity; never plugin-only; Arrival never REQUEST_ONLY | same |
| 1.0A launch scope (permit/security routes excluded from instant booking): REJECTED | same |
| T10 permit delay / refusal: customer stays AUTO_CONFIRMED; OPS_STATUS PERMIT_AT_RISK → Ops contacts the customer before pickup (reschedule once valid, or free cancellation); PERMIT_REFUSED → vehicle never moves, no charge, rebooking or free cancellation, no automatic cancel without Ops; all changes, contacts and the resolution in the audit trail; no new booking, no price change | OWNER-DECISION-T10-PERMIT-v1 |
| v3 §16 DUAL STATUS: CUSTOMER_BOOKING_STATUS separate from OPS_STATUS; lead ≥ 4 h + eligible + capacity + price → AUTO_CONFIRMED (also while permit/security is pending internally); lead < 4 h → REQUEST_ONLY / OPS_CONFIRMATION, no automatic rejection; OPS_STATUS PENDING_PERMIT / PENDING_SECURITY_APPROVAL → CONFIRMED_FOR_OPERATION / READY; no second booking, no price change | OWNER-OPERATING-CONTRACT-v3 §16 |
| T1 INTER_ZONE_REVERSE = EXPLICIT_RULE_ONLY: no inferred symmetry; a reverse without its own approved rule = REQUEST_ONLY / OPS_QUOTE | OWNER-DECISIONS-TRANSFER-LAUNCH-v1 |
| T2 Jaz Aquaviva: KEEP HOLD; Lane F may correct only the regenerated candidate when the evidence gives one unambiguous zone; no Production release outside the pricing gate | same |
| T6 BOOSTER SEAT: arrival transfers FREE; all other transfers EUR 2 per booster; booster only | same |
| T7 Group above the selected vehicle capacity: no instant booking → REQUEST_ONLY / OPS_QUOTE; no automatic multi-vehicle price in v1 | same |
| T8 (customer-facing part SUPERSEDED by contract v3 §16 — dual status + 4-hour cut-off; permit/security kept as internal OPS_STATUS) States: priced + in-zone + capacity OK → AUTO_CONFIRMED; leaving without a recorded permit → PENDING_PERMIT; permit recorded → CONFIRMED; H1 2A + 2C → PENDING_SECURITY_APPROVAL → CONFIRMED on approval; never a false auto-confirmation | same |
| P1 Phase 3 retry: GO — CONDITIONAL (lock → backup valid → R0 → V1 read-only → no drift → #457 untouched; any failure → STOP, return to owner) | same |
| Selling base source = THE_AllPrices_v2.xlsx (not supplier net cost) | v2 §3; consolidated §1 |
| +5% markup | v2 §3 |
| Whole-EUR round-up | v2 §3 |
| Composite pricing formula: sum the raw approved legs → +5% once → round once | v2 §3 |
| Operating-rule conflict authority: OPERATING_RULE_WINS (workbook = evidence only) | v2 §4 |
| Future anchors: Aswan → Kom Ombo / Edfu / Abu Simbel; El Alamein → Marsa Matrouh / Alexandria; missing price = REQUEST_ONLY | v2 §5 |
| Payment = COD_ONLY | consolidated |
| Infant 0–4 · Child 5–11 · Adult 12+ | v2 §6 |
| Infant counts as 1 passenger for occupancy | v2 §6 |
| Commercial vehicle classes: Economy · Comfort · Minbus · Coaster · Bus — RENAMED by C1 to Sedan · Comfort · Minivan · Minibus · Coach | v2 §11; consolidated §2; OWNER-DECISIONS-C1-C3-v1 |
| Comfort definition = SUV / MPV / Hyundai H1 class (was T9) | consolidated §2 |
| H1 Red Sea rule: inside the zone up to approved local capacity; leaving it 2A + 1C; 2A + 2C = PENDING_SECURITY_APPROVAL | v2 §7; consolidated §3 |
| Hiace / Minbus capacity 8 | v2 §7 |
| Coaster capacity 16 | v2 §7 |
| Bus capacity 40 | v2 §7 |
| Manual Comfort upgrade handling: no automatic upgrade engine in v1; Ops decides by availability | consolidated §2 |
| Upgrade discount ownership: OPS_SELECT {5%, 10%, 15%}; margin shown before approval; AI never chooses it (was T5) | consolidated §2–§3 |
| Security refusal: upgrade offer, no silent cancellation, no free automatic upgrade | v2 §7; consolidated §3 |
| Public Transfer v1 vs Tripper Ticket / Hotel Taxi Deck separation; statuses PENDING_PERMIT / PENDING_SECURITY_APPROVAL / CONFIRMED | v2 §8 |
| Phase 4 H1 = BACKLOG (Phase 4 only with evidence of Phase 3 PASS + maintenance released + no mutation, else STOP) | v2 §12 |
| Payment recovery (TKT-PAY-RECOVER-1) = NON_BLOCKER / P2 post-launch | consolidated §10 |
| The 264-row pack is not the pricing source; OD-GEO-5 moot | OWNER-TRANSFER-PRICING-v1 |

## Transfer / Public Booking — 2026-10-06 (decided)
| ID | Question | Decision |
|---|---|---|
| Q-T1 | SEC-1 read-only review before Public Booking ON? | **APPROVED** — read-only; non-blocking unless a genuine launch-blocking security issue is found; any fix separately gated |
| Q-T2 | Meaning of W-RUNTIME blockers 7–8 (Comfort config / Pricing R3 runtime "ready") | **APPROVED OPTION 1** — reviewed + frozen; install only in W-RATES; one change set per window |
| Q-T3 | Permit fields 1–3 scope | **CLOSED — APPROVED: every passenger in the vehicle** (DocumentVault only) |
| Q-T4 | Direction neither toward Luxor nor Cairo | **CLOSED — owner G5 rule:** CHECKPOINT_UNRESOLVED → PENDING_PERMIT → Ops manual; no automatic selection |
| Q-T4 (correction 21:46Z) | Permit journey neither provably toward Luxor nor toward Cairo → CHECKPOINT_UNRESOLVED → PENDING_PERMIT → no automatic selection → Ops manual? | **REOPENED — OPEN** (earlier "CLOSED by owner G5 rule" row is wrong); recommended APPROVED |
| Q-T4 (21:53Z) | Unresolved-direction checkpoint handling | **CLOSED — superseded by owner decision: checkpoint always selected manually by Ops; no automatic routing** (OWNER-DECISION-CHECKPOINT-MANUAL-v1) |
| Q-T5 (22:11Z) | After Ops moves a passport image into secure storage, what happens to the inbound WhatsApp / Email copy? | **OPEN** — recommended: Ops deletes the inbound copy once the secure reference is recorded (data minimisation) |
| Q-T6 (22:12Z) | #457 v2 read: authorize the approved fp457-v2.php via read-only `wp eval-file` (reporting the v2 value only; no v1 reported or compared), or require a separate v2-only method? | **OPEN** — recommended: authorize the approved method for the W-RUNTIME pre-flight read (same method that set the v2 baseline) |
| Q-T6 (22:20Z) | #457 v2 read method | **CLOSED** — authorized read-only fp457-v2.php executed; MATCH f316451a…8ccb |
| Q-T5 (22:20Z) | Inbound WhatsApp / Email passport copy | **OPEN** — interim rule: no auto-delete until approved retention policy; no internal duplication; restricted inbound access; secure document = canonical. Not a W-RUNTIME blocker; resolve before Public Booking ON |
| Q-T7 (22:20Z) | W-RUNTIME blockers 7–8: full G3 incl. pack decisions, or reviewed G3 freeze with unmapped + Marsa Alam rows explicitly REQUEST_ONLY and pack decisions as a reviewed delta before W-RATES? | **OPEN** — recommended: the second |
| Q-T5 (02:30Z) | Passport copy retention | **CLOSED — APPROVED:** same-day deletion after permit issuance; temporary handling only (OWNER-DECISIONS-QT5-QT7-v1) |
| Q-T7 (02:30Z) | G3 freeze for W-RUNTIME | **CLOSED — APPROVED option 2** |
| Q-T8 (02:30Z) | Passport number on the PERMIT EXPORT SHEET, and same-day deletion of the sheet / any Ops record holding it? | **OPEN** — recommended: yes to both |
| Q-T8 (02:36Z) | Passport number on export sheet + deletion | **CLOSED — APPROVED:** only when the authority requires it; export sheet + passport-number working copies deleted same day after permit issuance; metadata-only evidence |
| Q-T9 (02:36Z, conditional) | Non-arrival booster online: A REQUEST_ONLY for booster bookings · B disable online booster selection · C reviewed Engine/T1 correction | **PENDING FACTS** — asked only if Lane C confirms a booster can be selected online |
| Q-T9 (11:57Z) | Booster pricing | **RESOLVED — owner: EUR 2.00 per booster, all journeys / directions; implementation NOT authorized** |
| DEP-CLASS-1 (11:57Z) | Live 80/81/82 `_thte_class=comfort` + G1 H1 rule → REQUEST_ONLY / PENDING_SECURITY_APPROVAL on non-H1 vehicles leaving the Red Sea zone | **OPEN — W-RUNTIME blocker** (Lane F pack) |
| G3-PACK (11:57Z) | D-MAP · D-MARSA · D-AGREE · D-LEGACY · D-PRICE-CHECK (R3 ≈ halves live HRG airport prices) | **OPEN — before W-RATES** |
| SEC-1-ORDER (11:57Z) | Approve / send SEC-1 read-only order (draft f4cd814 never sent) | **OPEN** |
| CHILD-SEATS (11:57Z) | Online pricing of non-Booster child-seat types (currently EUR 0) | **OPEN — before Public Booking ON**, after Lane C architecture finding |
| Q-T9 (13:27Z) | Seat add-ons | **SUPERSEDED / RESOLVED:** Infant / Child / Booster, EUR 2 per seat per leg, all directions; implementation not started |
| D-PRICE-CHECK / D-LEGACY (13:27Z) | R3 lower prices; 16 legacy rows | **CLOSED:** R3 approved; legacy rows deactivated in reviewed W-RATES successor |
| D-MARSA (13:27Z) | Marsa N/S | **DECIDED IN PRINCIPLE** (distinct); **owner prices pending** after read-only extraction |
| D-MAP / D-AGREE (13:27Z) | Location mappings; 10 agreeing 63↔74 keys | **OPEN — before W-RATES** |
| VEHICLE-MATRIX-SUPERSEDES (13:27Z) | Confirm the owner matrix supersedes contract v3 §7 "H1 up to 6 pax" / G3 Comfort 6 pax | **OPEN — acknowledgement** |
| SEC-1-ORDER (13:27Z) | SEC-1 authorization | **OPEN — not granted** |
| DEP-CLASS-LANE (13:27Z) | Which lane runs the authorized DEP-CLASS-1 read-only analysis | **OPEN** |
| OD-COMPOSITION (14:12Z) | Counting rule for "N Adults + M Child(ren)" capacities | **CLOSED 14:36Z** — independent maximums (Sedan 2 / 1 / 3; Comfort in Red Sea 3 / 1 / 4, outside 2 / 1 / 3; Minivan / Minibus / Coach totals 8 / 16 / 40); infants not stated → OD-INFANT-COUNT |
| OD-PERMIT-INTERIM (14:12Z) | Permit-route T2 bookings until secure passport / permit-export capabilities exist | **CLOSED 14:36Z** — REQUEST_ONLY with safe-handling guard (OWNER-DECISIONS-OD-COMPOSITION-PERMIT-INTERIM-v1 §2) |
| VEHICLE-MATRIX-SUPERSEDES (14:12Z) | Matrix supersedes contract v3 capacity rows | **CLOSED** — owner restated the authoritative matrix incl. Comfort inside / outside |
| OD-INFANT-COUNT (14:36Z) | Do infants count toward the child maximum and the total? | **CLOSED 15:04Z — SUPERSEDED** by owner weighted capacity model (adult 1.00 / child 0.50 / infant 0.25; Sedan 2.50, Comfort outside 2.50, inside 3.50; headcount ≤ seat limit) — OWNER-CORRECTION-CAPACITY-WEIGHTED-v1 |
| OD-CHILD-CAP (15:04Z) | Does OD-COMPOSITION "children ≤ 1" still apply on top of the weighted model? | **CLOSED 15:32Z — A**: weighted model + verified seat limit is the whole rule; no children ≤ 1 |
| OD-SEAT-LIMIT (15:04Z) | Source of the per-category seat limit | **CLOSED 15:32Z — B**: read-only fleet evidence pass; conflict / missing → owner; unverified category → REQUEST_ONLY |
| OD-INTERIM-TEXT (15:06Z) | Canonical OD-PERMIT-INTERIM text | **CLOSED 15:32Z — A**: six-point text canonical → Lane B S3 + Lane E full docs range |
| OD-LUGGAGE-ABSENT (15:06Z) | Bookings without declared luggage | **CLOSED 15:32Z — A**: luggage count required; 0 valid; missing → REQUEST_ONLY; never priced |
| G3-S1-FOUR-ROWS (15:32Z) | 4 extra "old 63>74" deactivations in G3 S1 | **NOT APPROVED** — outside the set unless owner approval / mandatory evidence; owner decision only if required for the Marsa migration (pending Lane E) |
| OD-SEAT-SEDAN (15:41Z) | Sedan seat limit | **CLOSED 15:51Z** — 3 passenger positions (4 seats incl. driver); two guards: weighted ≤ 2.50 AND positions ≤ 3; lap infant = 0 positions; dedicated Infant Seat = 1 |
| OD-SEAT-COMFORT (15:41Z) | Comfort seat limit | **CLOSED 15:51Z** — from the actual verified B2 vehicle only; no "up to 6"; REQUEST_ONLY until verified |
| OD-LARGE-VEHICLE-INFANTS (15:51Z) | Lap infants vs Minivan / Minibus / Coach totals | **CLOSED 16:00Z — A**: one occupancy model, lap infants use no position on any category; operational, not legally verified |
| COMPLIANCE-INFANT-RESTRAINT (15:51Z) | Verify infant-restraint / seat-belt requirements for the operating model | **GATE ITEM — before PUBLIC BOOKING ON** (not an owner question; independent verification) |
| OD-DUX-SHADCN (15:57Z) | shadcn/ui realisation | **CLOSED 16:00Z — A**: reference-only, existing HTML/CSS/JS; no React/Tailwind for the dashboard |
| FEATURE-BASELINE (16:00Z) | Owner Feature / Module baseline table | **CLOSED 16:03Z** — supplied by owner; persisted as SYSTEM-FEATURE-COMPLETION-BASELINE-v1 + FEATURE-REGISTRY.json (45 modules) |
| OD-FEATURE-PCT-METHOD (16:10Z) | How feature % changes are sized | **CLOSED 16:23Z** — evidence-based model: baseline kept + current evidence-supported %, objective evidence only, whole %, state separate, full change trail |
| OD-MARSA-74 (16:10Z) | Legacy post 74 | **CLOSED 16:23Z** — canonical Marsa Alam North / South (marsa-alam-north / marsa-alam-south, stable codes); post 74 legacy / ambiguous → fail closed for new automatic bookings; history preserved; no silent deletion / reassignment; later reviewed retirement |
| G5-ADOPTION (16:23Z) | Owner adoption of G5 docs 14–16 | **DEFERRED by owner** — request only after the PI "approved non-sensitive procedure" is defined + independently reviewed and G5 point 5 has an authoritative reference; before W-RUNTIME |
| DEP-CLASS-1 (close 16:59Z) | Vehicle class on 80/81/82 | **CLOSED** — resolved by A1 71a0d414 (Option C provider) REVIEW_GO (vehicle-e-review-a1-20261007T154112Z); deployment with W-RUNTIME |
| DEP-CLASS-LANE (close 16:59Z) | Lane for DEP-CLASS-1 analysis | **CLOSED** — Lane V ran it; owner approved Option C (ORCHESTRATION-v1) |
| CHILD-SEATS (close 16:59Z) | Online pricing of non-Booster child seats | **CLOSED — superseded** by owner seat add-ons: Infant / Child / Booster EUR 2 per seat per leg (OWNER-LIVE-DELIVERY-LOCK; Q-T9 superseded) |
| D-MARSA (close 16:59Z) | Marsa N/S | **CLOSED** — owner final N/S prices (ORCHESTRATION-v1) + OD-MARSA-74 (canonical marsa-alam-north / -south) |
| G3-PACK (close 16:59Z) | D-MAP · D-MARSA · D-AGREE · D-LEGACY · D-PRICE-CHECK | **SPLIT** — D-LEGACY / D-PRICE-CHECK closed 13:27Z; D-MARSA closed above; D-MAP see next row; D-AGREE **OPEN** |
| D-MAP (reword 16:59Z) | Location mappings / new locations | **DEFAULT REQUEST_ONLY** — unmapped locations stay REQUEST_ONLY until a reviewed mapping step; no owner action unless the owner wants more locations bookable (excluded from the owner card) |
| D-AGREE (16:59Z) | Import the 10 agreeing 63↔74 keys (RMF ↔ post 74) | **OPEN — before W-RATES** (owner question; see DUX-CONTROL-v1 §9) |
| OD-7 (close 16:59Z) | COD capacity semantics (commercial pack OD-7) | **CLOSED — superseded** by owner capacity decisions (OD-COMPOSITION → weighted model, OD-CHILD-CAP A, OD-SEAT-SEDAN, OD-LARGE-VEHICLE-INFANTS A) |
| SEC-1-ORDER (status 16:59Z) | Send the SEC-1 read-only review order (draft f4cd814) | **OPEN — owner authorization not granted** (owner question; see DUX-CONTROL-v1 §9) |
| D-AGREE (close 17:25Z) | Import the 10 agreeing 63↔74 keys | **CLOSED — Option A (owner): superseded by OD-MARSA-74; do not import; no other import path may reintroduce post-74 automatic pricing** (OWNER-DECISIONS-D-AGREE-SEC1-v1.md §1) |
| SEC-1-ORDER (close 17:25Z) | Send the SEC-1 read-only review order | **CLOSED — Option A (owner): read-only review authorized; order v2 sent to the read-only lane** (OWNER-DECISIONS-D-AGREE-SEC1-v1.md §2; SEC-1-READONLY-REVIEW-ORDER-v2.md) |
| DUX-PREVIEW (17:25Z) | Visual acceptance of the Phase 2 dashboard preview | **OPEN — pending owner visual acceptance; live page unchanged** (OWNER-DECISIONS-D-AGREE-SEC1-v1.md §3) |
| PI-INTERIM-OPS (17:41Z) | Interim handling of permit-route Inquiries: Q1 fulfilment path (PI-M1), Q2 evidence, Q3 sheet location, Q4 structured record (PI-NSP NSP-7) | **OPEN — before W-RUNTIME execution and G5 adoption** (OWNER-QUESTION-PI-INTERIM-OPS-v1.md; Lane E booking-e-review-pi-20261007T173804Z) |
| DUX-PREVIEW (owner visual review ~17:48Z) | Visual acceptance of the Phase 2 dashboard | **OPEN — Option B (one narrow required fix): architecture APPROVED; replace "NO OWNER ACTION REQUIRED" with "NO OWNER DECISION REQUIRED", neutral when Production / sync / data not OK; polish optional. Replacement only after the independent delta review passes** (OWNER-DUX-VISUAL-REVIEW-v1.md) |
| SEC-1-ORDER (control correction ~17:48Z) | — | **remains CLOSED (Option A)**; delivery / provenance fixed (SEC-1-PROVENANCE-v1.md); not an owner question |
| PI-INTERIM-OPS (close ~18:02Z) | Interim handling of permit-route Inquiries | **CLOSED — owner Q1 role-based confirmation; Q2 no new sheets / files (REQUEST_ONLY / PENDING if an export is required); Q3 structured permit metadata only (missing fields = technical dependency); Q4 new booking via normal intake, inquiry stays the evidence record** (OWNER-DECISIONS-PI-INTERIM-OPS-DUX-v1.md §1) |
| DUX-PREVIEW (conditional approval ~18:02Z) | Visual acceptance of the Phase 2 dashboard | **CONDITIONALLY APPROVED — closes on: delta review PASS, 0 blocking, current-data smoke PASS, owner decisions reconciled, rollback recorded** (OWNER-DECISIONS-PI-INTERIM-OPS-DUX-v1.md §3) |
| G5-ADOPTION (18:48Z) | Adopt G5 docs 13–16 (c9fd8930..44018ffc, S3 + S4 REVIEW_GO) | **OPEN — before W-RUNTIME execution** (OWNER-QUESTIONS-G5-ADOPTION-REGION74-v1.md) |
| OD-REGION-74 (18:48Z) | Keep post 74 region id entry (rates-only protection) or make it unresolved (second layer) — Lane E RS1-M1 | **OPEN — before W-RUNTIME** (OWNER-QUESTIONS-G5-ADOPTION-REGION74-v1.md) |
| G5-ADOPTION (close ~19:00Z) | Adopt G5 docs 13–16 | **CLOSED — Option A ADOPTED; interim stays FAIL-CLOSED; dependencies 1–4 explicit; not authorization for passport data** (OWNER-DECISIONS-G5-ADOPTION-REGION74-v1.md §1) |
| OD-REGION-74 (close ~19:00Z) | Post 74 region resolution | **CLOSED — Option B: post_id 74 → NO REGION for new classification, precedence over any Marsa tag; R74-HARDENING successor after A2 review** (OWNER-DECISIONS-G5-ADOPTION-REGION74-v1.md §2–5) |
| SEC1-F02 (19:53Z) | Passport-named image publicly reachable (17 files, 2024-10-17) — private classification + containment | **OPEN — SECURITY; recommendation A (immediate minimal containment window)** (OWNER-QUESTION-SEC1-F02-v1.md; SEC-1-RESULT-v1.md) |
| SEC1-F02 (close ~20:00Z) | Passport-named public image | **CLOSED — Option A: contain now (window W-SEC1-F02-CONTAIN-1, 17 files, exact-file block, no deletion), classify second (owner, privately)** (OWNER-DECISION-SEC1-F02-v1.md) |
| SEC1-F02 PHASE 2 (~20:25Z) | Containment write | **CONDITIONAL GO (owner) — preconditions 1–5; P1–P3 PASS, P4 independent rule check pending** (OWNER-AUTHORIZATION-SEC1-F02-PHASE2-v1.md) |
| SEC1-F02 PHASE 2 (20:42Z) | Containment write | **P4 PASS (sec1-f02-rule-review-20261007T203108Z, 0 blocking / 3 low) → lock W-SEC1-F02-CONTAIN-1 granted 20:42:11Z–21:27:11Z → Phase 2 dispatched**; result pending |
| SEC1-F02 PHASE 2 (21:10Z) | Containment write | **DONE — PASS** (one .htaccess 20:59:55Z; 17/17 blocked; no rollback; lock closed) |
| SEC1-F02-CLASSIFY (21:10Z) | Private classification of the contained image | **OPEN** — real → incident-response successor; stock → keep blocked; unsure → treat as real. Blocks PUBLIC ON |
| SEC1-F02-CLASSIFY (21:22Z) | Private classification | **CLOSED — C: unsure → precautionary treat-as-real** (content not inspected; no assertion either way); keep 17 blocked; IR successor opened (OWNER-DECISION-SEC1-F02-CLASSIFY-v1.md) |
| SEC1-F02-IR-1 (21:24Z) | IR successor scope | **OPEN** — A: read-only metadata-only assessment by the SEC-1 lane (no image content) · B: human private classification first. Recommendation A (SEC1-F02-IR-v1.md) |
| SEC1-F02-IR-1 (~21:33Z) | IR successor scope | **CLOSED — A: read-only metadata investigation** (SEC1-F02-IR-ORDER-v1.md); private evidence only; return to owner |
| SEC1-F02-IR FOLLOW-UP (~22:16Z) | Backup / local copies / visa files / classification / status | **DECIDED** (OWNER-DECISION-SEC1-F02-IR-FOLLOWUP-v1.md); open owner ACTION: SEC1-F02-HUMAN-CLASSIFY (private human classification of one representative original → REAL_PERSONAL_DOCUMENT / STOCK_SAMPLE_NON_PERSONAL / UNSURE) |
| SEC1 SENSITIVE FILE CLEANUP (~22:31Z) | Data-minimisation policy | **DECIDED** (OWNER-DECISION-SEC1-SENSITIVE-FILE-CLEANUP-v1.md); Phase A read-only dependency check + backup feasibility ordered (SEC1-CLEANUP-ORDER-v1.md) |
| SEC1-CLEANUP-SEQ-1 (22:32Z) | Delete before or after the private human classification? | **OPEN** — A: classify first (keep one representative original until SEC1-F02-HUMAN-CLASSIFY returns), then delete all NOT_REQUIRED · B: delete now per policy and accept that the human classification can no longer be done from our copies (only the restricted backup would remain). Recommendation A |
| SEC1-CLEANUP-SEQ-1 (~22:46Z) | Deletion vs human classification order | **CLOSED** — owner: delete F02 exact-file copies once the read-only dependency check proves them NOT_REQUIRED; never REQUIRED / UNKNOWN (OWNER-STATE-RECONCILIATION-SEC1-v1.md). Not to be reopened |
| SEC1-F02-HUMAN-CLASSIFY (~22:46Z) | Private human classification | **OPTIONAL / NON-BLOCKING** — not a prerequisite for deletion; kept only for the final incident disposition if useful |
| SEC1-SSH-ACCESS-1 (23:33Z) | Repeated SSH handshake failures block the Production read-only sweep | **OPEN** — A: read-only cPanel / security-status check to identify the blocking control (no change); B: wait for automatic expiry, then one read-only retry; C: run the read-only check from another authorized machine. Recommendation A |
| LIVE-SCOPE-1 (00:06Z) | What is in LIVE (P0) | **OPEN** — A Transfer public booking + Ops + confirmation email (WhatsApp manual at launch) · B + WhatsApp automation · C broader. Rec A (OWNER-QUESTIONS-BATCH-LIVE-1.md) |
| PERMIT-SCOPE-1 (00:06Z) | Permit routes at LIVE | **OPEN** — A permit bookings stay REQUEST_ONLY at launch; passport handling + permit export → P1 · B permit routes online at LIVE (both P0). Rec A |
| LIVE-SCOPE-1 (~00:11Z) | Scope | **CLOSED — C: FULL SYSTEM scope**; staged activation allowed (Wave 1 = Transfer public booking + Ops + confirmation email + manual WhatsApp); two independent board statuses |
| PERMIT-SCOPE-1 (~00:11Z) | Permit routes at launch | **CLOSED — A: REQUEST_ONLY at Wave 1**; passport handling + permit export remain required for the full system |
| SEC1-SSH-ACCESS-1 (~00:11Z) | SSH access | **CLOSED — A: read-only cPanel security-status inspection** (no change); result VERIFIED_SECURITY_BLOCK / NO_BLOCK_FOUND / UNKNOWN |
| INFANT-RESTRAINT-1 (00:27Z) | COMPLIANCE-INFANT-RESTRAINT launch policy (Wave 1) | **OPEN** — packet INFANT-RESTRAINT-DECISION-PACKET-v1.md (no claim VERIFIED; excerpts only). Options A lap + disclosure · B mandatory Infant Seat in Sedan / Comfort / Minivan, Minibus / Coach REQUEST_ONLY until fleet belt audit · C all infant bookings REQUEST_ONLY · D mandatory seats everywhere; all with a front-seat guard (no infant / child ≤ 7 in front). Rec B |
| FORM-W1 (00:41Z) | Wave-1 public booking form | **OPEN** — A T1 shortcode · B G4 · C T1 at launch, G4 replaces after review + SHADOW (owner visual acceptance of T1 form). Rec C (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| PAY-W1 (00:41Z) | Wave-1 payments | **OPEN** — A COD-only (gateway / refunds P1) · B gateway required. Rec A (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| SEATS-W1 (00:41Z) | Typed seats sold in Wave 1 | **OPEN** — A yes (subject to seats review, M04 projection, INFANT-RESTRAINT-1; fallback REQUEST_ONLY) · B REQUEST_ONLY. Rec A (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| ROUTES-W1 (00:41Z) | Auto-bookable routes in Wave 1 | **OPEN** — A both ends mapped + non-permit (fail-closed; today 75–78 + Cairo), rest REQUEST_ONLY · B owner-named narrower list. Rec A (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| DRIVER-W1 (00:41Z) | Driver dispatch in Wave 1 | **OPEN** — A manual WhatsApp by Ops via the Ops action surface; driver screen / accounts P1 · B printable driver sheet at launch. Rec A (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| EMAIL-W1 (00:41Z) | Customer confirmation + Ops notice email (D-03) | **OPEN** — A Woo defaults if a TEST-DO-NOT-CONTACT order proves inbox delivery + SPF / DKIM pass, else B · B transactional SMTP provider. Rec A-conditional (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| B2-INPUTS (00:41Z) | B2 vehicle config data | **OPEN** — (a) Comfort title / slug · (b) Comfort physical seat headcount · (c) confirm Minibus / Coach carry 16 / 40 bags. Owner data (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| REGISTERS-W1 (00:41Z) | Driver / vehicle / supplier records + Ops accounts | **OPEN** — owner data entered in admin only (never Git / dashboard). Rec Ops-only accounts in Wave 1 (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| WHATSAPP-W1 (00:41Z) | Ops WhatsApp number on public surfaces | **OPEN** — owner supplies the business number; placed via configuration (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| F03-2FA (00:41Z) | Admin 2FA method | **OPEN** — B Two Factor + enforcement mu-plugin + D cPanel 2FA (rec) · C WP 2FA; window W-SEC1-2FA-1 with owner present (OWNER-QUESTIONS-BATCH-LIVE-2.md) |
| SEATS-OQ-1 (01:29Z) | Generic engine widget / REST child-seat pricing from W-RUNTIME | **CONTROLLER DEFAULT B** (only T1 typed requests priced; engine untouched) — owner may override: A accept display-only charge · C hide the generic widget input |
| SEC1-SSH-ACCESS-1 owner action (01:29Z) | Read-only security view | **OWNER ACTION** — view cPanel / WHM security pages read-only (Imunify360 incidents, cPHulk history, firewall deny list) for the SSH window 2026-10-07 21:30–23:00Z, or GO in the SEC-1 chat for read-only viewing; no unblock |
| SEATS-OQ-1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **CLOSED — OWNER B** (01:36Z directive) |
| SEATS-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **CLOSED** — seats proceed in Wave 1 subject to gates (directive) |
| ROUTES-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **CLOSED** — existing fail-closed rule (mapped + non-permit auto; rest REQUEST_ONLY) |
| DRIVER-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DELEGATED / DECIDED** — M13 recorded assignment + manual WhatsApp job text; no driver accounts in Wave 1 |
| EMAIL-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DELEGATED** — technical mail-path test (clone first; Production proof needs window GO) |
| FORM-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DELEGATED** — public form technical equivalence report first; not an owner question until evidence exists |
| F03-2FA (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DELEGATED** — security team chooses (default B + D); owner only for enrollment / recovery custody / window |
| B2-INPUTS (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DATA INPUT REQUIRED** — actual fleet evidence |
| REGISTERS-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DATA INPUT REQUIRED** — operational records in the M14 admin |
| WHATSAPP-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **DATA INPUT REQUIRED** — number + receiving role + coverage |
| PAY-W1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **OPEN — GENUINE OWNER DECISION** |
| INFANT-RESTRAINT-1 (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **OPEN — GENUINE OWNER DECISION** (interim business / safety policy only) |
| SEC1-SSH-ACCESS-1 owner action (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **WITHDRAWN** — SEC-1 authorized for the read-only check; no owner investigation |
| SEC1-F02-LOCAL-DELETE (01:38Z) | LIVE-2 reclassification (OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md) | **PARKED** — approved in principle; not on the critical path |
| OQ-TH1-STAFF-SCOPE (2026-10-08) | M14 / Operations | **OPEN** — Should plate redaction (TH-1) also cover the Operations staff / driver projection? Today the existing OperationsIntegration::safeVehicleProjection still shows the plate; this is unchanged by M14 (Lane E review point 2) |
| OQ-D16-CONTACT-RETENTION (2026-10-08) | M14 / privacy | **OPEN** — Retention period for the staff-contacts register (WhatsApp / phone; erase = tombstone). Must close before Production use of the contacts register (Lane E review point 4) |
| OQ-AR-COPY-O1-O6 (2026-10-08) | Public booking AR / RTL | **OPEN** — Arabic copy draft (sha d6340f5b…):<br>O1 brand form in Arabic;<br>O2 Ops WhatsApp message language;<br>O3 currency display (EUR code or Arabic word);<br>O4 Western or Arabic-Indic digits;<br>O5 Arabic term for Booster seat;<br>O6 copy source (plugin-local table or thc-i18n keys) |
| OQ-THC-I18N-AR-CORRUPT (2026-10-08) | Live site content (observed) | **OPEN (observation)** — Lane V reports that thc-i18n dict/ar.php footer.trust_text contains corrupted non-Arabic (Chinese) characters, in the deployed-copy source. Whether the live Arabic footer shows them is NOT VERIFIED. Fixing it needs a content successor and a deployment GO |
| OQ-DRIVER-W1-COPY (2026-10-08) | M04 / G06 | **OPEN** — Owner approval needed for the exact DRIVER-W1 driver-facing WhatsApp wording before Wave-1 use (Lane C draft in the M04 pack, 98068128): English-only template; fixed block Infant Seat / Child Seat / Booster; the line "SEAT DETAILS NOT CONFIRMED - DO NOT DEPART WITHOUT OPS CONFIRMATION"; field labels (Lane E condition M04-C2) |
| OQ-G4-EN-COPY (2026-10-08) | Public booking G4 S2 | **OPEN** — Owner approval needed for the new customer-facing English copy in G4 S2 (seat / luggage labels and errors; "Travelling with an infant: our team prepares this transfer with you personally."; the Comfort label without "(up to 6)"). Review it together with the Arabic copy (Lane E G4S2-L3) |
| OQ-PD-OQ1-INFANT-AT-WRUNTIME (2026-10-08) | W-RUNTIME owner GO (G04); G17 / G22 | **ANSWERED: B** (OWNER-PD-OQ1-B, ~17:33Z; interim only; INFANT-RESTRAINT-1 stays OPEN) — Lane E (booking-e-review-phase-d-20261008T164945Z): after W-RUNTIME, the live T1 form accepts infants and AUTO-confirms lap infants within the A2 / A3 guards. Today it cannot record infants at all. INFANT-RESTRAINT-1 is OPEN.<br>Option A: accept the A2 lap-infant model on the live T1 from W-RUNTIME.<br>Option B: a T1 interim successor that makes infants > 0 REQUEST_ONLY until INFANT-RESTRAINT-1 is decided (consistent with G4).<br>Lane E recommends deciding before the window; B keeps INFANT-RESTRAINT-1 genuinely open.<br>The controller does not infer a choice. It blocks the W-RUNTIME owner GO, not the Phase D review. |
| OQ-PD-OQ1-B-OPS-PROCEED (2026-10-08) | M13 (G07) / G22 / OWNER-PD-OQ1-B | **SUPERSEDED ~18:53Z by OWNER-CLARIFICATION-TRANSFER-CAPACITY-COLLECTION-v1 (normal booking + dispatch within capacity). Was: ANSWERED: NO** (OWNER-PD-OQ1-B-OPS-PROCEED-NO, ~17:38Z) — The M13 candidate (ops-m13-slot-request-20261008T170945Z) holds infant bookings: assign / confirm / readiness are blocked until an explicit, audited Ops PROCEED with a reason. Under PD-OQ1 = B, "unresolved infant bookings must not become confirmed or dispatchable through a manual bypass". Question: does an explicit audited Ops PROCEED (after Ops has arranged the infant restraint with the customer) count as RESOLVING the request, or must infant bookings stay unconfirmable / undispatchable until INFANT-RESTRAINT-1 is decided? The controller does not infer the answer. |
| OQ-T1-MALFORMED-INFANT (2026-10-08) | G17 / T1-INF-RO | **ANSWERED (~18:50Z, OWNER-CLARIFICATION-TRANSFER-CAPACITY-COLLECTION-v1): invalid input stays a form error; missing input requires correction.** Original question: A visibly malformed infant value on the T1 form ('-1', 'x', '1.5', '61') today gets a FORM ERROR: nothing is created and it is never AUTO_CONFIRMED (fail-closed). Alternative: route it to REQUEST_ONLY (an Inquiry) so the lead is kept, at the cost of changing TransferIntakeValidation (a pinned payload row). Controller default in the successor: keep the form error (trig_01QVMdSXKR3PfuaAG37uaqxe). Owner may answer KEEP_FORM_ERROR / ROUTE_TO_REQUEST_ONLY. |
| OQ-D22-COD-OPS-COLLECT (2026-10-08) | G07 / PAY-W1 / access control | **ANSWERED (~18:50Z; detail OQ-4 / OQ-5 / OQ-9 answered ~19:13Z in OWNER-DECISIONS-COD-COLLECTION-v1): the driver collects; Ops records driver, booking, amount and collection time through the smallest audited workflow; no driver accounts; any permission change is reviewed first (Lane F proposal trig_01E8AK7EZssdFFgq7PndAXKq).** Original question: M13 e2e finding D22: recording a cash-on-delivery collection needs payment.record_offline, which the C-18 authorizer grants only to the assigned resource (the driver's own account). Wave 1 has no driver accounts, so Ops staff cannot record COD collection today; the ledger stays UNPAID and nothing is written. Pre-existing, outside M13. Needs the owner's PAY-W1 / collection policy: who records COD in Wave 1. |

| OQ-10 (2026-10-08) | G16 / G18 / COD | **OPEN — blocks COD WRITE.** When Ops records a driver collection, the customer would receive the payment_received message (comms Mappings.php:33 / :184; possibly TWO messages, because both payment.collected_offline and payment.received fire). Keep one message, suppress it, or de-duplicate? Comms is not deployed today (G18; REPORTED_BY_LANE). Source: ops-cod-proposal-v2-20261008T193723Z; confirmed by Lane E. |
| OQ-11 (2026-10-08) | G16 / COD | **OPEN — blocks COD WRITE.** Who may OPEN a collection dispute (which marks the payment PENDING_RECONCILIATION)? E.g. Operations, Finance, or both. Finance alone decides. Source: Lane E V2-A4. |
| OQ-12 (2026-10-08) | G16 / G09 / Production | **OPEN — before Wave 1 relies on COD.** SEC-1 (2026-10-07) saw 3 Production users (administrator, owner_view, system_admin); none holds travelhub_operations or travelhub_finance. With OQ-9 = Operations only, nobody on Production could record a collection or decide a dispute until users are provisioned with those roles. Provisioning is an owner-gated Production write (authentication / user change). Source: Lane E booking-e-review-cod-proposal-v2-20261008T194126Z. |
| EZ-1..EZ-8 (2026-10-08) | G17 / TC-3 / ENTRY-ZERO-1 | **OPEN — owner.** ENTRY-ZERO-1 business choices: timing vs Public ON; channel-import, quote-conversion, REST /quotes and admin engine_args behaviour on a missing count; tours; driver-sheet wording; builder lane. Packet: ENTRY-ZERO-1-DECISION-PACKET-v1.md §6. Nothing decided by the controller. |
| LC-1..LC-8 (2026-10-08) | G17 / G07 / M13 legacy | **OPEN — owner.** Legacy L1–L5 correction choices: classes in scope; Production read-only count first (needs owner GO); future-job horizon; who records (role proposal only); how Ops obtains the count; L1 pre / post-fix boundary; fallback if no count before service; customer wording. Packet: LEGACY-INFANT-COUNT-CORRECTION-PACKET-v1.md §6. |
| EZ-F2 (2026-10-09) | G17 / TC-3 / ENTRY-ZERO | **OPEN — owner (read-only fact).** Is the thc-transfer-search flow (_deployed/mu-plugins/thc/thc-transfer-search.php) reachable on Production today? It adds transfer cart items without an infant count. Under ENTRY-ZERO 5fa494bb (fail-closed), its paid orders would NOT become bookings. If it is reachable, the EZ-5 choice (refuse vs store unknown + Ops entry) must cover it explicitly. Source: booking-e-review-entry-zero-20261009T014026Z. The controller does not check Production. **Update 02:14Z (Lane B, repo only):** the file (2e1a7ebb, loaded by thc-loader module "search") registers a PUBLIC nopriv AJAX action thc_ts_add (nonce thc_ts). Its guard comment cites "S0 guard G3", which is absent from the repo. The file is in no Step 15 deploy set. ~~If the module is active on Production, transfer cart items may be accepted today without an infant count.~~ **CORRECTED 02:37Z (Lane V, thc-ts-add-verification-20261009T022851Z):** S0 guard G3 EXISTS (ops/mu-plugins/zzz-th-s0-guards.php 3589cee4 :88-96). It removes the thc_ts_* hooks at init priority 99, and it was applied on Production on 2026-09-24 (sibling endpoints went from 200 to 400; the file was present per the 2026-10-02 snapshot). Code path: GUARDED, conditional on the kill constants. Current activation: UNDETERMINED. Read-only verification request drafted (D:/g4s2-ev/THC-TS-ADD-PROD-VERIFY-REQUEST-DRAFT.md 9a1f6016: R1 hashes, R2 constants / options / hooks, R3 count only). Owner decision: GO for a read-only window, or not. No bypass is claimed. |
| EZ-E5-BREADTH (2026-10-09) | G17 / ENTRY-ZERO | **OPEN — owner.** ENTRY-ZERO E5 refuses quote → booking conversion for ANY priced non-fee line without a valid party infant count, in all quote domains. That includes hotel / tour lines and party-less service lines, such as a representative. The alternative is to limit it to transfer or party-bearing lines. The built default is all domains. A change needs a reviewed code change. Source: entry-zero-frozen-20261009T013208Z; Lane E EZ-O1. |
| M13L-C1-INTERIM (2026-10-09) | G07 / G17 / M13 | **OPEN — owner (only if needed).** Until the Lane C infant-evidence provider is built and reviewed, M13 ee2ea9de holds EVERY transfer-booking zero, including validated new zeros, as INFANT_COUNT_UNVERIFIED. The default path is to build the provider (ordered to Lane C, trig_01CdKUjr82vh9wCMn3v2uS1e). The owner would only need to decide if M13 had to deploy before the provider: in that case, explicitly accept the interim hold of all transfer zeros. Source: booking-e-review-m13-legacy-20261009T015938Z. |
| LC-6 refined (2026-10-09) | G07 / G17 / M13 | **OPEN — owner.** How a post-fix keyless sealed-T1 zero is told from a pre-fix one. Built default: (b) hold every keyless T1 zero, which means Ops must record a count for every zero-infant T1 / G4 booking after Public ON. Recommended by Lane F and Lane E: (d) a Lane C T1 successor seals `infants` explicitly when 0. This changes T1 row 29 and needs its own review and e2e. Alternatives: (c) a constant set false only if LC-2 shows no pre-fix T1 line, T1-CAP-INF deploys before Public ON and the EZ-F1 guard is enforced; (a) a timestamp rule, not built. Source: ops-m13-legacy-frozen-20261009T014340Z. |
| BOUNDARY-WRITE-FACT (2026-10-09) | G07 / G17 / ENTRY-ZERO / M13 | **OPEN — owner (pending the Lane C proposal + Lane F concurrence).** Codex and Lane E found NO existing stored fact that separates a corrected-path explicit 0 from a historical / defaulted 0: the T1 sealed shapes are identical, and TB book-path REST input is not stored. The minimal route proposed by Lane E is a write-time change, T1 seals `infants` explicitly incl. 0 (LC-6 (d)), plus an analogous provenance fact for TB persisted quote requests. This would supersede T1-CAP-INF rows inside Phase D 51f33b5c and trigger re-review and e2e. Without it, proof 1 (a new explicit zero progresses normally) cannot be met. The concrete proposal is coming from Lane C; the owner approves or chooses an alternative. **UPDATE 02:55Z:** Lane C proposal v2 (provider-boundary-proposal-v2-20261009T025000Z) confirms that NO existing field separates the zeros. It proposes two owner-approval successors, NOT built. **S-T1** (= LC-6 (d)): TIV :105 seals infants when >= 0, row 28 only; supersedes 4ebd9f6d and the Phase D T rows; re-review + Codex + T1-CAP-INF e2e. **S-TB**: QuoteService persists _input_infants_key = true; supersedes 5fa494bb. In both, historical records stay held, with no cutover and no backfill. Lane E: DESIGN ACCEPTABLE. Lane F concurrence pending. Without S-T1 / S-TB, every new zero-infant T1 / G4 / TB booking needs an Ops-recorded count before dispatch. |
| BC3-C1-LAP-INFANT-BOUND (2026-10-09) | G17 / M13 / INFANT-RESTRAINT-1 | **OPEN — owner.** After the M13 consumer successor 1653bc7f aligns the infant maximum to 99 (party.v1 / E1), no dispatch or capacity gate bounds a trusted LAP-infant count. Lap infants take 0 positions per the owner rule. Intake bounds exist only at T1 (adults + children + infants ≤ 60) and the TB vehicle pax check. A channel import / quote conversion / operator booking with, e.g., 2 adults + 75 lap infants would be trusted and dispatchable. Is a plausibility rule wanted, e.g. lap infants ≤ adults? It relates to the open INFANT-RESTRAINT-1. Source: booking-e-review-m13-consumer-bc3-20261009T045516Z. Not implemented by assumption. |
| DREG-RB-1 (2026-10-09) | G08 / D-REG / C-18 | **OPEN — owner.** Lane F fixtures 67ef0d90 show that a code-only D-REG rollback (tables, rows and schema ledger kept) leaves fleet, field-personnel and suppliers "not current": health STORAGE_READY false and **suppliers supplier-request / cost writers withheld** until resolved. Fail-closed, no data loss. Options: (a) accept the degraded suppliers state for the rollback window; (b) a reviewed, audited ledger compensation step in the rollback tool (a Production ledger write, needing its own GO at rollback time); (c) roll D-REG back only as part of the full reverse sequence after U3 (still degraded afterwards without (b)). Controller view: (b) is the only option that restores supplier writers, at the cost of a ledger write; (a) is the zero-write fallback. Not chosen by assumption; the tool will STOP and hand over. Source: m14-backcompat-fixtures-20261009T055555Z. |
| LANE-C-BLOCKED-ASKUSERQUESTION (2026-10-09) | process | **OWNER ACTION in Lane C's own chat.** At 04:51Z Lane C's session is BLOCKED on an AskUserQuestion permission prompt. Its content is not visible to the controller. The S-T1 build (BUILD-GATE 1), the addendum (A2 S-TB fix spec) and the S2 / U2p implementation wait on it. The controller does not answer lane prompts. |
| COPY-INF-1 (2026-10-08) | G17 / copy | **OPEN — owner copy sign-off.** Proposed label "Number of infants / عدد الرضّع" is AVAILABLE (owner ~22:14Z); NO sign-off implied. The INFANTS_MISSING correction message (EN / AR) and removal of the unreachable INFANTS_NOT_CARRIED_ONLINE line remain for the copy review. |
