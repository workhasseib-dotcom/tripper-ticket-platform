# OWNER DECISIONS — PI-INTERIM-OPS + DUX CONDITIONAL APPROVAL + POST-74 RESIDUAL

Received 2026-10-07 ~18:02Z (UTC). Recorded by Travel OS (controller). Owner text, layout only.

## 1. PI-INTERIM-OPS — CLOSED

Q1 — Who confirms no passport data is required: an authorized Operations / Reservations ROLE (never a named individual). The
confirmation is based on the applicable authority / permit requirement for that case. Record only: confirmation result;
source / reference; date/time; approving operational role. Do not copy sensitive authority correspondence into the inquiry. Do not
store passport data.

Q2 — Where interim passport-free data lives: until Secure Permit Export is independently reviewed and accepted, DO NOT create a new
standalone spreadsheet, local export file, cloud sheet or temporary permit file. Use only the already-controlled non-sensitive data in
the inquiry / Ops record. If the authority requires a separate export / file that the current secure capability cannot provide, the
request remains REQUEST_ONLY / PENDING. No unreviewed workaround.

Q3 — Checkpoint / submission / issue recording: only in structured inquiry / Ops permit metadata. Required semantics: permit required;
checkpoint selected manually; submission state; submitted_at; issue state; issued_at; non-sensitive authority reference if applicable.
Never: CRM free text, general booking notes, WordPress Media, public URLs, application logs. If the current system lacks the
structured fields: record that as a technical dependency; do NOT substitute free text.

Q4 — Request → real booking: do NOT convert the REQUEST_ONLY inquiry into a booking in place (the interim path has no booking / order
/ snapshot). After the permit is issued, an authorized operator creates a NEW booking through the normal reviewed booking-intake flow;
the original inquiry remains the source / evidence record. Use a reviewed structured source_inquiry_id (or equivalent) if it exists;
otherwise do not invent a free-text reference — record the linkage capability as a reviewed follow-up requirement.

## 2. G5

These four decisions complete the owner input for the PI non-sensitive procedure. Lane E / Travel OS verify that the PI-NSP
documentation reflects them. Once that reference is complete and independently reviewed, G5 may proceed to owner adoption before
W-RUNTIME.

## 3. DUX-PREVIEW — CONDITIONALLY APPROVED

Visual architecture approved; no further full owner visual-review cycle. Close as APPROVED only if: independent delta review PASS /
REVIEW_GO; zero blocking findings; current-data smoke test passes; current owner decisions reconciled; rollback reference to the
existing live page recorded. Then: publish the reviewed Phase 2 page → verify the live data contract → post-publish independent smoke
check. If the delta reviewer raises a blocker or materially changes layout / semantics: do NOT publish; return the issue.

## 4. Post-74 residual

Do not reopen G3 S3. Manual Rate Manager creation of a post-74 rate = low operational / admin-control risk. Add a W-RATES
preflight / postflight check confirming no active automatic-pricing rows exist for legacy post 74; if any are found unexpectedly:
STOP the window and report — never silently delete or alter. The G4 successor must still move its Marsa North / South id mapping
away from post 74.

## 5. Continue

REGION-S1 → A2 → A3 → typed seats → reconciliation / final re-pin → W-RUNTIME → W-RATES. SEC-1 continues independently under its
canonical read-only order. No Production authorization is implied.

## Controller application

- PI-NSP reference update → Lane B as G5 docs successor S4 (doc 16 §0 pt 5 + the four decisions as the operative interim procedure,
  citing PI-NSP 0312f455 and this record; the frozen PI-NSP NSP-7 "OWNER INPUT REQUIRED" lines are superseded by this record, not
  edited, because PI is frozen and reviewed). Technical dependencies to be listed, not worked around: structured Inquiry permit
  metadata fields (Q3) and structured source_inquiry_id linkage (Q4) — existence to be verified read-only; Secure Permit Export (Q2).
  Then Lane E reviews S4. Then G5 owner adoption request.
- W-RATES post-74 preflight / postflight check → Lane F as G3 successor S4 (runbook + read-only check tooling only; folds S3-L1 runbook
  note and S3-L3 evidence relabel); then Lane E review. G3 S3 stays closed.
- G4 successor dependency (id-map away from post 74) unchanged.
