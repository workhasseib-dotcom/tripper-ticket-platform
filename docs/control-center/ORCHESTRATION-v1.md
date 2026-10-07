# ORCHESTRATION-v1 — autonomous orchestration: assignments, overlap check, gates

> **TRACK A SUPERSEDED 2026-10-07T14:25Z by ORCHESTRATION-v2:** the 14:16Z Track A brief widened Option C and is withdrawn; replaced by A1 / A2 / A3. Delegated-authority protocol added.

Recorded: 2026-10-07T14:12Z (UTC) · Travel OS · Authority: owner "AUTONOMOUS AGENT ORCHESTRATION MODE — ARCHITECTURE-FIRST / PRODUCTION-GRADE DELIVERY".
Control plane only for Travel OS: no Production, no deployment. Writers write only in their assigned paths; Lane E reviews; Travel OS gates.
Operating model: WRITE → INDEPENDENT REVIEW → GATE → SUCCESSOR / FIX → RE-REVIEW → ACCEPT. Frozen candidates stay immutable.

## 1. Inputs reconciled
| Item | State | Evidence |
|---|---|---|
| G5 docs 6af845e1 | Lane E **CONDITIONAL** (0 / 1 / 3). M1: adoption must be effective **before W-RUNTIME** (T2 ON → permit-route T2 bookings held PENDING_PERMIT from cut-over); owner decision needed on interim handling before the secure passport / permit-export capabilities exist. Special point A (refused-permit wording) adds no new retention rule; LOW: rebooking purpose → owner confirms at adoption. READY_FOR_OWNER_ADOPTION = YES (effective date per M1). | booking-e-review-g5-20261007T135426Z |
| G3 15c7ea19 | Lane E **REVIEW_GO_CONDITIONAL** (0 / 1 / 4). M1: restore default deletes references created after export → successor must refuse structurally. Freeze integrity PASS; protected 7/7; G2 23/23; 2,285 dispositions; READY_FOR_NEXT_G3_SUCCESSOR = YES; READY_FOR_W_RUNTIME = NO. | pricing-e-review-g3-20261007T135426Z |
| DEP-CLASS-1 analysis | COMPLETE (session_015t8Q4gWqULwzqf9ix5DwgD, "W-RUNTIME vehicle classification architecture"); recommended Option C; flagged conflicts 1–4 — resolved by the owner except the composition counting rule (OD-COMPOSITION) | session record 13:35Z |
| Owner decisions in this directive | Option C APPROVED; vehicle matrix incl. Comfort inside 3A+1C / outside 2A+1C; capacity ≠ security (no security override of capacity; 2A+2C never on Sedan / Comfort); luggage hard rule; seat add-ons combined qty ≤ children + infants, max 8, EUR 2 / seat / leg; Marsa N / S final prices + Cairo 8 zones bidirectional; R3 approved; legacy deactivation in W-RATES | this directive |
| Marsa read-only extraction | **SUPERSEDED** by owner prices | this directive |

