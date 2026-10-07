# TRANSFER-G3-DECISIONS-BASELINE-v1 — G3 owner decisions · W-RUNTIME prep baseline COMPLETE · Q-T6 closed · Q-T5 interim rule

> **AMENDED 2026-10-07T02:30Z by OWNER-DECISIONS-QT5-QT7-v1:** Q-T7 APPROVED option 2; Q-T5 closed; §F-restart replaced by §F-restart-v2.

Recorded: 2026-10-06T22:20Z (UTC) · Controller · Authority: owner "OWNER DECISIONS + BASELINE UPDATE — TRANSFER / PUBLIC BOOKING"
No Production write by the controller. Theme + Content OS HOLD.

## A. G3 — STOPPED until Lane F is re-issued (Lane F session_015Cp81Q7SECucuNV8k4C5ev "LANE F — G3", created 22:07:42Z, connected, waiting)
Facts relayed by the owner (no Lane F event on the dashboard yet): 27 unmapped R3 locations (265 rows mapped); 30 conflicting
Marsa Alam engine keys; booster cannot be enforced correctly in the current engine without touching Engine / T1.

| # | Owner decision |
|---|---|
| 1 | **Unmapped R3 locations:** do NOT silently limit launch to 265 rows. Lane F first produces an OWNER DECISION PACK for the 27 unmapped locations (per location / route: R3 name / code, origin, destination, class, R3 status, R3 price if any, PRICE_EXISTS / PRICE_MISSING, LIVE_LOCATION_MAPPING_MISSING, evidence-backed candidate live location, exact missing mapping / new-location requirement). Blocker is mapping, not pricing; never re-price a row with an approved R3 price; only genuinely missing prices go to the owner. No Production, no invented post IDs or mappings. |
| 2 | **Marsa Alam North / South:** split point = MARSA ALAM INTERNATIONAL AIRPORT (north side before the airport = NORTH; past the airport southward = SOUTH). Do not collapse to one price; do not choose between conflicting R3 prices. Until a reviewed live location split / mapping exists, the 30 conflicting engine keys stay REQUEST_ONLY. Location-model change goes in the pack. No G1 / T1 / G2 change. |
| 3 | **Booster: DEFERRED OUT OF G3.** No Transfer Engine / T1 change now; never set `_thte_child_seat_fee = 2.00` in a way that charges arrivals. Rule unchanged (arrival FREE, non-arrival EUR 2 per seat) → later separately reviewed Engine / T1 successor. Current launch must not advertise an automated paid-booster price the engine cannot enforce. |
| 4 | **Comfort / Coach: APPROVED TO CONTINUE.** Comfort per reviewed Comfort / H1 rules; unsupported fields (title, slug, luggage capacity, …) → OWNER INPUT. Coach vehicle 82: 17–40, max 40, same Coach price, no 36–40 surcharge. |

Consequences recorded by the controller:
- G4 must not advertise / charge an automated paid-booster price → G4 amendment 2 (appendix).
- New post-launch item: BOOSTER_ENGINE_T1_SUCCESSOR (separately reviewed).
- W-RUNTIME blockers 7–8 (G3 reviewed + frozen) now wait on the pack, the owner's pack decisions and the rest of G3 → owner question Q-T7.

## B. G5 / Lane B
G5 operating inputs resolved (OWNER-INPUT-G5-OPERATING-FLOW-v1). SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED recorded as a
pre-Public-Booking-ON technical dependency. Lane B: one docs-only successor commit on top of 9dac58bf93af6af898b314f8eac128f84c1c0914
(text §B-amend in OWNER-INPUT-G5-OPERATING-FLOW-v1), then Lane E reviews the combined delta c9fd8930..successor.
State 22:20Z: **not yet delivered** — Lane B session idle since 22:03Z, asking for a signature on doc 15 (M3 adoption copy).
Adoption signature comes **after** the Lane E targeted review, not before.

