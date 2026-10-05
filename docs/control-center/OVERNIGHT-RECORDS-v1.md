# OVERNIGHT-RECORDS-v1 — controller records during the owner's absence (2026-10-05)

Under OWNER-AVAILABILITY-HOLD-v1 (f5a682cd…) and OVERNIGHT-PLAN-v1 (67b995a3…). Production writes 0. Lock
NO_MUTATION_IN_PROGRESS throughout. Sources: lane dashboard events (AGENT_DIRECT) and session / trigger run records.
Lane files live on the owner machine; only their sha256 is cited here.

## R1. Phase 3 — PHASE3-NEXT-WINDOW-READY = YES (BUILDER, events 04:47:00Z + 04:50:00Z)

| Item | Result |
|---|---|
| Weekly 20261004T184648Z-weekly (read-only, outside any window) | 6/6 artifacts on key 98350B1C4AF531E7; code archive PRESENT; checksums 7/7 OK (uploads-full 2,612,665,954 B in 6 m 53 s, one read-only ssh per archive); restore-proof reference RESTORE_PROOF = PASS; evidence WEEKLY-CHECKSUM-RESULT.txt 95396e0f… |
| Newest daily 20261005T014002Z-daily | 5/5 encrypted on 98350B1C4AF531E7; `sha256sum -c` OK; result OK (last_run 01:40:44Z) |
| Frozen R0 | NEXT-WINDOW-R0-FROZEN.md 32d7bbf5…, script R0-FROZEN-next-window-ro.sh 9e8da291…: read-only, one ssh session, a timeout per step, local hard timeout 1200 s; steps L, H (human operator confirmation), 1–15; step 14 cites the weekly evidence (NO re-checksum inside the window); step 15 #457 fingerprint = 3205078e |
| Expected R0 duration | ~20 s (validated 04:47:41–04:47:57Z, all PASS); worst case bounded by the timeouts (1170 s) |
| Remaining condition (owner / human) | an explicit owner slot + a NAMED human operator confirmed present for the FULL window + the controller's lock grant. No window opens automatically. |

The W-PHASE3-3 lesson is closed: the large weekly checksum now runs outside the window and R0 is time-bounded.
P3 stays WAITING_OWNER_AVAILABILITY (not counted as an owner question).

## R2. Public Booking — Lane C items D-A … SEQ (event 04:42:58Z; PB-RESCOPE-ITEMS.md c411118b…)

Lane C's wording is quoted word for word in the dashboard event; the classification below is the controller's (contract v3 §1:
agent-answerable items never go to the owner).

