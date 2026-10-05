# OWNER QUESTIONS REGISTER

Living register under OWNER-OPERATING-CONTRACT-v2 §1. It holds ONLY questions that genuinely need owner business or
operational judgment. Owner answers are APPROVED · DEFER · DECIDE_FOR_ME. Agent-answerable items are resolved from evidence
first and are listed separately, not counted. Reclassified for contract v2 on 2026-10-05T00:34Z.

## OPEN OWNER QUESTIONS: 15

8 are on the Transfer launch path (T1–T3, T5–T9). 7 are grouped items that are not on the Transfer critical path (N1–N7).
T4 is closed by v2. T3, T5 and T8 were narrowed by v2.

### Transfer launch

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| T1 | Do the owner INTER_ZONE rules also apply in reverse (Sahl Hasheesh → El Gouna; Cairo → Sahl Hasheesh)? | The rules were given one-way. The reverse routes (36) are REQUEST_ONLY until decided. Base↔Zone is already symmetric. | APPROVE reverse: same private vehicle and road; consistent with the Base↔Zone symmetry. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T2 | Release the Jaz Aquaviva pricing hold now that v2 is the selling base? | The hold (OQ-GEO-01) is MAKADI_BAY, PENDING_COMMERCIAL_APPROVAL "until a Makadi rate row is approved". v2 has a Makadi row; the workbook also lists Jaz in a second zone. | APPROVE release after the Lane E pricing-data review, priced from the v2 MAKADI_BAY row (owner zone decision OQ-GEO-01 stands); the second workbook zone entry is ignored. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T3 | Boundary of the **Red Sea operating zone** (v2 §7: the H1 restriction and the permit statuses apply when a movement leaves it) | No document defines the boundary. Sharm El Sheikh / South Sinai is on the Red Sea coast but in another governorate. | Red Sea operating zone = the Red Sea Governorate coast (El Gouna, Hurghada, Sahl Hasheesh, Makadi, Soma Bay, Safaga, El Quseir, Marsa Alam; airports HRG and RMF). Luxor, Aswan, Cairo, North Coast and Sinai are outside it. South Sinai (SSH) is treated as its own operating zone with the same leave-the-zone rule. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T5 | Discount selection policy within the authorized 5–15% for an upgrade after a security refusal (v2 §7: "separate commercial rule") | The range is decided; how a specific % is picked is not. | For launch: a fixed 10% default, set by Ops; going below 5% or above 15% is impossible; any other % within the range needs owner approval per case. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T6 | Child seats: free or fee; customer declaration | The fee meta is absent on all live vehicles (seats free today). Age never changes the vehicle price. | Free for 1.0. The customer declares the number of seats; Ops confirms availability. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T7 | A party larger than the largest allowed vehicle: automatic multi-vehicle offer? | No split rule exists. | Not automatic for 1.0: REQUEST_ONLY / WhatsApp quote. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T8 | Which public bookings may auto-CONFIRM, and who moves PENDING_PERMIT → CONFIRMED? | v2 §8: statuses PENDING_PERMIT / PENDING_SECURITY_APPROVAL / CONFIRMED; never auto-confirm a movement that still needs approval. | Auto-CONFIRMED only for priced routes inside the Red Sea operating zone within capacity. Every movement leaving the zone starts PENDING_PERMIT (plus PENDING_SECURITY_APPROVAL for H1 2A + 2C); Ops sets CONFIRMED once the permit/approval is in hand. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T9 | Physical vehicle mapping of the commercial class **Comfort** (v2 §11) | Commercial classes: Economy · Comfort · Minbus · Coaster · Bus. Live has 4 vehicles (79–82, pax 3/8/16/35); their physical identity is being resolved by Lane C from evidence. | Economy = sedan; **Comfort = Hyundai H1 / similar minivan** (≤ 6 in-zone); Minbus = Hiace / similar (8); Coaster (16); Bus = large coach (40). If Lane C's evidence contradicts this, the recommendation is restated. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |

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
| Phase 3 RETRY GO (V3.3 eaa933fd; PHASE3-RETRY-GOPACK-v1) | BUILDER has published control/phase3-retry-inputs-v1 AND the controller has validated the exact retry write/read list. |

## Agent-answerable — resolve from evidence (not counted)

| Item | Owner | Status |
|---|---|---|
| Live ids 79/80/81/82 → physical vehicle / commercial class | Lane C (read-only evidence) | ISSUED 00:20Z; feeds T9. |
| 25 workbook zones → GEO-MEMBERSHIP-v1 mapping | Lane F | ISSUED; only genuinely ambiguous mappings become owner questions. |
| Lane F pricing-v2 Q3–Q7 | Lane F | Publish VERBATIM first; each is checked against v2. |
| OD-4 COD detail fields D-1..D-3 | Lane C | Publish VERBATIM; COD ONLY is decided. |
| Live configuration facts (capacities, vehicle meta, statuses) vs contract v2 | Lane C | Report as conformance gaps; no change. |

## Closed — OWNER-DECIDED (do not re-ask unless new contradictory evidence materially changes the decision)

| Decision | Source |
|---|---|
| THE_AllPrices_v2 = SELLING BASE, **not supplier net cost** (intentional even where it differs from live) | v2 §3 |
| FINAL = SELLING BASE + 5%, EUR, ROUND_UP_TO_WHOLE_EUR | v2 §3 |
| Composite Zone-to-Zone: sum the raw components → +5% once → round up once; never per leg | v2 §3 (now an owner rule, not a controller derivation) |
| Workbook vs operating rule → OPERATING_RULE_WINS; the workbook value stays source evidence only; no silent resolution | v2 §4 |
| Unknown or unapproved inter-zone routing → REQUEST_ONLY / WhatsApp | v2 §4 |
| Future anchors APPROVED (Aswan → Kom Ombo, Edfu, Abu Simbel; El Alamein → Marsa Matrouh, Alexandria); no invented prices | v2 §5 |
| Infant 0–4, Child 5–11, Adult 12+; **infant = 1 passenger for capacity** (was T4) | v2 §6 |
| Age never changes the Private Transfer price | v2 §2, §6 |
| H1 restriction trigger = **leaving the Red Sea operating zone** (not "outside city"); inside the zone ≤ 6 pax; leaving: 2A + 1C; 2A + 2C → PENDING_SECURITY_APPROVAL | v2 §7 |
| Security refusal → upgrade offer with a 5–15% owner-authorized discount; no silent cancel; no free upgrade (was T5 core) | v2 §7 |
| Hiace 8 · Coaster 16 · large bus/coach 40 · factory seats never sellable capacity | v2 §7 |
| Public Transfer v1 vs same-day tourism round trips (Tripper Ticket / Hotel Taxi Deck) are separate; statuses PENDING_PERMIT / PENDING_SECURITY_APPROVAL / CONFIRMED; never auto-confirm a movement needing approval | v2 §8 |
| Commercial classes Economy · Comfort · Minbus · Coaster · Bus | v2 §11 |
| Launch v1 = COD ONLY | owner 2026-10-05 |
| Phase 4 H1 = BACKLOG; Phase 4 only with evidence of Phase 3 PASS + maintenance released + no mutation, else STOP | v2 §12 |
| 264-row Red Sea pack is not the pricing source; OD-GEO-5 moot | OWNER-TRANSFER-PRICING-v1; OWNER-DECISIONS-PRICING-v1 |
| Routes without a verified v2 selling-base price (incl. 33 zones without a same-zone price) = REQUEST_ONLY | v2 §4–§5 |
| TKT-PAY-RECOVER-1: not linked to Phase 3 (P2 backlog) | Lane C triage + Lane E |
