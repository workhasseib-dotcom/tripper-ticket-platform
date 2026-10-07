# Travel OS orchestration — v3 (round 15:06Z)

Recorded: 2026-10-07T15:06Z (UTC) · Controller (Travel OS) · Authority: owner orchestration directive + TRAVEL_OS_DELEGATED_OWNER_AUTHORITY.
Production: NO (writes 0). Predecessors: ORCHESTRATION-v2, OWNER-DECISIONS-OD-COMPOSITION-PERMIT-INTERIM-v1,
OWNER-CORRECTION-CAPACITY-WEIGHTED-v1.

## 1. Lane results since 14:40Z

| Event | Lane | Result |
|---|---|---|
| vehicle-e-review-a3-boundary-20261007T144319Z | Lane E | A3 boundary **ACCEPT_WITH_CONDITIONS** (0 / 3 / 3). Facts verified. M1 luggage must not become a commercial (fingerprint) dimension — carry it in the non-commercial operational block / booking.v1 transfer details; prove #457 v2 unchanged. M2 live T1 form not named as capture surface; absent-luggage semantics undefined (absent = 0 keeps the bypass open) → owner product decision if widget UX changes. M3 SEPARATE review units: A1 → PI → A3 → seats on one T1 lineage; one Phase D re-pin. L1 TB fail-open → TB gate before TB ON. L2 Ops visibility of luggage → persist in A3 + later Ops display. L3 routing confirmed (live capacity meta → A2 + Phase D; "Comfort up to 6" / COACH_17_35 → G4; G3 Comfort pax 6 → G3 S1; T1 Comfort 2A+2C → T1 lineage A2). |
| booking-pi-prep-20261007T144410Z | Lane C | PI prep: the only customer-status decision is TransferIntakeValidation::classify() 147-232 (called by T1 and by the G4 preview). Plan: one condition ($auto && !$permitRequired), no toggle. **C1 MATERIAL**: contract-v1 REQUEST_ONLY = no booking (Inquiry only, ops_status null); the controller target "REQUEST_ONLY + PENDING_PERMIT + same booking id" would be a new architecture. C2 no security-only case. C3 booking-status off → every transfer REQUEST_ONLY. C4/C5 D-A superseded for the interim. C6 legacy replay note. C7 A1 call-site fail-closed not seen by G4 preview. |
| laneb-g5-docs-s2-text-divergence-20261007T144700Z | Lane B | S2 froze with the owner's own Lane B chat text for OD-PERMIT-INTERIM; the text given to Travel OS adds points 5 and 6. Choosing between two owner texts is not delegable → no commit; S3 (16 §0 only) if the owner names the Travel OS text canonical. |
| booking-e-review-g5-s2-20261007T144738Z | Lane E | G5 S2 94d8d2e3 **REVIEW_GO** (0 / 0 / 2); READY_FOR_OWNER_ADOPTION YES. M1 resolved; interim present; lows applied; cond. 9 verified (FINAL T1 72335bde 212/215/220 + handler 1390837c 160 auto-confirm permit routes; PRE T1 64aad23d line 74 refuses PERMIT_ROUTE_REQUIRES_SECURE_CHECKOUT). S2-L1 verbatim fidelity → owner confirms at adoption. S2-L2 Inquiry-side non-sensitive manual handling → PI docs. W-RUNTIME still blocked by PI (cond. 9) and M2 exit tooling (cond. 10). |
| pricing-g3-s1-frozen-20261007T150232Z | Lane F | G3 S1 **FROZEN 04e22914** (35 files, transfer-g3-rates/ only). Owner Marsa table overlaid on R3: 270 Marsa rows (159 same, 1 changed El Gouna→North Coach 205→300, 110 REQUEST_ONLY→priced); North↔South unpriced; restore M1 proved; INSERT 271 / UPDATE 24 / DEACTIVATE 20 (16 legacy + 4 old 63>74 "unless owner tags 74"). Dependencies: DEP-REGION-S1, DEP-CLASS-1, B2. |

## 2. Controller determinations

1. **PI target corrected (C1 accepted).** PI uses the existing REQUEST_ONLY semantics: Inquiry record, request_received + ops_contact,
   no booking / snapshot / T2 / order, ops_status null. Owner points 1, 2 and 4 hold (nothing executable exists until Ops handles it).
   My 14:36Z wording "ops PENDING_PERMIT, same booking id" was an error and is withdrawn. Reason code PERMIT_INTERIM_REQUEST_ONLY
   added; CONTRACTS #100; the change sits in classify() (A1 leaves classify() unchanged — OD-PERMIT-INTERIM is PI's reviewed necessity).
2. **T1 lineage order (Lane E A3-M3):** A1 (Lane V) → PI (Lane C) → A2 (Lane V) → A3 backend → seat add-ons — each frozen and reviewed
   as its own unit; one G2 / Step 15 re-pin in Phase D. Lane C's combined A3 + seats proposal withdrawn.
