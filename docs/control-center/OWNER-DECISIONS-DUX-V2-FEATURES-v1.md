# Owner decisions — OD-DUX-SHADCN, OD-LARGE-VEHICLE-INFANTS · DUX v2 requirement: SYSTEM FEATURE COMPLETION (v1)

Recorded: 2026-10-07T16:00Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER DECISIONS + DUX V2 REQUIREMENT" (chat,
2026-10-07). Production: NO.

## 1. OD-DUX-SHADCN = A — CLOSED
No React + Tailwind introduced to ship real shadcn components for the Travel OS dashboard; keep the current lightweight HTML / CSS / JS
architecture. shadcn/ui = component-structure, accessibility, state / interaction and spacing / hierarchy reference, implemented in the
existing architecture. No framework migration for this read-only dashboard. Real shadcn components remain appropriate later for richer
React application surfaces (e.g. Ops / CRM).

## 2. OD-LARGE-VEHICLE-INFANTS = A — CLOSED
One physical occupancy model across all categories: adult 1 seat; child 1 seat; lap infant 0; infant with a dedicated Infant Seat 1.
Lap infants do not consume a passenger position on Minivan / Minibus / Coach either. A2 guards: (A) weighted capacity (thresholds Sedan
2.50, Comfort outside 2.50 / inside 3.50); (B) positions ≤ vehicle passenger positions (Sedan 3, Minivan 8, Minibus 16, Coach min(40, live) —
35 until G-CFG-2 applied and re-verified; Comfort from the verified B2 vehicle, REQUEST_ONLY until then). The 15:51Z controller interim
("persons ≤ total") is withdrawn. Owner-approved OPERATIONAL model — not a legal / regulatory verification claim; COMPLIANCE-INFANT-RESTRAINT
stays mandatory before PUBLIC BOOKING ON; conflicting compliance evidence returns through the reviewed change process, never silently
overridden.

## 3. DUX Phase 1 v2 — SYSTEM FEATURE COMPLETION section (required to PASS)
Separate from the P0–P15 ROADMAP COMPLETION ESTIMATE. Model: Feature / Module · current % · status. Desktop: clean table. Mobile: compact
expandable rows / cards (e.g. "Vehicle Category Architecture — [bar] 75% — A1 frozen · independent review running").
Groups / filters: ALL · TRANSFER · OPERATIONS · COMMERCIAL · CRM · AI · INTEGRATIONS · SECURITY · FRONTEND · RELEASE / PRODUCTION; critical /
current modules first; full matrix behind "Show all features".
Authoritative data, never hard-coded in the UI: Travel OS / Control Center owns the records — feature_id, feature_name, group, progress_pct,
state, status_summary, critical_path, order, updated_at, source_refs / evidence. A percentage changes only on evidence (implementation
freeze, independent review, gate acceptance, verified Production evidence, owner-approved completion, authoritative Control Center
records); every change traceable; decreases allowed when evidence invalidates an assumption.
Controller placement: source of truth = Control Center file FEATURE-REGISTRY (repo, reviewed history); dashboard mirror = database
collection written only by Travel OS, each change with its evidence reference and previous value (history trail).

## 4. Initial owner baseline — NOT FOUND (owner input needed)
The owner refers to a previously supplied Feature / Module table with percentages as the initial baseline. It is not present in this
Travel OS session transcript or in any Control Center record (search 16:00Z). Module list as given today (scope preserved, no number
invented): Travel OS / Control Center · Release governance · Core contracts · Transfer Engine · T1 / booking-status · Vehicle Category ·
Passenger Capacity · Luggage · R3 Rates · Marsa pricing · Location mapping · W-RUNTIME · W-RATES · G4 · WooCommerce integration · Ops
workflow · Permit / Security · Secure Passport · Secure Permit Export · Typed child seats · Drivers · Operations · WhatsApp · Email · CRM ·
Upselling · Tours / Activities · Hotels / Packages · B2B · Suppliers · Payments · Revenue · KPIs · AI parser · AI Ops · AI CRM · Multi-channel
ingestion · Frontend architecture · Premium UI · Three.js · SEC-1 · PII / privacy · Monitoring / evidence · Public Booking readiness.
Until the baseline table is supplied, every module's progress_pct = null, shown as "NOT BASELINED" (never 0 %, never estimated by the
controller). Reconciliation against current evidence happens when the table arrives.

## 5. DUX v2 must close the review blockers
No duplicate truth sources · NO OWNER ACTION REQUIRED only when the applicable list is empty AND fresh AND reconciled with the open-question
register · fail-safe Production status · P0–P15 labelled ROADMAP COMPLETION ESTIMATE · future / skewed events never the authoritative latest
state · T2 ON alone is not an unexpected Production mutation.

## 6. Phase 2 gate (sequence)
DUX Phase 1 v2 → independent review → all blocking findings closed → PHASE 1 PASS → Phase 2 implementation → independent implementation
review → owner visual preview → dashboard replacement. Claude Code = approved Lane U builder; the writer never self-approves; isolated from
the Transfer critical path. (Hotfix H1 for the live false alarm: published only after its own independent review.)

### OWNER INPUT REQUIRED — FEATURE-BASELINE
- Context: the Feature / Module baseline table with percentages you refer to is not in any Travel OS record.
- Request: paste it here (or name the session / document holding it).
- Impact if deferred: the Feature Completion section ships with the module list and "NOT BASELINED" values; no percentages invented.

OPEN OWNER QUESTIONS: FEATURE-BASELINE (input).
