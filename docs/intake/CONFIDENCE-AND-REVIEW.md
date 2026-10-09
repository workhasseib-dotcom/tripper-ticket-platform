# Confidence and review policy

## Confidence (UNCALIBRATED — `calibrated: false` on every item)

Field confidence by method: STRUCTURED 1.0 · OPERATOR 1.0 · LABELLED 0.95 · ROUTE 0.85 · PATTERN 0.8 · AI ≤ 0.7 ·
TENANT_RULE 0.6; a field with a parsing warning ≤ 0.5. Document confidence = lowest of provider confidence,
service confidence and the confidences of the fields used. Numbers are a starting point; calibration needs an
approved labelled sample (OQ-AI-2). Below the tenant's minimum document confidence → `EXTRACTION_LOW_CONFIDENCE`.

## Review states

| State | When |
|---|---|
| `READY_FOR_REVIEW` | valid and complete; a person confirms. **Travel Hub default** (prefers human confirmation) |
| `AUTO_READY` | ALL hold (`../23-STATE-MACHINES.md` §10 single definition): intent NEW · authenticated structured source (signed partner API) · tenant enabled auto-commit · no AI field · no warning · no duplicate signal · every field ≥ tenant minimum. Paste, WhatsApp, e-mail, PDF and spreadsheets are **never** AUTO_READY |
| `QUARANTINED` | any reason below except the conflict reasons |
| `CONFLICT` | **only** cross-item `CHANGED_REIMPORT`, `POTENTIAL_DUPLICATE` and/or `POTENTIAL_ROUND_TRIP` (another item/booking is involved); with any other reason as well — including low confidence, which is always checked — the item is `QUARANTINED`, so acknowledging a conflict can never bypass another blocker. `IDENTITY_CONFLICT` (rows of one file disagree) is a data conflict → `QUARANTINED`, never acknowledgeable |
| `REJECTED` | not ingestible (`SOURCE_NOT_APPROVED`, `EMPTY_INPUT`, `TENANT_MISMATCH`) or rejected by an operator |

Uncertain AI extractions are never saved automatically.

## Quarantine reasons

`UNKNOWN_PROVIDER` · `UNKNOWN_SERVICE` · `UNKNOWN_TIMEZONE` (place not in the tenant catalogue) ·
`MISSING_CURRENCY` (also an ambiguous symbol such as `$`) · `UNKNOWN_STATUS` · `MISSING_REQUIRED_FIELD` ·
`IDENTITY_CONFLICT` (same reference + direction, different content in one file) · `CHANGED_REIMPORT` (same identity,
different content, intent NEW) · `POTENTIAL_DUPLICATE` (≥ 2 signals **including the same person** — name, phone or
e-mail; same date + route + amount alone is an ordinary busy day) · `POTENTIAL_ROUND_TRIP` (cross-item: mirrored
route + same person; in-item: "round trip" without both legs, or two legs with the same direction) ·
`INVALID_PASSENGER_COUNT` · `INVALID_DATE` (invalid, ambiguous day/month, year not written, outside −1/+2 years) ·
`UNSUPPORTED_SOURCE_SHAPE` (scan without OCR, XLSX without reader, other attachment types) ·
`PII_POLICY_VIOLATION` (payment card number) · `SENSITIVE_REVIEW_REQUIRED` (a possible card number was withheld from an e-mail source, or a WhatsApp message whose retention the tenant configured (OD-32); checked against the original — `PROVENANCE.md` §Numeric chains) · `EXTRACTION_LOW_CONFIDENCE` (low document confidence, or the source states two different values for one fact — never resolved by picking one).

## Operator actions

CONFIRM (refused for QUARANTINED; CONFLICT needs an explicit acknowledgement) · EDIT (re-validates, re-checks
duplicates, re-classifies; enum values validated; leg index bounded; refused once the item is closed) · REJECT and
SAVE DRAFT (refused once the item is closed).

**Duplicate checks:** identity `(tenant, source, external booking id)` with references compared case- and
space-insensitively; duplicate/round-trip **signals run for every item**, with or without a reference, so detection
never depends on arrival order (only the pair already decided by identity is skipped).

**Sticky reasons:** every **cross-item** reason (`CHANGED_REIMPORT`, `POTENTIAL_DUPLICATE`, cross-item
`POTENTIAL_ROUND_TRIP`) and the source defects `IDENTITY_CONFLICT`, `UNSUPPORTED_SOURCE_SHAPE`,
`PII_POLICY_VIOLATION`, `SENSITIVE_REVIEW_REQUIRED` stay once raised: an unrelated edit can never turn them into a normal booking; only an
acknowledged confirmation (cross-item conflicts) or a rejection resolves the item. Reasons about the item's own
content (missing fields, in-item round-trip ambiguity, ambiguous time …) are re-derived on every evaluation, so an
edit that supplies the fact clears them.

**Closed items:** after CONFIRM (ACCEPTED / EDITED_AND_ACCEPTED), COMMITTED, REJECTED or DUPLICATE an item is
closed; the accepted snapshot is frozen; the identity keeps catching re-imports. A later change to the booking is a
new intake item with intent AMEND/CANCEL against it (`../23-STATE-MACHINES.md` §10.1) with its own audit history —
never an in-place edit. · REJECT (final) · SAVE DRAFT (parks the item). Confirmation hands the accepted draft to
Booking Core (`intake.item.accepted`); Booking Core marks the item COMMITTED.

**Not persisted (INTAKE_NOT_PERSISTED):** input that cannot be ingested keeps only metadata and never enters the work
queue — `SOURCE_NOT_APPROVED`, `EMPTY_INPUT`, `TENANT_MISMATCH`, and `SENSITIVE_NUMERIC_AMBIGUITY` (a possible card
number in pasted / uploaded input whose original exists nowhere else; `sensitiveReview` lists the lines/rows to
correct without the digits).
