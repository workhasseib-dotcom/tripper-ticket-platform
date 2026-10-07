# LIVE-DELIVERY-CONTROL-SYNC-v1 — owner decisions locked · lane reconciliation · live-delivery path

Recorded: 2026-10-07T13:27Z (UTC) · Controller · Authority: owner "LIVE DELIVERY CONTROL SYNC — OWNER DECISIONS LOCKED".
Control-plane only. No Production, no deployment, no runtime / pricing / config / protected-code change. Dashboard read first: v506.

## 1. Lane state (evidence: dashboard events + session records 13:26Z)
| Lane | Category | Evidence | Waiting for |
|---|---|---|---|
| Lane F — G3 (session_015Cp81Q…, IDLE since 12:13Z) | **FROZEN / WAITING_LANE_E** | event pricing-g3-frozen-20261007T121143Z: **15c7ea1927899115215c5d5f0cfd126b2dcf935e** (parent 53811fc1, tree c965cd9f, 61 files under transfer-g3-rates/, SUMS 33fd2174); protected 7/7; G2 payload 23/23; unit 34/34; e2e 40/40; regression 13,964/13,964; G1 96/96; T1 dual 35/35; PII 0; gitleaks 0; Production 0 | Lane E review 5048bc0f → 15c7ea19. Next authorized: read-only Marsa price extraction (AUTHORIZED, not started) |
| Lane B — G5 docs (new session_01RQx7br…, IDLE) | **FROZEN / WAITING_LANE_E** | 6af845e1 (event laneb-g2-docs-6af845e1-20261007T111806Z) | Lane E review c9fd8930 → 6af845e1; owner adoption 14–16 withheld until PASS |
| Lane C — seat add-ons (session_019Ezx5…, IDLE since 11:57:58Z) | **ARCHITECTURE_COMPLETE / WAITING_DEP_CLASS_ARCHITECTURE** | session summary: "booster pricing design complete; awaiting 5 owner decisions" — answered by the owner rule in §3 | DEP-CLASS-1 boundary; implementation NOT_STARTED |
| Lane E (session_01MtA7se…) | **DISCONNECTED** (computer_unreachable 08:48:36Z; last turn 01:23Z) | last completed: G4 review 22f4e846 | reconnection; G5 + G3 reviews NOT STARTED |
| SEC-1 read-only lane (session_017EQeYE…, IDLE) | **BLOCKED** | ORDER PROVENANCE = FOUND (Control Center repo, f4cd814) · OWNER AUTHORIZATION = NOT GRANTED · REVIEW = BLOCKED | owner authorization |
| DEP-CLASS-1 read-only analysis | **READ_ONLY_ANALYSIS_AUTHORIZED — NOT RUNNING** (no lane assigned, no event) | owner text | lane assignment + owner-direct order |
| Marsa price extraction | **AUTHORIZED_READ_ONLY — NOT RUNNING** (Lane F, to be requested) | owner text | owner-direct order to Lane F |
| BUILDER | DISCONNECTED | — | — |
| Lane D / Lane G | HOLD | — | — |

**Currently running agents: NONE** (all connected lanes are IDLE; Lane E and BUILDER are disconnected).

## 2. Owner Vehicle Matrix — AUTHORITATIVE
| Category | Capacity | Luggage | Notes |
|---|---|---|---|
| SEDAN | 2 Adults + 1 Child | 3 bags | |
| COMFORT (slug `comfort`) | 3 Adults + 1 Child | 4 bags | SUV / MPV category (e.g. Hyundai H1, Mitsubishi Xpander, by actual vehicle) |
| MINIVAN | up to 8 passengers | 8 bags | |
| MINIBUS | up to 16 passengers | 16 bags | |
| COACH | up to 40 passengers | 40 bags | |
Five distinct operational categories. Minivan / Minibus / Coach have NO relationship to Comfort and are never H1 because live metadata says `_thte_class = comfort`.

**Security / permit boundary (owner):** G1's 2A+1C and 2A+2C cases for journeys leaving the Red Sea zone are SECURITY / PERMIT rules, NOT vehicle
capacity. Implementation must not mix vehicle capacity with security / permit classification.

## 3. Owner decisions locked
| Topic | Decision |
|---|---|
| **Seat add-ons (supersedes Q-T9 "EUR 2 per booster" wording)** | Three online optional add-ons: **Infant Seat · Child Seat · Booster**; **EUR 2.00 per selected seat per leg**, all directions; round trip = qty × EUR 2 × 2; qty ≤ eligible children; online max 8; global EUR 2.00 price source; scope approved in principle = Slice 1 (quote / order / booking price) + Slice 2 (persistence + Ops / Driver visibility). **DO NOT START** — record OWNER_RULES_COMPLETE / WAITING_DEP_CLASS_ARCHITECTURE / NOT_RUNNING. `_thte_child_seat_fee` must NOT be configured. Lane C's 5 open questions answered: per leg · ≤ eligible children, max 8 · global · Slices 1 + 2 · three typed add-ons (generic field replaced by typed selection — exact UX in the implementation order). |
| **DEP-CLASS-1** | Remains a W-RUNTIME blocker. Minivan / Minibus / Coach are NOT Comfort; Comfort = SUV / MPV. No arbitrary relabel to economy / business / vip. **Strict READ-ONLY architecture analysis AUTHORIZED**: minimum correct separation of commercial / service tier · operational vehicle category · vehicle capacity · actual vehicle / type · security / permit classification. No implementation until the owner sees the report. |
| **R3 prices** | R3 = NEW APPROVED selling-price source; lower prices intentional (e.g. EUR 26 → 13, EUR 109 → 58). D-PRICE-CHECK **CLOSED**. |
| **Legacy rates** | The 16 legacy Sharm / Cairo / Luxor / Aswan rows must NOT remain active after the reviewed W-RATES transition (NEW R3 PRICE MODEL ONLY). Not mutated now; controlled deactivation belongs to the reviewed W-RATES successor / runbook. D-LEGACY **CLOSED**. |
| **Marsa Alam** | North and South stay DISTINCT; current R3 Marsa prices are extracted read-only first; owner reviews / updates them manually before final W-RATES authorization; no collapse, no silent choice; conflicting routes stay REQUEST_ONLY until owner prices. D-MARSA **decided in principle; prices pending owner**. |
| **G3** | FROZEN 15c7ea19; NOT reopened. |
| **SEC-1** | provenance FOUND; authorization NOT GRANTED; review BLOCKED; draft not authoritative. |