## C. W-RUNTIME preparation baseline — COMPLETE / CLEAN (preparation evidence only; repeated fresh at pre-flight)
| Check | Result |
|---|---|
| Manifest | 1,701 files = pinned d19a79de…; 0 changed / 0 added / 0 removed |
| G2 pre-existing payload files | 8 / 8 MATCH (8fb22f70 blobs) |
| Regions 62–74 | 13 / 13 MATCH |
| T2 / public Transfer Booking / proxy / maintenance | ON / OFF / 458 MATCH / NO |
| G1-M1 | PASS — travelhub-quotation not installed; TRAVELHUB_TRANSFER_CHANNELS undefined |
| #457 v2 | **MATCH** f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb — exact approved fp457-v2.php, read-only (owner relay) |
| Production writes | 0 |
Sources: event w-runtime-prep-baseline-20261006T220848Z (#457 then NOT RUN) + owner relay of the authorized #457 v2 read (MATCH).

## D. Q-T6 — CLOSED
The authorized read-only #457 v2 call was executed and MATCHED.

## E. Q-T5 — OPEN (not a W-RUNTIME blocker; must be resolved with the secure passport storage policy before Public Booking ON)
Interim rule (owner): do NOT auto-delete WhatsApp / Email source copies until an approved retention policy exists; do not duplicate
passport images internally; restrict access to the inbound mailbox / chat; once secure storage exists the canonical copy is the
secure document; source-copy retention / deletion follows a separately approved retention policy.

## F. Blockers
### To W-RUNTIME
| # | Blocker | State |
|---|---|---|
| 1 | G2 M1 / M2 / M3 — Lane B successor docs → Lane E targeted review PASS → owner adopts 14 / 15 / 16 | OPEN (amendment not yet delivered) |
| 1a / 1b | topology proof; G1 review + conditions recorded | CLOSED |
| 1c | G1-M1 invariant | PASS at prep; fresh at pre-flight |
| 2 | owner W-RUNTIME authorization (operator, slot, connectivity) | OPEN |
| 3–6 | labelled snapshot; fresh manifest pinned; #457 v2; live regions | prep CLEAN; fresh at pre-flight |
| 7–8 | G3 reviewed + frozen (Comfort config; R3 runtime) | OPEN — waits on Lane F restart, owner pack decisions (see Q-T7) |
| 9 | core-contracts-v1.0.7 tag after review PASS | OPEN — controller authorizes after 1 is closed |
| acceptance | G1-M2 guard checks post-install; failure → stop + rollback, never booking-status alone | at window |

### To Public Booking ON (in addition to W-RUNTIME accepted)
W-RATES done (G3 incl. pack decisions, Comfort / Coach config) · SHADOW done (G4 reviewed + deployed; G5 complete) ·
27 unmapped locations + Marsa Alam split decided and mapped (or explicitly REQUEST_ONLY by owner decision) · G1-M3 runbook +
G5 procedure adopted · SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED built + Lane E reviewed · Q-T5 retention policy approved ·
SEC-1 read-only review (non-blocking unless launch-blocking) · Ops checkpoint record + permit export sheet location settled
(Lane C report; separate reviewed change if missing) · no automated paid-booster price advertised · G1-M1 / G1-M2 still true ·
OWNER GO.

## G. Owner question raised
**Q-T7** — Must W-RUNTIME wait for the full G3 including the 27-location pack decisions, or may blockers 7–8 be met by a reviewed
G3 freeze in which the unmapped-location rows and the 30 Marsa Alam keys are listed explicitly as REQUEST_ONLY, with the pack
decisions delivered as a reviewed G3 delta before W-RATES? Recommended: the second. W-RUNTIME installs runtime only; G3 is
installed in W-RATES; nothing is silently dropped and Public Booking ON still requires the pack decisions.

---

# Appendix — owner-direct texts

## §F-restart — Lane F (session_015Cp81Q7SECucuNV8k4C5ev)
```
OWNER DIRECT — LANE F, G3 RESTART WITH OWNER DECISIONS. Base / worktree / branch unchanged: 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9,
D:/travelhub-platform-worktrees/transfer-g3-rates, transfer/g3-rates-r3. LANE-F-G3-START-BRIEF-v2 stays in force except where this
message changes it. NO PRODUCTION. No invented post IDs, mappings, prices or vehicle fields. Dashboard events: YES.

STEP 1 — OWNER DECISION PACK (read-only analysis first; then STOP for my decisions)
 a) 27 unmapped R3 locations. Do NOT silently limit launch to the 265 mapped rows. For every unmapped location / affected route give:
    R3 location name / code; origin; destination; vehicle class; current R3 status; current R3 price if one exists;
    PRICE_EXISTS / PRICE_MISSING; LIVE_LOCATION_MAPPING_MISSING; candidate existing live location ONLY if evidence supports it
    (cite the evidence); the exact missing mapping / new-location requirement.
    The blocker is primarily LIVE LOCATION MAPPING, not pricing. Do NOT ask me to re-price any row that already has an approved
    R3 price; only rows genuinely missing a price come back to me for pricing.
 b) Marsa Alam North / South. My rule: MARSA ALAM INTERNATIONAL AIRPORT is the split point. From the northern / Hurghada side,
    before reaching Marsa Alam Airport = MARSA ALAM NORTH; after passing Marsa Alam Airport toward the south = MARSA ALAM SOUTH.
    Do NOT collapse North and South to one price. Do NOT choose one of the conflicting R3 prices. Until a reviewed live location
    split / mapping exists, the 30 conflicting engine keys stay REQUEST_ONLY. Put the required location-model change (which live
    locations / mappings must exist) in the pack. No G1 / T1 / G2 change for this.
 Output: pack (CSV + short summary) in the G3 worktree with sha256; counts by PRICE_EXISTS / PRICE_MISSING and mapping status;
 one event "pricing-g3-owner-pack-<UTC>"; then STOP for my decisions on the pack.

STEP 2 — continue in parallel (independent of the pack)
 - Comfort (G-CFG-1): continue with the reviewed Comfort / H1 class rules. Do NOT invent title, slug, luggage capacity or any
   unsupported field — return each as OWNER INPUT.
 - Coach vehicle 82 (G-CFG-2): Coach 17–40, max capacity 40, same Coach pricing, no 36–40 surcharge.
 - R3 import package: mapping is an explicit, reviewable input table. Rows without a reviewed live mapping and the 30 Marsa Alam
   keys are listed explicitly as REQUEST_ONLY — never silently dropped. Comfort never re-sums components; exact decimals;
   --dry-run; export-before-write + tested restore.
 - W-RATES draft runbook as before.

BOOSTER — DEFERRED OUT OF G3 (approved). Remove deliverable (d). Do NOT modify the Transfer Engine or T1. Do NOT set
_thte_child_seat_fee = 2.00 (or any value) in any way that could charge arrivals. The rule stays: arrival booster FREE,
non-arrival EUR 2 per seat — implemented later by a separately reviewed Engine / T1 successor.

Do NOT freeze G3 for Lane E until I have decided the pack, unless I tell you otherwise. Protected set and freeze proofs as in
brief v2. Any stop condition → STOP and report.
```

## §C-amend2 — Lane C (G4, booster)
```
OWNER DIRECT — LANE C, G4 AMENDMENT 2 (booster). Automated booster pricing is deferred out of G3 to a later, separately reviewed
Engine / T1 successor. G4 must NOT display, advertise or charge an automated paid-booster price. Arrival booster stays FREE as
today. For non-arrival booster requests, report read-only what the current reviewed runtime does; do not invent a price or a new
flow — leave it as OWNER INPUT in your freeze report. G4 does not set or apply _thte_child_seat_fee. Everything else unchanged.
```