## 2. Work items
| | Track A — Vehicle-domain successor (DEP-CLASS-1) | Track B1 — G3 successor S1 | Track C — G5 docs successor S2 | Track B2 — G3 vehicle config | Seat add-ons | Phase D — release reconciliation |
|---|---|---|---|---|---|---|
| OWNER | owner (decisions) / Travel OS (gate) | same | same | same | same | same |
| WRITER | **session_015t8Q4gWqULwzqf9ix5DwgD** ("Lane V") | **Lane F** session_015Cp81Q7SECucuNV8k4C5ev | **Lane B** session_01RQx7br4AdD3gfMbArAs7gK | Lane F | Lane C session_019Ezx5BGn7rUzTuvs9ykw2q | Lane B |
| REVIEWER | Lane E session_01MtA7seYfc7VgHB2Mbr3Qsx | Lane E | Lane E | Lane E | Lane E | Lane E |
| BASE | 5048bc0f | 15c7ea19 (immutable) | 6af845e1 (immutable) | Track B1 head | Track A accepted head | A / B / C accepted heads |
| WORKTREE / BRANCH | transfer-vehicle-domain / transfer/vehicle-domain-dep-class-1 | transfer-g3-rates (or sibling) / transfer/g3-rates-r3-s1 | step15 worktree / step15/pb107-g2 | same as B1 | t.b.d. at start | step15/pb107-g2 |
| ALLOWED | T1 runtime (mu-plugins/travelhub-transfer-intake/**, zz-travelhub-transfer-intake-t1.php) + new provider module + tests / docs | transfer-g3-rates/** | docs/release/step15/13–16 | transfer-g3-rates/** | t.b.d. (T1, engine, G4) | tools/release/step15/**, contracts, payload |
| PROTECTED | step15 tooling · transfer-g3-rates · public-transfer (G4) · engine · contracts · booking-status · quotation · Production | everything outside transfer-g3-rates | everything outside the 4 docs | everything outside transfer-g3-rates | — | runtime code |
| STATE | **DISPATCHED** (plan event first) | **DISPATCHED** | **DISPATCHED** — prepare; freeze waits OD-PERMIT-INTERIM | WAITING Track A freeze | **NOT_STARTED** — waits Track A accepted (notice sent) | NOT_STARTED — waits A/B/C |
| DEPENDENCIES | OD-COMPOSITION for freeze | none | OD-PERMIT-INTERIM for freeze | Track A interface | Track A accepted | A, B1/B2, C accepted |

## 3. Overlap check (before allowing writes)
- **A vs B1**: disjoint — A writes T1 + a new provider module; B1 writes transfer-g3-rates/** only. No shared file.
- **A vs C**: disjoint — C writes docs/release/step15/13–16 only; A must not touch tools/release/step15/**.
- **B1 vs C**: disjoint.
- **Shared-concept risk (not file overlap)**: vehicle capacity / luggage per category is owned by **Track A** (provider). B1 is barred from defining capacity / luggage; Comfort final config + Coach 40 bags moved to **Track B2** after Track A freezes, consuming the provider.
- **G2 payload**: A changes T1 files that are pinned in the G2 W-RUNTIME payload (2 T rows). Pin regeneration belongs to **Phase D (Lane B)** after A/B/C stabilise — A reports new hashes only. No two writers on tools/release/step15/**.
- **Seat add-ons** touch T1 (child_seats) → would collide with A → held until A is accepted.
- **G4 consumption of the provider** → later G4 successor rebased on A — not now.
- Track A's plan event (file list) is checked against this table before it writes; any mismatch → Travel OS stops the overlapping track.

## 4. Parallel now
Track A (build, freeze waits OD-COMPOSITION) ‖ Track B1 (build + freeze) ‖ Track C (prepare; freeze waits OD-PERMIT-INTERIM). Lane E reviews each freeze as it lands.

## 5. Gates (unchanged in substance)
W-RUNTIME BLOCKED: Track A accepted (+ owner OD-COMPOSITION) · Track C accepted + owner adoption effective before W-RUNTIME (+ OD-PERMIT-INTERIM) · Phase D (G2 pins / contracts tag / Step 15 evidence / runbook) consistent with all reviewed ranges · fresh pre-flight (snapshot, manifest, #457 v2, regions, G1-M1, seat-fee assertion) · operator · connectivity · OWNER WINDOW GO; during: G1-M2.
W-RATES NOT AUTHORIZED: W-RUNTIME accepted · B1 + B2 accepted · fresh price / mapping pre-flight · rollback proof · owner window approval.
PUBLIC BOOKING ON NOT AUTHORIZED: seat add-ons · G4 successor + deployment package · SHADOW · secure passport handling + permit export · SEC-1 (authorization not granted) · live WhatsApp / Email · final pre-flight · OWNER GO.

## 6. Owner decisions required (concise requests in the controller report)
- **OD-COMPOSITION** — counting rule for "2 Adults + 1 Child" style capacities (child in an adult place? infants?). Blocks Track A freeze only.
- **OD-PERMIT-INTERIM** — handling of permit-route T2 bookings from W-RUNTIME until the secure passport / permit-export capabilities exist (Lane E G5 M1). Blocks Track C freeze only.

## Appendix — dispatched texts

### A
```
TRAVEL OS ASSIGNMENT — TRACK A: VEHICLE-DOMAIN SUCCESSOR (DEP-CLASS-1). Authority: owner directive "AUTONOMOUS AGENT ORCHESTRATION MODE" (2026-10-07), recorded on the Travel OS dashboard as event ctl-owner-orchestration-directive-20261007T1412Z. Travel OS assigns the work; the decisions quoted below are the owner's own. If your rules require the owner's direct confirmation in your own chat, reply in one line and STOP (the owner has been told).

Role: WRITER. Reviewer: Lane E (independent) — you never review your own work.
Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 (G1 runtime). Repo D:/travelhub-platform/.git. New worktree (must not exist)
D:/travelhub-platform-worktrees/transfer-vehicle-domain · branch transfer/vehicle-domain-dep-class-1. NO PRODUCTION.

OWNER DECISIONS (authoritative, do not reinterpret)
- Option C APPROVED: a sha-pinned vehicle-category provider/map using the owner vocabulary sedan · comfort · minivan · minibus · coach;
  T1 (and later G4) consume the same category resolution. `_thte_class = comfort` must never be used as a proxy for operational
  category or security class. Do not relabel vehicles economy / business / vip. Do not modify Production vehicle metadata.
- Vehicle matrix: SEDAN max 2 Adults + 1 Child, 3 bags · COMFORT (slug comfort; SUV / MPV e.g. Hyundai H1 / Mitsubishi Xpander)
  inside Red Sea max 3 Adults + 1 Child, outside Red Sea max 2 Adults + 1 Child, 4 bags · MINIVAN max 8 passengers, 8 bags ·
  MINIBUS max 16, 16 bags · COACH max 40, 40 bags. Five distinct categories; Minivan / Minibus / Coach are never Comfort / H1.
- Capacity and security / permit are separate concepts. No security approval may override capacity: 2 Adults + 2 Children is NOT
  allowed on Sedan or Comfort through security approval. Over capacity → larger suitable vehicle or REQUEST_ONLY.
- Luggage is a HARD booking rule: if the selected vehicle cannot take the entered luggage, offer the smallest larger category that
  fits BOTH passengers and luggage (shown with its price before submit — never switched silently after submit); if no standard
  category fits → REQUEST_ONLY. Never auto-confirm an operationally impossible vehicle.
- Seat add-ons are NOT in this successor (separate later successor). Do not touch child_seats pricing; never configure
  _thte_child_seat_fee.

SCOPE (write)
1. New isolated vehicle-category provider/map module (new paths): categories, capacity (incl. Comfort inside / outside Red Sea),
   luggage; sha-pinned data; unknown / unmapped vehicle → fail closed (REQUEST_ONLY).
2. T1 consumes the provider for category, capacity and luggage. Security / permit classification (D-A, T10, permit routes) stays a
   separate concept with unchanged meaning; remove the path that lets 2A+2C exceed Sedan / Comfort capacity via security approval.
3. Composition counting rule: implement exactly per the owner's answer to OD-COMPOSITION (pending — Travel OS will relay it). Build
   and test everything else now; do NOT freeze before that answer arrives.
4. Tests: unit + T1 regression + G1 suites + e2e; PII scan; gitleaks.
5. Impact reports (report only, no edits): (a) which G2 W-RUNTIME payload rows change and their new hashes; (b) any
   travelhub-contracts impact; (c) what G4 must change to consume the provider (for the later G4 successor).

ALLOWED PATHS: T1 runtime (mu-plugins/travelhub-transfer-intake/**, mu-plugins/zz-travelhub-transfer-intake-t1.php), the new provider
module, their tests and docs.
PROTECTED (STOP and report before any change): tools/release/step15/** (Lane B, Phase D) · transfer-g3-rates/** (Lane F) ·
travelhub-public-transfer/** (G4) · travel-hub-transfer-engine/** · travelhub-contracts/** · travelhub-booking-status/** ·
travelhub-quotation · Production.
STOP CONDITIONS: any need to touch a protected path; any capacity, luggage or price not given above (never invent); evidence that the
matrix cannot be represented without a further business choice → STOP and report.

FIRST: post one dashboard event "vehicle-domain-plan-<UTC>" with the provider module location and the exact file list you intend to
change (Travel OS checks overlaps). Then build. On completion: freeze → one event "vehicle-domain-frozen-<UTC>" (sha, tree, diff stat
vs 5048bc0f, protected-set proof, tests, impact reports a–c) → STOP for Lane E.
```

### B1
```
TRAVEL OS ASSIGNMENT — TRACK B1: G3 SUCCESSOR (pricing / mapping / legacy transition / restore safety). Authority: owner directive "AUTONOMOUS AGENT ORCHESTRATION MODE" (2026-10-07), recorded on the Travel OS dashboard as event ctl-owner-orchestration-directive-20261007T1412Z. Travel OS assigns the work; the decisions quoted below are the owner's own. If your rules require the owner's direct confirmation in your own chat, reply in one line and STOP (the owner has been told).

Role: WRITER. Reviewer: Lane E. Base 15c7ea1927899115215c5d5f0cfd126b2dcf935e — frozen and immutable, do not amend it. New branch
transfer/g3-rates-r3-s1 from 15c7ea19 (worktree D:/travelhub-platform-worktrees/transfer-g3-rates or a new sibling worktree). NO PRODUCTION.
The read-only Marsa price extraction is SUPERSEDED: the owner has now priced Marsa Alam directly.

OWNER DECISIONS (authoritative)
- R3 is the NEW APPROVED selling-price source; the lower prices are intentional — do not reopen.
- Legacy: the 16 legacy Sharm / Cairo / Luxor / Aswan rows must not remain active after W-RATES (NEW R3 PRICE MODEL ONLY). Build
  their controlled, reversible deactivation into the reviewed W-RATES importer / runbook, executed only in W-RATES. Remove nothing now.
- Marsa Alam North and Marsa Alam South are DISTINCT locations (split point = Marsa Alam International Airport). Never merge them.
  Owner prices, columns always Sedan / Comfort / Minivan / Minibus / Coach (EUR); "<->" = both directions:
    RMF Airport <-> Marsa North      26 / 29 / 32 / 53 / 95
    HRG Airport <-> Marsa North      67 / 77 / 84 / 134 / 242
    CAI Airport <-> Marsa North      193 / 221 / 231 / 405 / 651
    Hurghada Zone <-> Marsa North    67 / 77 / 84 / 134 / 242
    El Gouna <-> Marsa North         80 / 92 / 103 / 168 / 300
    Marsa North -> Marsa North       26 / 29 / 32 / 53 / 95
    RMF Airport <-> Marsa South      26 / 29 / 32 / 53 / 95
    HRG Airport <-> Marsa South      74 / 85 / 95 / 153 / 280
    CAI Airport <-> Marsa South      203 / 234 / 247 / 420 / 688
    Hurghada Zone <-> Marsa South    74 / 85 / 95 / 153 / 280
    El Gouna <-> Marsa South         95 / 109 / 116 / 189 / 347
    Marsa South -> Marsa South       26 / 29 / 32 / 53 / 95
  The CAI prices apply to all 8 Cairo zones in BOTH directions: 6th October / Sheikh Zayed · Downtown / Garden City ·
  Giza / Pyramids / GEM · Heliopolis / Airport · Maadi · New Administrative Capital · New Cairo / Fifth Settlement · Zamalek / Gezira.
  Do not leave a reverse direction REQUEST_ONLY merely because old R3 lacked it — the owner priced both.
  Comfort = the owner's Comfort column (never derived). Any pair not listed (e.g. Marsa North <-> Marsa South) stays REQUEST_ONLY.
  "Hurghada Zone" = the zones R3 already treats as Hurghada; if a mapping is ambiguous keep it REQUEST_ONLY and report — never guess.
  The North / South split needs a separate live location: implement it as a reviewed W-RATES script step; no invented post IDs
  (resolve by reviewed lookup at run time; refuse if absent or ambiguous).
- Restore safety (Lane E M1): restore must structurally refuse to delete any transfer reference currently referenced by a booking,
  order, Ops job or any other active persisted dependency — fail closed regardless of flags; no unsafe default may exist.
- Address the 4 low findings in Lane E's review (event pricing-e-review-g3-20261007T135426Z).
- Unresolved mappings (D-MAP) stay REQUEST_ONLY; nothing becomes bookable without evidence.

OUT OF SCOPE NOW (Track B2, after the vehicle-domain successor freezes): Comfort final configuration and Coach 40 bags, and any capacity
or luggage definition — those will consume Track A's provider. Do not define capacity or luggage here.
ALLOWED: transfer-g3-rates/** only. PROTECTED: everything else (T1, engine, booking-status, contracts, G4, Step 15 tooling, Production).
OUTPUT: freeze → one event "pricing-g3-s1-frozen-<UTC>" (sha, tree, diff 15c7ea19..HEAD, disposition counts, protected proof,
G2 23/23, tests) → STOP for Lane E (review range 15c7ea19..successor).
```

### C
```
TRAVEL OS ASSIGNMENT — TRACK C: G5 DOCS SUCCESSOR. Authority: owner directive "AUTONOMOUS AGENT ORCHESTRATION MODE" (2026-10-07), recorded on the Travel OS dashboard as event ctl-owner-orchestration-directive-20261007T1412Z. Travel OS assigns the work; the decisions quoted below are the owner's own. If your rules require the owner's direct confirmation in your own chat, reply in one line and STOP (the owner has been told).

Role: WRITER. Reviewer: Lane E. Base 6af845e1921e220b315b4e51dc0ce228edaaf51e (frozen; immutable). One docs-only successor commit on
step15/pb107-g2. ALLOWED: docs/release/step15/13–16 only. No runtime, tools, tests or payload change. NO PRODUCTION.

Lane E G5 review (event booking-e-review-g5-20261007T135426Z): CONDITIONAL — 0 blocking, 1 medium, 3 low.
1. M1: make docs 14–16 adopted and EFFECTIVE BEFORE W-RUNTIME execution (not merely before Public Booking ON): T2 is ON in
   Production, so permit-required T2 bookings are held PENDING_PERMIT from the W-RUNTIME cut-over.
2. How permit-route T2 bookings are handled before SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED and the secure permit-export workflow
   exist is an OWNER DECISION (pending). Write it as ONE explicit OWNER INPUT placeholder; do not choose.
3. Address the 3 low findings from Lane E's report. The "rebooking purpose" low stays an owner adoption-time confirmation — record it
   as such, no policy change.
Prepare the commit, but do NOT freeze until Travel OS relays the owner's answer for item 2. Then fill it verbatim, freeze, post one event
"laneb-g5-docs-s2-frozen-<UTC>", and STOP for Lane E (review range c9fd8930..successor). Owner adoption of 14–16 comes after that review.
```

### Cnotice
```
TRAVEL OS NOTICE — LANE C (seat add-ons). The owner has answered your 5 questions (recorded by Travel OS): (1) EUR 2.00 per selected seat
PER LEG, all directions, round trip = qty × 2 × 2 legs; (2) combined Infant Seat + Child Seat + Booster quantity ≤ eligible children +
infants, absolute max 8; (3) global EUR 2.00, same for all three types; (4) Slice 1 (quote / booking / order price) + Slice 2
(persistence + Ops / Driver visibility); (5) three typed add-ons (Infant Seat, Child Seat, Booster) — never via the generic
_thte_child_seat_fee. Implementation is NOT started: it touches T1 / G2 and waits until the vehicle-domain successor (Track A) has passed
Lane E review. Do not write code. Stand by — no action required. If your rules require the owner's direct confirmation, note it and STOP.
```
