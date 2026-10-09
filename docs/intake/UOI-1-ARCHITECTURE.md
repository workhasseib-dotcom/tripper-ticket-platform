# UOI-1 — Universal Order Intake & AI Recognition (architecture)

Workstream ID: **UOI-1** — a cross-cutting workstream, **not** a roadmap phase (OD-31: roadmap phase numbers are
immutable; phase P15 remains "Full customer portal + tenant onboarding"). Product build lands in P3 (non-AI intake)
and P7 (AI). Status: **architecture + synthetic proof** (owner, 2026-10-02). Not part of P14 migration completion;
tracked separately from P14-J. Travel Hub is Tenant Zero; P0 (Travel Hub Transfer go-live) keeps priority over
everything here. REAL CUSTOMER DATA USED: **NO**.

**Current baseline: TEXT INTAKE** (owner decision on review #18, `DECISIONS.md`): copy/paste, direct text, e-mail body
and WhatsApp body only; CSV, XLSX, PDF / file uploads, e-mail attachments and partner-API events into intake are
**HOLD** (§6). The diagram below is the target architecture, not the supported scope.

## 1. One canonical intake boundary

```
 paste · WhatsApp · e-mail (body / forward / attachment) · PDF (text / scan) · image · XLSX · CSV · manual
                                     │
 partner API ── P14-J gateway ── ConnectorEvent ──┐   (deterministic mapping, never AI)
                                     ▼            ▼
 CANONICAL INTAKE → VALIDATION → DUPLICATE/CONFLICT → REVIEW POLICY → CANONICAL BOOKING DRAFT → DOMAIN
     (IntakeItem envelope)  (deterministic)  (identity + signals)   (23 §10)   (approved v1 draft schema)  (Booking Core,
                                                                                                         after confirmation)
```

There are **no provider- or channel-specific domain models** (no `intui_booking`, no `whatsapp_booking`).
Recognition profiles help extraction only (`PROVIDER-RECOGNITION.md`).

## 2. Reuse — nothing duplicated

| Concern | Single implementation | Used by |
|---|---|---|
| Intake item, lifecycle, proposal | approved `IntakeItem` / `IntakeProposal` (`../23-STATE-MACHINES.md` §10, `contracts/schemas/integration-comm-ai.v1.yaml`) | UOI-1 envelope (`packages/intake/src/types.ts`) |
| Canonical booking draft | approved `contracts/adapters/canonical-booking-draft.schema.json` | UOI-1 output (schema-checked in tests), adapters, Partner API |
| Money text parsing, local time of an instant | `@travel-os/domain-kernel` `parseMoneyText`, `localPartsAt`, `toInstant` (moved there in this change — pure primitives only; domain-kernel imports no workspace package — enforced by `scripts/check-deps.mjs` (every import form, self-tested by `scripts/check-deps.test.mjs`, both in `verify.sh`) and a lint guard for static imports) | migration-kit, connectors, intake |
| Duplicate / round-trip signals | `@travel-os/migration-kit` `compareSignals` (extracted in this change) | migration import, intake |
| Partner connectivity, tenancy of connections, credentials, idempotency of events | `@travel-os/connectors` (P14-J) | intake converges `ConnectorEvent`s |
| Source registry | migration inventory (`../migration/inventory/sources.v1.yaml`) for systems; intake `source_id` = the provider that issued the booking id | identity |
| Quarantine, provenance, tenant isolation, connector security | same principles and vocabularies as P14/P14-J; UOI-1 reasons listed in `CONFIDENCE-AND-REVIEW.md` | — |

## 3. Pipeline (deterministic first, AI only where it adds value)

1. **Admission** — tenant from the session; channel source approved (mailbox/folder/sender, the tenant's WhatsApp
   number); otherwise `REJECTED` with metadata only (`SOURCE_NOT_APPROVED`, `EMPTY_INPUT`, `TENANT_MISMATCH`; a held
   channel: `UNSUPPORTED_INPUT_TYPE`). Metadata crosses the persistence boundary (`PROVENANCE.md`).
2. **Raw** — text normalized (CRLF, Arabic-Indic digits), sensitive values redacted **before storage**
   (`PROVENANCE.md`); raw hash for idempotency; replay of the same message/file/event returns the same item.
3. **Classification of the source shape** — text, text PDF, scan, spreadsheet, structured event.
4. **Extraction** — labelled fields → keyword-anchored patterns → (optional, approved) AI for still-missing fields
   with evidence spans (`EXTRACTION-CONTRACT.md`).
5. **Provider recognition** and **service recognition** — independent (`PROVIDER-RECOGNITION.md`,
   `SERVICE-RECOGNITION.md`).
6. **Normalization + deterministic validation** — money, dates, times, zones, pax, required fields per service.
7. **Field and document confidence** (`CONFIDENCE-AND-REVIEW.md`).
8. **Duplicate / conflict** — identity `(tenant, source, external_booking_id)`; otherwise signals only.
9. **Review policy** — `READY_FOR_REVIEW` · `AUTO_READY` (strict) · `QUARANTINED` · `REJECTED` · `CONFLICT`.
10. **Canonical draft** → **human confirmation** (CONFIRM / EDIT / REJECT / SAVE DRAFT) → hand-off
    `intake.item.accepted` → Booking Core creates/changes the booking → `COMMITTED`.

AI never bypasses step 6. Structured partner data never goes through AI.

## 4. Mapping to the approved state machine

| UOI-1 review state | IntakeItem status | Meaning |
|---|---|---|
| READY_FOR_REVIEW | NEEDS_REVIEW | complete and valid; a person confirms (Travel Hub default) |
| AUTO_READY | PROPOSED | all `23` §10 auto-commit conditions hold (authenticated structured source, intent NEW, no duplicate, tenant enabled) |
| QUARANTINED | NEEDS_REVIEW | blocking reasons; confirm is refused until edits clear them |
| CONFLICT | NEEDS_REVIEW | identity conflict / changed re-import / potential duplicate; confirm needs an explicit acknowledgement |
| REJECTED | REJECTED | not ingestible, or rejected by the operator |
| — (null) | DUPLICATE | same identity and same content as an existing item (linked) |

`QUARANTINED` and `CONFLICT` are a classification on `NEEDS_REVIEW`, not new lifecycle states — the approved
contract is unchanged. Adding them as statuses would be a contract change (owner decision, OD-26 below).

## 5. Deterministic first, AI only when needed (confirmed in code)

| Input | Path | AI |
|---|---|---|
| Structured partner API payload | **HOLD** in the Text Intake baseline (`fromConnectorEvent` → `UNSUPPORTED_INPUT_TYPE`) | **never** |
| CSV / XLSX | **HOLD** (`UNSUPPORTED_INPUT_TYPE`) — requires a safe structured import | never |
| Known provider confirmation (paste, e-mail body) | provider recognition + deterministic labelled/pattern extraction; provider layouts only once documented | only for fields still missing, if enabled |
| Free-form WhatsApp / e-mail | deterministic labels and keyword-anchored patterns first | optional `AiExtractor` port for still-missing fields only: off by default (OD-28), evidence-checked as whole tokens, ≤ 0.7, never AUTO_READY, always through the same validation |

There is **no universal LLM parser**. No AI processor is configured; no AI call exists in this change.

## 6. Capability matrix — Text Intake baseline (owner decision on review #18; no aggregate PASS)

| Path | Status |
|---|---|
| Copy / paste | **SUPPORTED** |
| Direct text (manual entry) | **SUPPORTED** |
| E-mail body (and forward) | **SUPPORTED** where the persistence boundary passes (`PROVENANCE.md` §Persistence boundary) — on parsed message objects; no mailbox connector / MIME parsing yet (OD-30) |
| WhatsApp body | **SUPPORTED** only under OD-32 and the persistence boundary — on single message objects; no WhatsApp provider integration (OD-09/OD-30) |
| CSV | **HOLD** (`UNSUPPORTED_INPUT_TYPE`) |
| XLSX | **HOLD** (`UNSUPPORTED_INPUT_TYPE`) |
| File uploads (PDF) | **HOLD** (`UNSUPPORTED_INPUT_TYPE`) |
| Attachment content | **HOLD** unless separately converted into the supported text pipeline (its own decision) |
| Partner-API events into intake | **HOLD** (`UNSUPPORTED_INPUT_TYPE`; agent reading of "text only" — the P14-J connector package itself is unchanged) |
| Scanned PDF | **NOT IMPLEMENTED** |
| Image / screenshot | **NOT IMPLEMENTED** (design only) |

Supported paths are TESTED_SYNTHETIC + DOCUMENTED; none is REAL_REDACTED_VALIDATED or PRODUCTION_READY. Held formats
are not supported and must not be documented or marketed as supported.

## 7. Package

`packages/intake` (`@travel-os/intake`): `types.ts` (envelope) · `config.ts` (tenant config, recognition profiles,
place catalogue) · `text.ts`/`sensitive.ts` · `values.ts` (date/time/flight/money/place parsers) · `extract.ts` ·
`recognize.ts` · `validate.ts` · `draft.ts` · `service.ts` (IntakeService: channels, dedup, review, operator
actions; held channels return `UNSUPPORTED_INPUT_TYPE`; persistence boundary and final guard) · `pax.ts` (closed
pax grammar) · `followup.ts` · `ports.ts` (AI port; OCR and XLSX port types kept for the held channels, unused).
Tests: `test/channels.test.ts`, `test/rules.test.ts`, `test/review-fixes.test.ts`, `test/second-review.test.ts`, `test/third-review.test.ts`, `test/owner-invariants.test.ts`, `test/review5.test.ts`, `test/numeric-classification.test.ts`, `test/numeric-properties.test.ts`, `test/review16.test.ts`, `test/review17.test.ts`, `test/pax-fc7.test.ts`, `test/text-baseline.test.ts` (621 tests) on synthetic fixtures.

## 8. Owner decisions

| ID | Decision |
|---|---|
| OD-26 | Contract: keep QUARANTINED/CONFLICT as review classification on NEEDS_REVIEW (recommended) or add statuses |
| OD-27 | Travel Hub numeric date order (DD/MM is common practice in Egypt — used in the synthetic test config only; must be confirmed), WhatsApp channel default provider (`TRAVEL_HUB_DIRECT`), status words, currency words/symbols (e.g. "جنيه", "€") |
| OD-28 | AI extraction processor and OCR/vision processor (processor register, OD-24); until approved, AI/OCR stay off |
| OD-29 | XLSX reader library |
| OD-30 | Approved Travel Hub mailboxes/folders/senders and WhatsApp numbers for intake (no uncontrolled mailbox or WhatsApp history ingestion) |
| OD-31 | **DECIDED 2026-10-02:** cross-cutting workstream ID UOI-1; roadmap phase numbers immutable |
| OD-32 | **DECIDED 2026-10-03:** WhatsApp uses the external-source path (withheld + quarantined) only with a stable message reference and configured retention; otherwise the copy/paste rule |
| OD-33 | **DECIDED 2026-10-03:** Luhn alone never confirms a card; unlabelled 13–19-digit values are AMBIGUOUS unless corroborated; never persisted raw |
