# OWNER-DECISIONS-QT5-QT7-v1 — passport minimisation + same-day deletion (Q-T5) · G3 freeze rule (Q-T7)

Recorded: 2026-10-07T02:30Z (UTC) · Controller · Authority: owner "OWNER FINAL DECISION — Q-T5 PASSPORT DATA MINIMIZATION AND
SAME-DAY DELETION". Supersedes the permanent-storage assumption in OWNER-INPUT-G5-OPERATING-FLOW-v1 §2 and the interim Q-T5 rule.
No Production change. Theme + Content OS HOLD.

## Q-T5 — APPROVED (CLOSED)
"Previous 48-hour retention proposal is CANCELLED." Control Center note: no 48-hour proposal is recorded in the Control Center; the
cancellation is recorded as owner text so that no lane document may carry one.

| Rule | Owner text (condensed) |
|---|---|
| Purpose | passport image used ONLY to verify (1) passenger nationality and (2) passenger passport number. No other extraction or use. |
| Lifecycle | customer → WhatsApp / Email → Ops → secure temporary handling → Ops verifies nationality + passport number → verified info prepares the permit → on permit issuance: delete the temporary image **immediately**, complete deletion **the same day**, remove company-controlled WhatsApp / Email copies where technically possible |
| Never | permanent passport images; WordPress Media; booking notes; CRM records; logs |
| Honesty | do not claim deletion from customer devices, provider backups or systems outside company control |
| Minimisation | no additional extraction; passenger names from approved booking / Ops data; passport number + nationality not retained beyond the operational purpose unless an independently verified legal requirement applies |
| Delay beyond same day | flag for Ops review; no indefinite automatic retention; documented disposition; never silently extend retention |

### Dependency replaced
**SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED → SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED** (independently reviewed, pre-Public-Booking-ON
security gate). Requirements: private access · authorized Operations roles only · temporary document reference · no public file URL ·
deletion after permit issuance · same-day lifecycle · metadata-only deletion audit · no image content in logs · no unnecessary
document duplication.
Integration point evidenced by Lane E (G4 review finding C): contract party.v1 travellers[].document_ref + redactor (temporary reference).

## Q-T7 — APPROVED, OPTION 2 (CLOSED)
A reviewed G3 freeze with the unmapped-location rows and the 30 conflicting Marsa Alam keys explicitly REQUEST_ONLY satisfies W-RUNTIME
blockers 7–8. Those routes must not become automatically bookable until their mapping and pricing are approved (separately reviewed G3 delta).

## Effect on lane texts (none sent yet)
| Lane | Text | Change |
|---|---|---|
| Lane B | §B-amend-FINAL (appendix) replaces §B-amend | temporary handling, same-day deletion, purpose limit, CRM exclusion, delay rule, new dependency name |
| Lane F | §F-restart-v2 (appendix) replaces §F-restart | freeze allowed under Q-T7 with REQUEST_ONLY rows; no auto-bookability until approved |
| Lane C / G4 | none | G4 22f4e846 holds no passport data; its "SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED" wording maps to the renamed dependency (Lane E condition 2) |

## Owner question raised
**Q-T8** — The passport number is verified for the permit, but the approved PERMIT EXPORT SHEET field list does not include it. Should the
passport number appear on the export sheet, and if so must the export sheet itself (and any Ops record holding the passport number)
follow the same post-permit same-day deletion? Recommended: yes to both — otherwise the passport number outlives the image.

---

# Appendix

## §B-amend-FINAL — Lane B
```
OWNER DIRECT — LANE B, G5 AMENDMENT (FINAL). Your docs delta 9dac58bf stays frozen as is. Make ONE successor docs commit on top of
9dac58bf (doc 16 + any conflicting line in 13 / 14 / 15) that records my final permit / passport flow. DOCS ONLY.
1. Checkpoint: OPS MANUAL SELECTION, recorded by Ops in the permit workflow. No automatic derivation, no customer selection.
   A permit-required booking stays PENDING_PERMIT until the required permit information is operationally complete. T10 unchanged.
2. Permit submission: OPS DATA → PERMIT EXPORT SHEET → Ops sends / submits to the authority. No authority API, no automated
   submission. Sheet: full name (every passenger); nationality (every passenger); hotel; room number(s); movement date; movement
   time; vehicle details; driver details; checkpoint selected by Ops. The sheet is sensitive: never in order notes, free text, logs,
   CRM records or public URLs. Passenger names come from approved booking / Ops data, not from passport images.
3. Passport images — purpose limited: used ONLY to verify (a) passenger nationality and (b) passenger passport number. No other
   extraction or use. Customers send them by WhatsApp or Email (approved inbound channels only).
4. Lifecycle: customer → WhatsApp / Email → Ops → SECURE TEMPORARY passport handling → Ops verifies nationality + passport number →
   verified information prepares the permit → once the authority issues the permit: delete the temporary passport image
   immediately, complete deletion the SAME DAY, remove company-controlled WhatsApp / Email copies where technically possible.
   No permanent passport images. Never in WordPress Media, booking notes, CRM records or logs. Do not claim deletion from customer
   devices, provider backups or systems outside our control.
5. Data minimisation: passport number and nationality are not retained beyond the operational purpose unless an independently
   verified legal requirement applies.
6. Permit delayed beyond the same day: flag for Ops review; no indefinite automatic retention; documented disposition required;
   never silently extend retention.
7. Technical dependency (replace every "DocumentVault" and "secure passport-document storage" reference):
   SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED — private access; authorized Ops roles only; temporary document reference; no public
   file URL; deletion after permit issuance; same-day lifecycle; metadata-only deletion audit; no image content in logs; no
   unnecessary duplication. Independently reviewed before Public Booking ON. Do not describe a mechanism that does not exist yet.
8. Leave as OWNER INPUT only: whether the passport number appears on the PERMIT EXPORT SHEET and how that sheet itself is deleted
   after permit issuance (pending my answer).
Remove all earlier UNKNOWN / OWNER INPUT items 1–4 of doc 16 and any 48-hour or permanent-retention wording. Freeze the successor;
`git diff --stat c9fd8930..<successor>` = docs paths only; one event; STOP. Lane E reviews c9fd8930..<successor> as one docs delta.
Doc 15 adoption signature comes AFTER that review, not before.
```

## §F-restart-v2 — Lane F (session_015Cp81Q7SECucuNV8k4C5ev)
```
OWNER DIRECT — LANE F, G3 RESTART WITH OWNER DECISIONS (v2, incl. Q-T7). Base / worktree / branch unchanged: 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9,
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
 one event "pricing-g3-owner-pack-<UTC>"; then wait for my decisions on the pack (Step 2 continues meanwhile).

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

FREEZE RULE (my Q-T7 decision): you MAY freeze G3 for Lane E once Step 2 is complete and the pack is delivered — without waiting
for my pack decisions — provided every unmapped-location row and all 30 conflicting Marsa Alam keys are listed explicitly as
REQUEST_ONLY (never dropped). Those routes must not become automatically bookable until I approve their mapping and pricing; my
pack decisions then come as a separately reviewed G3 delta. Protected set and freeze proofs as in brief v2. Any stop condition →
STOP and report.
```
