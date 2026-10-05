# OWNER QUESTIONS REGISTER

Rebuilt 2026-10-05T00:45Z under OWNER-OPERATING-CONTRACT-v2 §1 (f71cddd7…) and OWNER-DECISIONS-CONSOLIDATED-v1. It holds ONLY
questions that genuinely need owner business or operational judgment. Already-answered questions are not carried forward;
agent-answerable facts are resolved from evidence and not counted. Owner answers are APPROVED · DEFER · DECIDE_FOR_ME.

## OPEN OWNER QUESTIONS: 13

P1 is the Production gate. 5 are on the Transfer launch path (T1, T2, T6, T7, T8). 7 are grouped items that are not on the
Transfer critical path (N1–N7). Updated 2026-10-05T01:00Z.

### Production gate

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| P1 | GO for the Phase 3 retry, V3.3 eaa933fd (PHASE3-RETRY-SHORT-GOPACK-v1) | Lane E REVIEW_GO; inputs d8e50086 validated 11/11; PRECHECK=PASS (no new drift); BUILDER ACKed v2; writes W0 + W2–W9 only; PG-1 verify only. | APPROVE: slot 02:30–03:45 UTC (after the 01:40Z backup), alternative 04:00–05:15 UTC. | ☐ APPROVED (slot: ____ ) ☐ DEFER ☐ DECIDE_FOR_ME |

### Transfer launch

| # | Question | What was understood | Recommendation | Owner answer |
|---|---|---|---|---|
| T1 | Do the owner INTER_ZONE rules also apply in reverse (Sahl Hasheesh → El Gouna; Cairo → Sahl Hasheesh)? | The rules were given one-way. The reverse routes (36) are REQUEST_ONLY until decided. Base↔Zone is already symmetric. | APPROVE reverse: same private vehicle and road; consistent with the Base↔Zone symmetry. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T2 | Release the Jaz Aquaviva pricing hold, priced from the v2 MAKADI_BAY row? | The hold (OQ-GEO-01) is PENDING_COMMERCIAL_APPROVAL "until a Makadi rate row is approved". v2 = SELLING BASE has a Makadi row; the workbook also lists Jaz in a second zone. | APPROVE release after the Lane E pricing-data review, from the MAKADI_BAY row (OQ-GEO-01 zone stands); the second workbook entry is ignored. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T6 | Child seats: free or fee; customer declaration | The fee meta is absent on all live vehicles (free today). Age never changes the vehicle price. | Free for 1.0. The customer declares the number of seats; Ops confirms availability. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T7 | A party larger than the largest allowed vehicle: automatic multi-vehicle offer? | No split rule exists; v1 has no automatic upgrade engine. | Not automatic for 1.0: REQUEST_ONLY / WhatsApp quote. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |
| T8 | May a priced booking inside the Red Sea operating zone, within capacity, auto-CONFIRM? | v2 §8: never auto-confirm a movement that still needs approval. Movements leaving the zone need a permit (PENDING_PERMIT). In-zone movements need none. | APPROVE: in-zone priced bookings within capacity → CONFIRMED automatically. Every movement leaving the zone starts PENDING_PERMIT (plus PENDING_SECURITY_APPROVAL for H1 2A + 2C); Ops confirms. | ☐ APPROVED ☐ DEFER ☐ DECIDE_FOR_ME |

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

None. (The Phase 3 retry GO moved to P1 at 01:00Z after validation 11/11 and PRECHECK=PASS.)

## Agent-answerable — resolve from evidence (not counted)

| Item | Owner | Basis / status |
|---|---|---|
| Red Sea operating zone membership of every zone (formerly T3) | Lane F | The GEO structure already separates the 11 Red Sea zones (PS-RS) from the Sinai set (owner OD-GEO-3); Lane F maps each workbook zone. Only a zone the evidence cannot place becomes an owner question. |
| Live ids 79/80/81/82 → Economy / Comfort / Minbus / Coaster / Bus | Lane C | Owner class definitions are now fixed; mapping from product evidence. |
| 25 workbook zones → GEO-MEMBERSHIP-v1 mapping | Lane F | In pricing-v2 r2. |
| Lane F pricing-v2 Q3–Q7 | Lane F | Publish VERBATIM; check each against v2 + the consolidated decisions. |
| OD-4 COD detail fields D-1..D-3 | Lane C | Publish VERBATIM; COD_ONLY is decided. |
| SUPPLIER COST source for the required margin display before an Ops upgrade approval | Lane C (+ Travel OS evidence) | If no supplier-cost source exists, report it as a data gap; it becomes an owner question only then. |
| Live configuration facts vs v2 (capacities, statuses, vehicle meta) | Lane C | Conformance gaps; no change. |

## Closed — OWNER_DECIDED (do not reopen unless materially contradictory evidence appears)

| Decision | Source |
|---|---|
| Selling base source = THE_AllPrices_v2.xlsx (not supplier net cost) | v2 §3; consolidated §1 |
| +5% markup | v2 §3 |
| Whole-EUR round-up | v2 §3 |
| Composite pricing formula: sum the raw approved legs → +5% once → round once | v2 §3 |
| Operating-rule conflict authority: OPERATING_RULE_WINS (workbook = evidence only) | v2 §4 |
| Future anchors: Aswan → Kom Ombo / Edfu / Abu Simbel; El Alamein → Marsa Matrouh / Alexandria; missing price = REQUEST_ONLY | v2 §5 |
| Payment = COD_ONLY | consolidated |
| Infant 0–4 · Child 5–11 · Adult 12+ | v2 §6 |
| Infant counts as 1 passenger for occupancy | v2 §6 |
| Commercial vehicle classes: Economy · Comfort · Minbus · Coaster · Bus | v2 §11; consolidated §2 |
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
