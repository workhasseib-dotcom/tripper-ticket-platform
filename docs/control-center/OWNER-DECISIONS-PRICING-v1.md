# OWNER-DECISIONS-PRICING-v1 — Pricing decisions + register cleanup (OWNER DIRECT, chat, received 2026-10-05T00:18Z)

Read OWNER-OPERATING-CONTRACT-v1 (e22a3075…) first. These decisions are authoritative. Production writes 0. Do not deploy
pricing yet.

## Decisions (recorded as given)
- Q1 PRICING SOURCE: THE_AllPrices_v2 = SELLING BASE. This is intentional even where it materially differs from current live
  prices; live prices are comparison evidence only. FINAL SELLING PRICE = SELLING BASE + 5%, CURRENCY EUR,
  ROUND_UP_TO_WHOLE_EUR. Do NOT block merely because a selling price differs from the old live rate.
- Q2 PRICING CONFLICT AUTHORITY: OPERATING_RULE_WINS. Where an explicit workbook route conflicts with an owner operating rule,
  the owner operating rule is authoritative. Never silently select the workbook value. Lane F regenerates the affected rows
  with the owner rule and publishes a precise delta/conflict report for Lane E.
- Q3 FUTURE ANCHORS APPROVED: Aswan -> Kom Ombo, Aswan -> Edfu, Aswan -> Abu Simbel, El Alamein -> Marsa Matrouh,
  El Alamein -> Alexandria. An approved anchor does NOT authorize invented prices; any route without a verified
  selling-base price stays REQUEST_ONLY / WhatsApp.
- Q4 PHASE 4 H1: BACKLOG. Do not modify or restart the current Phase 4 candidate to add the .maintenance-start safeguard. For
  this release Phase 4 may proceed only after existing evidence proves: Phase 3 completed PASS; Phase 3 maintenance was
  released; no mutation is in progress. Missing or contradictory evidence -> STOP. H1 = post-launch defense in depth.
- Closed as OWNER-DECIDED (never re-ask unless new contradictory evidence materially changes the decision): v2 = selling base;
  +5%; whole-EUR round-up; OPERATING_RULE_WINS; the 5 future anchors; launch v1 = COD ONLY; infant 0–4, child 5–11, adult 12+;
  private transfer price is vehicle/zone based, not per passenger; child age does not alter the price; H1/similar
  commercial minivan: city/local approx. 6 sellable pax, outside-city tourist transfer uses the restricted operating rule
  (not the 6-pax city capacity); Hiace/similar 8; Coaster 16; large coach 40; Phase 4 H1 = BACKLOG.
- Agent-answerable items are resolved from source/evidence first and go to the owner only if ambiguity remains: live ids
  79–82 -> vehicle/class mapping; the 25 workbook-zone mappings; current live configuration facts; Lane F Q3–Q7 (published
  VERBATIM before any is treated as an owner question).

## Critical path (owner order)
1 BUILDER publishes control/phase3-retry-inputs-v1 -> 2 controller validates the exact retry write/read list -> 3 the owner
gets the Phase 3 RETRY GO only after that validation -> 4 Lane B finishes the clean Phase 4 rehearsal sequentially (no
concurrent regression load) -> 5 freeze Phase 4 -> Lane E -> 6 Lane F pricing regeneration -> Lane E -> 7 Public Booking
commercial integration only after these gates. Theme and post-launch P2 items never block the Transfer critical path.

## Controller derivation (applies the rules above, no new decision; Lane E checks it)
- INTER_ZONE route under an owner operating rule: SELLING BASE(route) = sum of the component selling bases (per vehicle
  class, from v2 cells); FINAL = ceil_EUR(SELLING BASE × 1.05), rounded once. Components are never rounded separately.
- SAME_ZONE / any route without a verified v2 selling-base cell -> REQUEST_ONLY (Q3 rule), e.g. the 33 zones without a
  same-zone price.
- OD-GEO-5 (fallback under the old 264-row matrix) is moot: the old matrix is no longer the pricing source (Q1).

## LANE F — regenerate pricing-v2 (DATA ONLY; workbook unchanged; geo code FROZEN 8101613e)
From THE_AllPrices_v2.xlsx (sha256 9360e9ff…, unchanged) produce lane-f/pricing-v2-r2/:
1 regenerated canonical rate table (directed; zone/anchor; vehicle class -> live id); 2 every OPERATING_RULE_WINS override
(route, class, workbook value, rule value, rule id, components with cells); 3 source sheet!cell provenance per price;
4 the ×1.05 calculation (exact Decimal); 5 final ceil to whole EUR; 6 remaining MISSING / REQUEST_ONLY routes with reason;
7 zone/anchor mapping gaps incl. the 5 approved future anchors (Aswan: Kom Ombo, Edfu, Abu Simbel; El Alamein: Marsa
Matrouh, Alexandria) with 0 invented prices; 8 SHA256SUMS + one frozen data SHA (data_sha256) for the whole table.
Also (agent-answerable): (a) propose the 25 workbook-zone -> GEO-MEMBERSHIP-v1 mappings from evidence (names, aliases,
polygons, hotel lists) with confidence; only genuinely ambiguous ones are listed as owner questions; (b) publish your
pricing-v2 questions Q3–Q7 VERBATIM to the dashboard event; for each, state whether the decisions above already answer it.
Event geo-pricing-v2-r2-ready-<UTC> with data_sha256, then STOP for the Lane E pricing-data review. No deployment.

## LANE C — agent-answerable (read-only)
Resolve live vehicle ids 79/80/81/82 -> contract class (H1 / Hiace / Coaster / large coach / other) from verified evidence
(product titles, meta, PHASE4-PACK:229, workbook class headers H/I/J/K). Report each with its evidence source. If a live
vehicle fits no contract class (e.g. a 3-pax car), report it as such; only then does it become an owner question. Also list
the current live capacity values vs the contract (conformance gaps), no change. Candidate 8fb22f70 stays frozen; no pricing
integration until steps 1–6 of the critical path pass.

## LANE B
Q4 = BACKLOG: keep a6562049 as is; no restart for H1. Clean rehearsal sequentially, no concurrent regression load. The
Phase 4 preflight/GO pack must cite the existing evidence for: Phase 3 completed PASS, Phase 3 maintenance released,
production_lock NO_MUTATION_IN_PROGRESS; missing or contradictory evidence -> STOP.