| Item | Lane C wording (short) | Classification | Basis / resolution |
|---|---|---|---|
| D-A | Permit rule for an engine location with no GEO region (Cairo / Luxor / Aswan; SSH until Lane F sets it) | **EVIDENCE_REQUIRED** (Lane F) | M11: one permit source = the GEO zone data. Lane F assigns a region to every live-rated location in pricing r2. A residual location with no verified region is already covered by owner rule OD-GEO ("no verified zone / rate → NO AUTO PRICE") → REQUEST_ONLY; no guessed PENDING_PERMIT. Becomes an owner question only if the evidence cannot place a location AND it must stay instantly bookable. |
| D-B | Region value of the SSH (Sharm El Sheikh / Sinai) node | **ENGINEERING_DECISION** (data) | Owner OD-GEO-3 already places Sharm in the Sinai zone set → region = SINAI. Sub-item carried as **EVIDENCE_REQUIRED** (Lane C/F, from existing operational evidence): which Sinai movements the permit rule applies to (inside Sinai; Sinai ↔ Red Sea). No permit behaviour is inferred for Sinai until evidenced. |
| D-C | customer_booking_status after Ops confirms a REQUEST_ONLY request | **ENGINEERING_DECISION** | v3 §16 defines REQUEST_ONLY / OPS_CONFIRMATION; no third customer status value is invented. Ops confirmation uses the existing confirmation path and the customer gets the normal confirmation. Owner only if a distinct customer label is wanted (not required). |
| D-D | Booster fee storage | **ENGINEERING_DECISION** | Within owner S5: the canonical engine reads the existing per-vehicle meta `_thte_child_seat_fee` = 2.00 (EUR) on vehicles 79–82 via ChildSeatRule, direction-aware (Arrival free), quote = re-price = cart = book; never plugin-only; no hard-coded customer price. |
| R-1 | REQUEST_ONLY gating in T1 vs an explicit T2 check | **ENGINEERING_DECISION** | T1 gating; T2 byte-unchanged (Phase 4's T2 pin in step15.php stays valid); consistent with owner S4 (no T2 bypass). |
| SEQ | Runtime successor strictly after Phase 4 activation + observation, then a Step 15 tooling successor | **ENGINEERING_DECISION** | Matches PHASE4-SEQUENCING-v1 (f8236d7a…). |

**Owner decisions from D-A … SEQ: 0.** OPEN OWNER QUESTIONS — TRANSFER LAUNCH stays **1** (C1 Comfort).

### Dependency / order (PB-DEPENDENCY-ORDER.md f4c86919…)
- Successors: contracts 1.0.6 → **1.0.7** (git-verified); runtime successor = 2 pinned files (T1 050cc309…, TransferIntakeValidation
  64aad23d…; T2 / LineComposer / OrderLineEvidence / SupplementPolicy / TB plugin unchanged); Public Booking (parent 8fb22f70);
  Lane F data (node regions); Step 15 tooling successor (new step15.php pins → new Phase 4 PAYLOAD_TREE).
- **PHASE4_OVERLAP = NONE.** a6562049 activates and is observed before the runtime successor; its observer is stopped in that window.
- Permit path: Lane F region (single source) → T1 sealed → T2 unchanged → engine args → adapter → booking dual-status table →
  ops facts.
- #457 protection: CREATE-only table, no event, facts only where a row exists.
- Window order W-a … W-i: consumers before producers; T1 last of the runtime.

## R3. C2 — permit / passport evidence (event 04:42:58Z; C2-PERMIT-EVIDENCE.md cafc1afb…)

- Existing workflow: lead-traveller passport number only, encrypted in DocumentVault (key outside git) as hidden order-item
  meta + an opaque document_ref; no key → `passport_pending` → Ops readiness flags it and the operator collects it.
- **PERMIT_DATA_REQUIRED (evidenced)** = lead_traveller.passport_number (encrypted, document_ref) · traveller given_name +
  family_name on permit routes · traveller.nationality OPTIONAL.
- NOT evidenced: co-traveller passports, date of birth, expiry, issuing country, vehicle / driver permit data (no permit-authority
  source in the system).
- **COLLECTION_POINT_RECOMMENDATION = secure post-booking Ops flow.** No new checkout PII fields. Passport data never in Woo
  notes, emails, offer tokens, logs or the dashboard.
- C2 stays **EVIDENCE_REQUIRED** (not counted): the one missing input is evidence, not a business choice — the permit
  authority's actual field list, from Ops. It becomes an owner decision only if that list forces a choice (e.g. collecting
  co-traveller passports at checkout vs post-booking).

## R4. Incident — `fire_trigger` on a persistent-session routine created a new cloud session (05:16Z)

- 05:16:24Z the controller called `fire_trigger` on trig_01YGMkuGYbF6bhJ1JRFSSYAF (Lane F wake, ACK-first) to start Lane F
  early (BUILDER's checksum-done was already posted at 04:47Z). Instead of waking Lane F's bridge session
  (session_015jUpTKCKTXsyGv6X3am8JJ), it created a NEW cloud session session_014Twe4gjF9MdC1YDdkk7Y14 (no owner-machine access).
- Controller interrupted it at once; it went idle at 05:16:36Z after ~12 s; **dashboard writes 0, Production writes 0**.
  Archiving it was refused by the permission layer; it is left idle for the owner to archive.
- Lane F's real wake is the scheduled run at 05:30Z (scheduled runs deliver into the persistent session, as verified for
  BUILDER and Lane C at 04:38Z). Lesson: **never `fire_trigger` a persistent-session routine; use a scheduled run_once.**

