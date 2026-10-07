# FINAL-CONTROL-SYNC-v1 — Transfer / Public Booking launch control state

Recorded: 2026-10-07T02:36Z (UTC) · Controller · Authority: owner "OWNER DIRECT — FINAL CONTROL SYNC / TRANSFER LAUNCH".
Consolidates G4 review, booster live audit, Q-T5 / Q-T7 / Q-T8, G3 restart, G5 final amendment, W-RUNTIME prep baseline.
No Production deployment, no Production writes, no protected runtime file change. Settled decisions not reopened. Theme + Content OS HOLD.

## 1. Authoritative state
| Item | State | Evidence |
|---|---|---|
| G1 runtime | 5048bc0f REVIEW_GO_CONDITIONAL; carried G1-M1 / G1-M2 / G1-M3 | TRANSFER-CORRECTION-G1-QT4-v1 |
| G2 Step15 tooling | c9fd8930 REVIEW_GO_CONDITIONAL; separate lineage; payload 23 / 23 vs 5048bc0f | TRANSFER-G3-G4-RELEASE-v1 |
| G2 docs (M1–M3 + G5) | 9dac58bf frozen; **final successor pending** (text §B-final) → Lane E → owner adopts 14–16 | this record |
| G3 | **STOPPED → restart pending** (text §F-final); freeze allowed under Q-T7 option 2; installs in W-RATES only | OWNER-DECISIONS-QT5-QT7-v1 |
| G4 | 22f4e846 **REVIEW_GO_CONDITIONAL** (0 / 0 / 5); no code change required; own deployment payload for SHADOW; not merged into W-RUNTIME | G4-REVIEW-RESULT-v1 |
| W-RUNTIME prep baseline | **COMPLETE / CLEAN** (manifest 1,701 = d19a79de; PRE 8 / 8; regions 13 / 13; T2 ON; public TB OFF; proxy 458; maintenance NO; G1-M1 PASS; #457 v2 MATCH f316451a…8ccb; writes 0) — preparation evidence only | TRANSFER-G3-DECISIONS-BASELINE-v1 |
| Booster live audit | **ACCEPTED — incident CLOSED** | §3 |
| Q-T5 / Q-T7 / Q-T8 | **CLOSED** | §2 |
| Production | T2 ON; Transfer Booking public OFF; production_lock FREE; writes 0 | — |

## 2. Owner decisions closed
- **Q-T5 CLOSED — APPROVED** (passport purpose-limited; temporary handling; same-day deletion on permit issuance; prohibited stores;
  delayed-permit disposition; dependency SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED incl. no passport bytes / base64 in booking tables,
  upload / read / deletion audit metadata, secure failure handling, independently reviewed retention controls). Not a W-RUNTIME blocker.
- **Q-T7 CLOSED — APPROVED OPTION 2** (reviewed G3 freeze with every unresolved route explicitly REQUEST_ONLY; no silent omission, no
  invented pricing, no automatic booking on unresolved routes; pack decisions via separately reviewed G3 successor before W-RATES).
- **Q-T8 CLOSED — APPROVED**: passport number may appear on the PERMIT EXPORT SHEET **only when required by the responsible authority**.
  Export sheet = temporary sensitive artifact; same-day deletion of the sheet and company-controlled working copies containing passport
  numbers after permit issuance, metadata-only deletion evidence; never delete official authority records or legally required evidence;
  export workflow independently reviewed before Public Booking ON.

## 3. Booster live audit — ACCEPTED, incident CLOSED
Event booster-live-audit-20261007T022401Z (BUILDER read-only SSH 02:23:05–02:23:42Z; report 0c13c2e9…): `_thte_child_seat_fee` absent
on all vehicles (79–82 none; 0 other posts); live ChildSeatRule `wp-content/plugins/travel-hub-transfer-engine/src/Pricing/Rules/ChildSeatRule.php`
sha256 759d691880592c3393b53cc6a211fdffd6c45b97bc8028a323f21d806e138369 = reviewed source, not direction-aware; T2 ON since
2026-10-05T21:05:15Z; 0 orders; EUR 0 booster fees; confirmed overcharge NO; exposure EUR 0; writes 0.
**Owner decision:** suspected LIVE_OVERCHARGE closed; no emergency correction. Keep the fee absent or zero until the direction-aware
Engine / T1 successor passes independent review.

**New fail-closed preflight assertion (W-RUNTIME, W-RATES, Public Booking ON):** read-only check that no `_thte_child_seat_fee` (or any
booster fee configuration) is non-zero anywhere → any non-zero value = **STOP and report**. Applies until the direction-aware correction
is reviewed and deployed.

**Non-arrival booster pricing gap (owner condition before Public Booking ON):** the audit states "NON-ARRIVAL EUR 2 currently not
collected". With the fee absent and a direction-blind rule, a non-arrival booster that can be selected online would be priced EUR 0 —
an unapproved automated free price. Whether the public flow lets a customer select a booster is **not evidenced** in the Control Center.
→ read-only fact check by Lane C (§C-booster-ro); if selection exists, the owner chooses **Q-T9**: A REQUEST_ONLY for booster bookings ·
B disable online booster selection · C separately reviewed Engine / T1 correction. No workaround invented.

## 4. Remaining W-RUNTIME gates
1 Lane B final docs successor · 2 Lane E docs review · 3 owner adoption of Ops procedures (14–16) · 4 G3 frozen + Lane E reviewed (Q-T7
option 2) · 5 core-contracts-v1.0.7 tag after required reviews · 6 named Production operator · 7 explicit owner-approved window · 8 stable
connectivity · 9 fresh labelled snapshot · 10 fresh manifest · 11 fresh #457 v2 · 12 fresh regions · 13 fresh G1-M1 · **14 booster
fee fail-closed assertion**. During the window: G1-M2 must pass; any failure → STOP / ROLLBACK; never remove booking-status alone.
No execution without the owner's explicit window authorization.

## 5. Remaining Public Booking ON gates
W-RUNTIME accepted · W-RATES accepted (booster assertion) · G3 location / pricing decisions applied or unresolved routes explicitly
REQUEST_ONLY · Comfort configuration verified · Coach configuration verified · G4 deployment payload independently reviewed · G4 SHADOW
acceptance · G5 permit procedures operational · Ops manual checkpoint recording · SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED implemented +
independently reviewed · secure temporary permit export workflow implemented + independently reviewed · nationality / passport-number
verification procedure · same-day deletion controls · SEC-1 read-only review · live WhatsApp / Email configuration verified · booster
selection / pricing fail-closed (Q-T9 if selection exists) + booster assertion · G1-M1 / G1-M2 maintained · runbooks adopted (incl.
G1-M3) · OWNER GO · post-ON observation and acceptance. No PRODUCTION_LIVE / PRODUCTION_ACCEPTED classification before the evidence exists.

## 6. Next recommended execution sequence (owner sends each text in the lane's own chat)
1. Lane F ← §F-final (G3 pack + Step 2; may freeze under Q-T7 option 2) — W-RUNTIME critical path.
2. Lane B ← §B-final (one docs successor on 9dac58bf) → then Lane E docs review c9fd8930 → successor → owner signs 14–16.
3. Lane C ← §C-booster-ro (read-only booster selection facts) → owner Q-T9 only if selection exists.
4. Read-only lane ← SEC-1-READONLY-REVIEW-ORDER-v1 (any time; non-blocking unless launch-blocking).
5. Lane E ← G3 freeze review when Lane F freezes.
6. Controller authorizes core-contracts-v1.0.7 tag → owner requests the W-RUNTIME window → fresh pre-flight (incl. booster assertion) → grant.
7. In parallel, not on the W-RUNTIME path: assign + build SECURE_TEMPORARY_PASSPORT_HANDLING and the secure permit export workflow
   (separate isolated capabilities, Lane E reviewed; integration point party.v1 travellers[].document_ref); G4 deployment payload for SHADOW.

---

# Appendix — owner-direct texts (supersede all earlier Lane F / Lane B texts)

## §F-final — Lane F (session_015Cp81Q7SECucuNV8k4C5ev)
```
OWNER DIRECT — LANE F, G3 RESTART WITH OWNER DECISIONS (v3, final). Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 · worktree
D:/travelhub-platform-worktrees/transfer-g3-rates · branch transfer/g3-rates-r3 · canonical git common directory D:/travelhub-platform/.git
(do NOT treat the backend-core parent folder as a Git worktree). LANE-F-G3-START-BRIEF-v2 stays in force except where this
message changes it. NO PRODUCTION. No invented post IDs, mappings, prices or vehicle fields. Dashboard events: YES.

STEP 1 — OWNER DECISION PACK (read-only analysis; then wait for my decisions — Step 2 continues meanwhile)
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
 one event "pricing-g3-owner-pack-<UTC>"; then wait for my decisions on the pack (Step 2 continues meanwhile).

STEP 2 — continue in parallel (independent of the pack)
 - Comfort (G-CFG-1): continue with the reviewed Comfort / H1 class rules. Do NOT invent title, slug, luggage capacity or any
   unsupported field — return each as OWNER INPUT.
 - Coach vehicle 82 (G-CFG-2): Coach 17–40, max capacity 40, same Coach pricing, no 36–40 surcharge.
 - R3 import package: mapping is an explicit, reviewable input table. Rows without a reviewed live mapping and the 30 Marsa Alam
   keys are listed explicitly as REQUEST_ONLY — never silently dropped. Comfort uses the approved raw_selling_base directly and is
   never reconstructed by summing components; exact decimals;
   --dry-run; export-before-write + tested restore.
 - W-RATES draft runbook as before.

BOOSTER — DEFERRED OUT OF G3 (approved). Remove deliverable (d). Do NOT modify ChildSeatRule, the Transfer Engine or T1. Do NOT
configure any non-zero _thte_child_seat_fee until the direction-aware successor has passed independent review. The rule stays: arrival booster FREE,
non-arrival EUR 2 per seat — implemented later by a separately reviewed Engine / T1 successor.

FREEZE RULE (my Q-T7 decision): you MAY freeze G3 for Lane E once Step 2 is complete and the pack is delivered — without waiting
for my pack decisions — provided every unmapped-location row and all 30 conflicting Marsa Alam keys are listed explicitly as
REQUEST_ONLY (never dropped). Those routes must not become automatically bookable until I approve their mapping and pricing; my
pack decisions then come as a separately reviewed G3 successor before W-RATES. G3 is never installed in W-RUNTIME. Protected set and freeze proofs as in brief v2. Any stop condition →
STOP and report.
```

## §B-final — Lane B (session_018YtYUA1FgQ8eohKX9fpvky)
```
OWNER DIRECT — LANE B, G5 FINAL AMENDMENT. Your docs delta 9dac58bf93af6af898b314f8eac128f84c1c0914 stays frozen as is. Make ONE
docs-only successor commit on top of it, updating docs 13–16 where necessary. DOCS ONLY — no runtime code, no G2 payload / tooling change.
Record my final permit / passport flow:
1. Checkpoint: selected MANUALLY by Operations and recorded inside the Ops permit workflow. No automatic selection, no customer
   selection. A permit-required booking stays PENDING_PERMIT until the permit information is operationally complete. T10 unchanged.
2. Permit submission: Operations data → SECURE PERMIT EXPORT SHEET → Ops sends / submits the permit package to the responsible
   authority. No authority API assumed; no automated submission.
   Sheet fields: full name (every passenger); nationality (every passenger); passport number (every passenger) ONLY when the
   responsible authority requires it — never otherwise; hotel; room number(s); movement date; movement time; vehicle details;
   driver details; checkpoint manually selected by Ops. Passenger names come from approved booking / Ops data, never from passport images.
3. Export sheet = temporary sensitive artifact: never in public directories, WordPress Media, booking notes, CRM free-text, logs or
   public URLs. Once the authority issues the permit: delete the temporary export sheet and company-controlled working copies
   containing passport numbers, the SAME DAY, with metadata-only deletion evidence. Do not delete an official authority record or
   legally required evidence.
4. Passport images: used ONLY to verify (a) nationality and (b) passport number; no other extraction. Inbound by WhatsApp or Email
   (approved channels, never the document store) → Ops → secure TEMPORARY handling → verification → permit preparation → on permit
   issuance delete the temporary image immediately, completed the SAME DAY; remove company-controlled WhatsApp / Email copies where
   technically possible. Never in WordPress Media, booking notes, CRM records, logs, public URLs or a permanent archive; no
   unnecessary duplication. Do not claim deletion from customer devices, provider backups or systems outside company control.
5. Minimisation: passport numbers and other sensitive permit data are not retained beyond the operational purpose unless an
   independently verified legal or regulatory requirement applies.
6. Delayed permit: flag for Ops review; documented disposition required; never silently extend retention; no indefinite storage.
7. Explicit technical dependencies (keep visible; do not describe mechanisms that do not exist yet):
   - SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED — private temporary storage; authorized Ops access only; temporary opaque document
     reference; no public URL; no passport bytes / base64 in booking tables; no passport data in logs; upload / read / deletion audit
     metadata; immediate + same-day deletion; secure failure handling; independently reviewed retention controls. Before Public Booking ON.
   - Secure temporary permit export workflow — independently reviewed before Public Booking ON (the export does not exist in code today).
   - Per-passenger names / nationality: current runtime holds the lead traveller only; Ops collects the rest.
8. Remove: any 48-hour retention wording; any permanent passport storage / DocumentVault assumption; all resolved OWNER INPUT
   placeholders (checkpoint, submission channel, passport path, inbound copy retention, passport-number field).
Freeze the successor; `git diff --stat c9fd8930..<successor>` = docs paths only; one dashboard event; STOP. Lane E then reviews the
whole docs delta c9fd8930 → <successor>. My adoption / signature of docs 14–16 comes AFTER that review.
```

## §C-booster-ro — Lane C (session_01DRcUboqapYCZwSbFR3mtNP)
```
OWNER DIRECT — LANE C, READ-ONLY BOOSTER FACT CHECK (no code change, no commit). On 5048bc0f and on G4 22f4e846, report:
1. Can a customer select a booster / child seat anywhere in the public booking flow (G4) or any other public path? Name file + function.
2. If selected on a NON-ARRIVAL journey with _thte_child_seat_fee absent, what price results (expected EUR 0 per Lane E finding D)?
3. For each of my options, whether it can be done inside travelhub-public-transfer/ only, without touching ChildSeatRule, the
   Transfer Engine, T1, G1 booking-status or the G2 payload: A) booster selection makes the booking REQUEST_ONLY;
   B) disable online booster selection; C) is Engine / T1 only by definition.
One event "booking-booster-selection-facts-<UTC>"; STOP.
```