Still open from the Lane F pack (not addressed by the owner): **D-MAP** (location mappings / new locations), **D-AGREE** (import the 10 agreeing 63↔74 keys), Comfort title (owner gave slug `comfort` + luggage 4).

## 4. Conflicts found (reported, not resolved silently)
1. **Comfort capacity — G3 frozen config vs owner matrix.** G3 15c7ea19 configures Comfort as **6 pax** (H1 rule "inside the Red Sea zone up to 6", OWNER-OPERATING-CONTRACT-v3 §7). The owner matrix sets Comfort = **3 Adults + 1 Child**. The matrix is authoritative → G3 is not reopened, but its Comfort capacity cannot be installed as frozen; a reviewed successor (or the DEP-CLASS correction) must carry the matrix value. **Owner confirmation that the matrix supersedes contract v3 §7 / §14 capacity rows is recorded as implied by "authoritative"; flagged for explicit acknowledgement.**
2. **Legacy rows — G3 frozen vs owner.** G3 15c7ea19 keeps the 16 legacy rows ("16 legacy kept"); the owner rule requires their controlled deactivation in the reviewed W-RATES successor / runbook. G3 not reopened; the W-RATES successor must add the deactivation.
3. **Lane F's own state** says "awaiting owner decisions … before Lane E review"; under Q-T7 option 2 the Lane E review of 15c7ea19 does **not** wait for pack decisions. Dashboard records WAITING_LANE_E.
4. **Q-T9 wording** "EUR 2 per booster, all directions" (dashboard v506) superseded by the three typed add-ons at EUR 2 per seat per leg.
5. **Lane C session summary** lists 5 open owner questions; all answered by §3 — Lane C state corrected to ARCHITECTURE_COMPLETE / WAITING_DEP_CLASS_ARCHITECTURE.
6. Earlier record said "34 locations missing mapping" vs owner "27" — not a conflict (27 priced + 7 request-only), kept.

## 5. Gates
### W-RUNTIME — BLOCKED
1 Lane E reachable (disconnected) · 2 Lane E G5 docs review PASS · 3 owner adoption 14–16 · 4 Lane E G3 review (15c7ea19) PASS · 5 DEP-CLASS-1 read-only analysis → owner-approved correction → reviewed DEP-CLASS successor if required · 6 core-contracts-v1.0.7 gate · 7 named operator · 8 stable connectivity · 9 explicit owner window approval · fresh pre-flight: 10 labelled snapshot · 11 manifest · 12 #457 v2 · 13 regions · 14 G1-M1 · 15 seat-fee fail-closed assertion (`_thte_child_seat_fee` non-zero → STOP). During: G1-M2; failure → STOP / ROLLBACK; never remove booking-status alone.
### W-RATES — NOT AUTHORIZED
W-RUNTIME accepted · Marsa read-only extraction → owner prices · R3 / G3 successor carrying: owner Marsa prices, Comfort = matrix capacity (3A+1C, 4 bags) and title, controlled deactivation of the 16 legacy rows, D-MAP / D-AGREE decisions (or explicit REQUEST_ONLY) · Lane E review of that successor · W-RATES runbook reviewed · fresh pre-flight incl. seat-fee assertion · owner window authorization.
### PUBLIC BOOKING ON — NOT AUTHORIZED
W-RUNTIME + W-RATES accepted · typed seat add-ons (Infant / Child / Booster, EUR 2 per seat per leg) implemented after the DEP-CLASS boundary and independently reviewed · G4 deployment package reviewed · SHADOW accepted · secure temporary passport handling + secure permit export implemented and reviewed · G5 procedures operational (manual checkpoint, nationality / passport-number verification, same-day deletion) · SEC-1 authorized + review done · live WhatsApp / Email configuration verified · Comfort / Coach configuration verified · G1-M1 / G1-M2 maintained · runbooks adopted incl. G1-M3 · final Public Booking pre-flight · OWNER GO · observation + acceptance.

## 6. Sequence observation (not applied — owner decides)
Evidence suggests a lower-rework order without changing any owner decision: run **(a) Lane E G5 review, (b) DEP-CLASS-1 read-only analysis and (c) Marsa read-only extraction in parallel now**; because conflict 1 (Comfort capacity) and DEP-CLASS-1 both touch vehicle-class data that G3 configures, Lane E's G3 review could either start now (then a delta review of any G3 successor) or wait for the DEP-CLASS boundary (one review). The owner's listed sequence is kept unchanged on the dashboard.
