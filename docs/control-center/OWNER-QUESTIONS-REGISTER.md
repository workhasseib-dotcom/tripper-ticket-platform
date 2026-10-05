# OWNER QUESTIONS REGISTER

Living register under OWNER-OPERATING-CONTRACT-v1 §1. It holds ONLY questions that genuinely need owner business or
operational judgment. Owner answers are APPROVED · DEFER · DECIDE_FOR_ME. Agent-answerable items are resolved from evidence
first and are listed separately, not counted. Reclassified per OWNER-DECISIONS-PRICING-v1 (2026-10-05T00:18Z).
Last updated 2026-10-05T00:20Z.

## OPEN OWNER QUESTIONS: 15

8 are on the Transfer launch path (T1–T8). 7 are grouped items that are not on the Transfer critical path (N1–N7).

### Transfer launch

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| T1 | Do the owner INTER_ZONE rules also apply in reverse (Sahl Hasheesh → El Gouna; Cairo → Sahl Hasheesh)? | The rules were given one-way. The reverse routes (36) are REQUEST_ONLY until decided. Base↔Zone is already symmetric by owner rule. | APPROVE reverse: same private vehicle and road; consistent with the Base↔Zone symmetry. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T2 | Release the Jaz Aquaviva pricing hold now that v2 is the selling base? | The hold (OQ-GEO-01) is MAKADI_BAY, PENDING_COMMERCIAL_APPROVAL "until a Makadi rate row is approved". v2 has a Makadi row; the workbook also lists Jaz in a second zone. | APPROVE release after the Lane E pricing-data review, priced from the v2 MAKADI_BAY row (owner zone decision OQ-GEO-01 stands); the second workbook zone entry is ignored. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T3 | Which routes count as "city/local" (H1 ≈ 6 pax) vs "outside-city" (restricted rule) for the H1/minivan? | The capacity rule depends on it; no route list defines it. | City/local = SAME_ZONE, and airport/base ↔ zone where the zone belongs to that anchor's city (e.g. HRG ↔ Hurghada, El Gouna, Sahl Hasheesh, Makadi). Everything else = outside-city. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T4 | Does an infant (0–4) occupy a seat for capacity? | Contract: age affects capacity. Restricted rule: 2 Adults + 1 Child. | Yes: every infant counts as one seat and needs a declared child seat. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T5 | CONFIRMED / PENDING SECURITY APPROVAL (H1 outside-city, 2A + 2C): who obtains it, and what happens if it is refused? | The booking is accepted; operational status is held until approval. | Ops obtains the approval. On refusal, upgrade to a Hiace at no extra charge to the customer; if none is available, cancel with full refund and notify by WhatsApp + email. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T6 | Child seats: free or fee; customer declaration | The fee meta is absent on all live vehicles (seats free today). Contract: age never changes the vehicle price. | Free for 1.0. The customer declares the number of seats; Ops confirms availability. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T7 | A party larger than the largest allowed vehicle: automatic multi-vehicle offer? | No split rule exists. | Not automatic for 1.0: REQUEST_ONLY / WhatsApp quote. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T8 | Ops confirmation for public COD bookings | Today a COD booking becomes a confirmable booking + Ops job with no explicit Ops confirmation. | Auto-confirm within contract capacity on priced routes; held statuses (T5) and REQUEST_ONLY routes need Ops confirmation. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |

### Not on the Transfer critical path (grouped; details and recommendations in the referenced packs)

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

| Item | Becomes an owner question when |
|---|---|
| Phase 3 RETRY GO (V3.3 eaa933fd; PHASE3-RETRY-GOPACK-v1) | BUILDER has published control/phase3-retry-inputs-v1 AND the controller has validated the exact retry write/read list (owner critical path steps 1–3). |

## Agent-answerable — resolve from evidence (not counted)

| Item | Owner | Status |
|---|---|---|
| Live ids 79/80/81/82 → vehicle/contract class | Lane C (read-only evidence) | ISSUED 2026-10-05T00:20Z. An owner question only if a live vehicle fits no contract class. |
| 25 workbook zones → GEO-MEMBERSHIP-v1 mapping | Lane F | ISSUED. Only genuinely ambiguous mappings become owner questions. |
| Lane F pricing-v2 Q3–Q7 | Lane F | Publish VERBATIM first; each is checked against the decisions already made. |
| OD-4 COD detail fields D-1..D-3 (Lane C commercial file) | Lane C | Publish VERBATIM; COD ONLY is decided. Only policy values no rule covers become owner questions. |
| Current live configuration facts (capacities, vehicle meta) vs contract | Lane C | Report as conformance gaps; no change. |

## Closed — OWNER-DECIDED (do not re-ask unless new contradictory evidence materially changes the decision)

| Decision | Source |
|---|---|
| THE_AllPrices_v2 = SELLING BASE (intentional even where it differs from live prices; live = comparison evidence only) | OWNER-DECISIONS-PRICING-v1 Q1 |
| FINAL SELLING PRICE = SELLING BASE + 5%, EUR, ROUND_UP_TO_WHOLE_EUR | Q1 |
| Workbook vs owner operating rule → OPERATING_RULE_WINS (Lane F regenerates; delta report to Lane E) | Q2 |
| Future anchors APPROVED: Aswan → Kom Ombo, Edfu, Abu Simbel; El Alamein → Marsa Matrouh, Alexandria (no invented prices) | Q3 |
| Phase 4 H1 (.maintenance-start safeguard) = BACKLOG; Phase 4 proceeds only with evidence of Phase 3 PASS, maintenance released, no mutation in progress | Q4 |
| Launch v1 = COD ONLY | owner 2026-10-05 |
| Infant 0–4, Child 5–11, Adult 12+ | contract §3 |
| Private Transfer price = vehicle/zone based, not per passenger; age never alters it | contract §2–§3 |
| H1/similar: city/local ≈ 6 sellable pax; outside-city = restricted rule (2A + 1C; 2A + 2C = CONFIRMED / PENDING SECURITY APPROVAL) | contract §4; owner 2026-10-05 |
| Hiace/similar 8 · Coaster 16 · large coach 40 sellable | contract §4 |
| 264-row Red Sea pack is not the pricing source | OWNER-TRANSFER-PRICING-v1 |
| INTER_ZONE price = (sum of component selling bases) × 1.05, rounded up once | controller derivation of Q1 + Q2; Lane E checks |
| Routes without a verified v2 selling-base price (incl. 33 zones without a same-zone price) = REQUEST_ONLY | Q3 rule |
| OD-GEO-5 (old-matrix fallback) = moot | Q1 |
| TKT-PAY-RECOVER-1: not linked to Phase 3 (P2 backlog) | Lane C triage + Lane E |