## R5. Pricing — Lane F r2 candidate (events 05:32:21Z ACK + 05:37:13Z done)

- Wake verified: trig_01YGMkuGYbF6bhJ1JRFSSYAF delivered 05:30:44Z into session_015jUpTKCKTXsyGv6X3am8JJ. **ACK = PASS**:
  contract_read v2 f71cddd7 + v3 30c22668 + overnight plan 67b995a3; 9/9 rules LOADED; the old 23:45Z items all OWNER_DECIDED
  with sources; **stale owner questions reopened = 0**.
- Candidate `lane-f/pricing-v2-r2/`: data sha256 273d6b4c…, SHA256SUMS 1fa1252f…; workbook THE_AllPrices_v2 9360e9ff… read-only.
  1828 routes = **1148 priced** (608 base↔zone · 500 inter-zone from the selling base · 4 same-zone · 36 OPERATING_RULE_WINS
  overrides) + **680 REQUEST_ONLY** (492 explicit-reverse · 36 rule-reverse · 132 same-zone without a price · 20 anchors).
  39 zones (10 Red Sea), 9 nodes. **Comfort priced = 0** (COMMERCIAL_DATA_GAP). 1148/1148 priced cells re-read from the
  workbook, 0 mismatches; two runs byte-identical. Owner questions from Lane F: 0.
- Conformance gaps recorded, not reopened: CG-1 workbook column K "Coach (17-35)" / live post 82 "Coach (17-35 pax)" vs contract
  Bus sellable capacity 40 (EVIDENCE_REQUIRED, sent to Lane E); CG-2 no Comfort column (= C1).
- Controller checks for Lane E: zones_red_sea = 10 vs the earlier 11-zone PS-RS set; Jaz Aquaviva handling; per-leg rounding.
- Lane E started early on a new scheduled run_once (trig_01WkMhM7pvrgG496NKUf8i6S, 06:18Z); the 06:45Z trigger is disabled.

## R6. Pricing — Lane E review of r2 (event 06:23:08Z; REVIEW-RESULT-PRICING-V2-R2.md 50f2c2df…)

- Wake verified: trig_01WkMhM7pvrgG496NKUf8i6S delivered 06:19:21Z into session_016skgqpxU2srHD5fJL5MDru (its own session,
  not a new cloud session).
- **REVIEW_GO** on data 273d6b4c…: CLASS 1 = 0, CLASS 2 = 0, CLASS 3 = 3. All 1,148 priced rows independently re-derived
  from THE_AllPrices_v2 9360e9ff…: 0 provenance / value / label / arithmetic errors; no per-leg rounding; no inferred reverse;
  no invented price; Comfort 0; anchors REQUEST_ONLY; Jaz Aquaviva HOLD.
- CLASS 3: (a) Kalawy GEO leaf missing — its hotel endpoints are correctly REQUEST_ONLY; (b) OWNER-TRANSFER-PRICING-v1 wording
  not re-read (arithmetic and provenance of all 36 operating-rule rows verified); (c) CG-1.
- **CG-1:** column K → BUS is evidenced by vehicle type; its capacity 17–35 vs the contract's Bus 40 = COMMERCIAL_DATA_GAP.
  The controller raises it as owner question **C3** (register db488ed0…): it is a genuine commercial choice (does the
  column-K price cover 36–40 pax?), and "no invented price" forbids assuming it. Recommendation: Bus instant-bookable up to
  35 pax at the column-K price; 36–40 = REQUEST_ONLY / OPS_QUOTE until the owner decides.
- OPEN OWNER QUESTIONS — TRANSFER LAUNCH: **2** (C1 Comfort, C3 Bus 36–40).
