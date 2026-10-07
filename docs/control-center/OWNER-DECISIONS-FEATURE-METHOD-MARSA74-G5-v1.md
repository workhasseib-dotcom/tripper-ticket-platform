# Owner decisions — OD-FEATURE-PCT-METHOD, OD-MARSA-74, G5 adoption boundary (v1)

Recorded: 2026-10-07T16:23:00Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER DECISIONS — OD-FEATURE-PCT-METHOD + OD-MARSA-74 PLUS G5
ADOPTION BOUNDARY" (chat, 2026-10-07). Production: NO (no deployment authorization implied).

## 1. OD-FEATURE-PCT-METHOD — CLOSED: evidence-based feature completion model
- Every module keeps BOTH the OWNER BASELINE % (never overwritten or deleted) and the CURRENT EVIDENCE-SUPPORTED %.
- Record fields: feature_id, feature_name, group, baseline_pct, current_pct, state, status_summary, critical_path, updated_at, reason,
  source_refs, evidence_state. Registry mapping: current_pct is stored as **progress_pct** (existing field, used by DUX) and mirrored as
  current_pct; history entries record previous %, new %, delta, reason, source / event, timestamp.
- % changes only on objective evidence: approved architecture / owner scope closure · implementation completed · candidate frozen ·
  independent review passed · required corrective findings closed · gate accepted · deployment completed · Production verification ·
  operational acceptance. Never from subjective impressions. Increase or decrease. Whole percentages; evidence-supported judgment; no false
  precision.
- STATE is separate from % (what is happening now): PLANNED · BUILDING · FROZEN · REVIEW · READY · BLOCKED · DEPLOYED · ACCEPTED. Never
  inferred from %. Modules without current Travel OS evidence carry state = null (shown NOT RECORDED), not a guess.
- Completely separate from ROADMAP COMPLETION ESTIMATE; never derived from P0–P15 weighted weeks.

## 2. OD-MARSA-74 — CLOSED
- Canonical model: two distinct locations — **Marsa Alam North** (slug marsa-alam-north) and **Marsa Alam South** (slug marsa-alam-south)
  — created / used via the reviewed stable G3 location-code architecture (_travelhub_r3_location_code Z-MARSA-ALAM-NORTH / -SOUTH); domain
  meaning never depends on numeric post ids. (Closes the pending W-RATES input "per side create title + slug or tag an owner-named id":
  CREATE both, titles / slugs as above; post 74 is never tagged as a side.)
- **Post 74 = LEGACY / AMBIGUOUS.** Never silently resolved to North or South for NEW automatic bookings → fail closed / REQUEST_ONLY unless
  the booking has a reviewed explicit North / South mapping. Historical bookings / references preserved, not rewritten. No silent deletion,
  no silent reassignment. After the N/S migration is verified, Travel OS may prepare a separate reviewed deprecation / retirement step.

### 2.1 Controller consequences (no new rule)
- **Conflict found:** G3 S2 d5929855 keeps the 4 legacy rate rows RMF Airport (63) → post 74 × vehicles 79–82 ACTIVE at EUR 24 / 31 / 55 /
  101 — under W-RATES those trips would still be AUTO-priced, contradicting "post 74 → fail closed for new automatic bookings".
- Mechanism (inside the existing architecture): in a reviewed G3 successor S3, every active rate row touching post 74 (any direction,
  any vehicle) leaves the auto-priced set through an explicit list backed by OD-MARSA-74 → no price → REQUEST_ONLY (existing missing-price
  rule). Rate rows are not historical references; bookings / orders / post 74 itself are untouched; reversible via the reviewed restore;
  reported explicitly (not silent). Lane F prepares S3 after Lane E's S2 verdict (findings folded together).
- REGION-S1 unaffected (post 74 keeps its evidenced RED_SEA id entry; it is pricing, not region, that fails closed). Lane C test case R10
  ("74 tagged as one side") becomes obsolete — post 74 is never tagged.
- G4 dependency: the public id-map maps RS-MARSA-N / RS-MARSA-S → 74; the G4 successor must point them to the canonical N / S posts (by
  stable code), never 74.
- Retirement of post 74: later separate reviewed step after migration verification.

## 3. G5 owner adoption boundary
G5 S3 ac35a25c is REVIEW_GO, but owner adoption is NOT requested yet. Sequence: PI procedure definition ("approved non-sensitive
procedure", Lane C, PI pack doc) → independent review → confirm G5 point 5 has an authoritative operational reference → then request owner
adoption of G5 before W-RUNTIME. Completeness requirement, not a rejection.

## 4. Continue
Shared-runtime order unchanged: A1 → PI → REGION-S1 → A2 → A3 → typed seat add-ons. G3 / G5 / DUX continue in parallel where file
ownership is separate. No Production deployment authorization implied.

## 5. Feature completion — first evidence-based reconciliation (16:23Z)

| Module | Baseline | Previous | New | Δ | Evidence (source) | State |
|---|---:|---:|---:|---:|---|---|
| Vehicle Category Architecture | 60 | 60 | **75** | +15 | A1 frozen 71a0d414 AND independent review passed (vehicle-e-review-a1-20261007T154112Z, REVIEW_GO 0/0/4) — implementation + review complete for the approved Option C scope; remaining: Comfort vehicle mapping (B2), G4 consumption, Phase D re-pin, deployment, Production verification | READY |
| Passenger Capacity Model | 45 | 45 | **50** | +5 | owner scope closure: weighted model + physical-position guard + lap infants all categories + seat limits evidence (OWNER-CORRECTION-SEDAN-SEATING-DASHBOARD-v1, OWNER-DECISIONS-DUX-V2-FEATURES-v1 §2, vehicle-a2-seat-evidence-20261007T154400Z); A2 implementation not started | PLANNED |
| Permit / Security logic | 68 | 68 | **70** | +2 | G5 docs S3 independent review passed over the complete range (booking-e-review-g5-s3-20261007T161419Z, REVIEW_GO 0/0/1); PI gate building; secure capabilities not built | BUILDING |

No change (evidence not yet sufficient): T1 / booking-status 80 (A1 accepted, PI building — change at PI review) · R3 Rates 85 (S2 in review;
S3 needed for OD-MARSA-74) · Marsa pricing 90 (prices verified exact; canonical N/S creation and post-74 fail-closed pending) · Location
mapping 68 (REGION-S1 queued) · Luggage 35 (owner rule OD-LUGGAGE-ABSENT recorded; enforcement not started) · Public Booking readiness 61
(new gate item COMPLIANCE-INFANT-RESTRAINT and new G4 dependencies are scope additions; no numeric change without a measured basis) · all
other modules (no Travel OS evidence since the baseline).

States recorded only where evidence exists: Vehicle Category READY · T1 / booking-status BUILDING (PI) · Passenger Capacity PLANNED · Luggage
PLANNED · R3 Rates REVIEW (S2) · Marsa pricing REVIEW · Location mapping PLANNED (REGION-S1) · Permit / Security BUILDING (PI) · G4 PLANNED
(successor not started) · W-RUNTIME readiness BLOCKED (PI, Phase D, G5 adoption, M2 tooling) · W-RATES readiness BLOCKED (W-RUNTIME first) ·
Public Booking readiness BLOCKED (runtime, rates, G4, seats, passport / permit capabilities, SEC-1, compliance, owner GO) · Frontend
architecture BUILDING (DUX) · Three.js PLANNED (deferred) · all others null (NOT RECORDED).