3. **A3 conditions** M1–M3, L1–L3 carried into the A3 dispatch (after A2). A3-M2 needs owner product input → OD-LUGGAGE-ABSENT.
4. **New dependency DEP-REGION-S1:** new Marsa North / South posts are not in the G1 region data → D-A fallback → under PI every Marsa
   booking becomes REQUEST_ONLY. Read-only analysis assigned to Lane C (region resolver keying, evidence, options, owner).
5. **G3 S1 4 extra deactivations** (old 63>74) — basis to be established by Lane E; owner decision only if it proves a new mapping /
   product decision.
6. **C7** routed to the A1 review and the G4 successor (G4 must consume the A1 provider / same fail-closed result).

## 3. Dispatches 15:08Z (delegated-authority envelope; PRODUCTION: NO)

| Trigger | Lane | Assignment |
|---|---|---|
| trig_01MJT89TF6HXFHnKZjwroz1Z | Lane E | Review G3 S1 15c7ea19..04e22914 (owner price table inline) → pricing-e-review-g3-s1-<UTC> |
| trig_011cKCx9pcrzpuv6iqkKpx96 | Lane C | PI decisions (C1 accepted, plan + reason code, C3–C7) + DEP-REGION-S1 read-only analysis → booking-region-s1-analysis-<UTC> |
| trig_01BHwsVJJXAMzTC3taFoHTBR | Lane V | A1 note: record C7 as G4 dependency; weighted capacity for later A2; T1 order |

Lane B: WAITING on OD-INTERIM-TEXT (no dispatch).

## 4. OWNER DECISION REQUIRED

### OD-INTERIM-TEXT
- Context: Lane B froze G5 S2 with the OD-PERMIT-INTERIM text you gave it directly. The text you gave Travel OS adds point 5 (Ops may
  continue a manual permit process without passport data) and point 6 (normal G5 workflow takes over after review). Lane E: S2 is
  REVIEW_GO and stricter, not looser.
- Decision: which text is canonical?
- Option A: the full six-point text (Control Center ea8952a) → Lane B makes a docs-only S3 (16 §0 only) → Lane E delta review.
- Option B: keep the Lane B text; points 5–6 are not adopted.
- Recommendation: A — it is the complete decision and gives Ops the non-sensitive manual path (Lane E S2-L2).
- Impact if deferred: G5 owner adoption waits; no W-RUNTIME delay today (PI blocks first).

### OD-LUGGAGE-ABSENT
- Context: the live T1 booking form does not capture luggage; a booking with no declared luggage is read as 0 and can auto-confirm
  impossible luggage (Lane E A3-M2). Your luggage rule is hard.
- Decision: how are bookings without a declared luggage count handled?
- Option A: luggage count becomes a required field on every booking form (T1 widget + G4) — small UX change; absent → REQUEST_ONLY.
- Option B: no form change; any booking without a declared luggage count → REQUEST_ONLY.
- Recommendation: A — keeps instant booking while enforcing the hard rule.
- Impact if deferred: A3 cannot freeze; A1, PI and A2 unaffected.

Still open: OD-CHILD-CAP, OD-SEAT-LIMIT (OWNER-CORRECTION-CAPACITY-WEIGHTED-v1 §3).

OPEN OWNER QUESTIONS: OD-CHILD-CAP, OD-SEAT-LIMIT, OD-INTERIM-TEXT, OD-LUGGAGE-ABSENT.

## 5. Addendum 15:10Z — A1 frozen

- **vehicle-a1-frozen-20261007T150517Z (Lane V): A1 FROZEN 71a0d414** (tree 1d4c117d; 9cc591eb → c8bf3204 → 71a0d414; 29 files vs
  5048bc0f). Option C provider in travelhub-booking-status (vehicle-categories.json 8dfe2056: 79 sedan, 80 minivan, 81 minibus,
  82 coach; no live Comfort); T1 resolves only through it; fail closed VEHICLE_CATEGORY_UNRESOLVED → REQUEST_ONLY; TransferIntakeValidation
  unchanged; protected set 0 paths changed. Impacts routed: G2 payload rows 21 / 23 + 2 new files → Phase D re-pin; contracts record
  amendments before the 1.0.7 tag → Phase D; G4 Plugin.php:316 preview binding (C7) → G4 successor; theme _thte_class badge → Lane D
  (HOLD); kill switch makes every new T1 submission REQUEST_ONLY → runbooks; re-verify live ids 79–82 read-only at the gate.
- The 15:08Z Lane V note arrived after the freeze; correction sent (trig_01Vvs9FvXzLsJR2nHabcLMJA, 15:12Z): no further commit, C7
  already covered by impact_c_g4.
- Lane E A1 review dispatched (trig_01Kef1ij5h8NYBzBxDmDsmPf, 15:12Z, range 5048bc0f..71a0d414), priority over G3 S1; output includes
  "PI may build on 71a0d414: yes / no".
