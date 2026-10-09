# UOI-1 — Universal Order Intake (docs)

Cross-cutting workstream **UOI-1** (not a roadmap phase; OD-31). Separate from P14 migration and from P14-J; progress tracked separately. REAL DATA USED: **NO**.

**Baseline: TEXT INTAKE** (owner decision on review #18, `../../DECISIONS.md`). SUPPORTED: copy/paste, direct text,
e-mail body (persistence boundary), WhatsApp body (OD-32 + persistence boundary). HOLD (`UNSUPPORTED_INPUT_TYPE`):
CSV, XLSX, file uploads, attachment content, partner-API events into intake. NOT IMPLEMENTED: scanned PDF, images.
Capability matrix: `UOI-1-ARCHITECTURE.md` §6. Status: uncommitted candidate, one fresh independent review pending.

| Document | Content |
|---|---|
| [`UOI-1-ARCHITECTURE.md`](UOI-1-ARCHITECTURE.md) | shared canonical intake boundary, reuse map, pipeline, state mapping, owner decisions |
| [`INPUT-CHANNELS.md`](INPUT-CHANNELS.md) | channels, admission, idempotency, build status |
| [`PROVIDER-RECOGNITION.md`](PROVIDER-RECOGNITION.md) | provider signals; profiles are not domain models |
| [`SERVICE-RECOGNITION.md`](SERVICE-RECOGNITION.md) | services; transfer direction only with evidence; round trips |
| [`EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) | candidate fields → approved canonical draft (DRAFT) |
| [`CONFIDENCE-AND-REVIEW.md`](CONFIDENCE-AND-REVIEW.md) | confidence model, review states, quarantine reasons, operator actions |
| [`PROVENANCE.md`](PROVENANCE.md) | audit layers, provenance, sensitive data |
| [`TENANT-ISOLATION.md`](TENANT-ISOLATION.md) | Travel Hub / Tripper share code only |
| [`PDF-INGESTION.md`](PDF-INGESTION.md) · [`BULK-INGESTION.md`](BULK-INGESTION.md) · [`EMAIL-INGESTION.md`](EMAIL-INGESTION.md) · [`WHATSAPP-INGESTION.md`](WHATSAPP-INGESTION.md) | channel specifics |
| [`OPERATOR-UX.md`](OPERATOR-UX.md) | paste screen, review panel, queues (design) |

## Test matrix (`packages/intake/test`, 621 tests in 13 files, synthetic)

Rows that name PDF, CSV / XLSX, e-mail attachments or the partner API describe what those tests asserted before the
review #18 decision; they now assert HOLD (`UNSUPPORTED_INPUT_TYPE`, nothing persisted) or were moved to equivalent
text input. Pax rows predating review #18 now assert the closed grammar (forms outside it → `pax_ambiguous`).

| Area | Covered by |
|---|---|
| Provider recognition | Intui, OnWay, B2B (name, label, approved sender, forward original sender), channel default, ambiguity, unknown |
| Service recognition | transfer, tour, hotel, package, tie → unknown; independence from provider |
| Copy/paste | all text fixtures; evidence offsets; confidence; READY_FOR_REVIEW |
| WhatsApp | Arabic + Arabic-Indic digits; tenant number only; follow-up questions (en/ar) |
| E-mail | body, forward, derived message / thread references, attachment HOLD, unapproved sender/mailbox/folder |
| PDF | HOLD (text and scanned): `UNSUPPORTED_INPUT_TYPE`, no file name kept |
| CSV / XLSX | HOLD: `UNSUPPORTED_INPUT_TYPE`, no row persisted |
| Validation | missing currency, `$` not assumed, unknown timezone, invalid pax, implausible / ambiguous dates, unknown status |
| Direction / round trip | no direction without evidence, route evidence, potential round trip (mention, mirrored items) |
| Duplicate / conflict | exact duplicate across wording, changed re-import, idempotent replay, potential duplicate by signals |
| Passport / PII | passport never stored anywhere in the item; card number → PII_POLICY_VIOLATION |
| Tenant isolation | no cross-tenant duplicate/lookup/confirm; foreign mailbox refused |
| AI port | only when enabled; fabricated value dropped; AI fields ≤ 0.7, never auto-ready |
| Operator actions | confirm guard, edit → re-validate, conflict acknowledgement, reject, save draft, feedback |
| Partner API into intake | HOLD: `UNSUPPORTED_INPUT_TYPE`; tenant mismatch still refused |
| Contract conformance | every draft (all fixtures + edge inputs) validated against the approved canonical-booking-draft JSON Schema (Ajv 2020) |
| Review fixes | MRZ/passport/card formats, conflict ack cannot bypass, intent anchoring, identity after reject/edit, free-text price, record dates, pickup vs flight time, flight keyword, forward headers, CSV row agreement, no edit after acceptance, enum edits, hotel edit propagation, AI whole-token evidence, 2+1 pax, PDF page offsets, per-tenant logs |
| Second review fixes | passport label forms (names between, lists, PP No, split numbers, cross-page), joined MRZ, operator input refused when it carries passport/card numbers, flight stop-words, intent from instructions/policy, low confidence always checked, closed items (no reject/park after acceptance, frozen snapshot), sticky conflicts, CSV fields from first stating row, repeated hotel edits, multi-date lines, unit prices, ISO currencies, bounded leg edits, forwarded-sender spoofing |
| Third review fixes | passport tables/unmarked lists/trailing letters/ID-passport fields, CVV and expiry, seat requests ≠ passengers, deposits/commissions/tips ≠ price, signals for referenced items in both arrival orders, case-insensitive references |
| Owner hard invariants + review 4 | split card numbers (bounded continuation) + CVV/expiry, flight numbers need direct evidence, ambiguous generic times assigned to neither (EN/AR), counts never a price, acknowledgeable cross-item round trips, same-person rule for duplicates, dates never redacted as passports, frozen hand-off draft |
| Review 5 | counts never complete flight codes (EN/AR, "2+1", "and", ", n", "18 45"), AMBIGUOUS_TIME resolvable by stating the time, passport after blank lines, cards split by blank line / page break / " / ", CVV/expiry wording, Arabic-Indic operator input |
| Reviews 6–9 | chained split cards (a second card starting where the first ended), bidi/format marks, unbounded whitespace gaps, punctuation separators, JSON-style card fields; card groups separated by any horizontal whitespace (tabs, runs of spaces, form feed, Unicode/zero-width spaces), any dash, comma; second card on a line; card next to a passport label; expiry/code on the line after a card; "CCV", "Sec code"; qualified CVV labels and wordings ("CVV code is:", "Security Code (CVV):", "CVV — …", "رمز التحقق …"), card followed by expiry/code/pax on the same line, digit-only split cards with blank lines, unlabelled expiry/code after a card, long non-card references kept |
| Numeric classification (owner data-integrity gate) | seeded sweeps (retired weak-hint classifier — its "0 losses" claim is withdrawn, see the status note below): phones (single, pairs, lists, Arabic, international), date ranges, service dates, IDs, e-tickets, flights, pax; confirmed cards (one, chained, split, + CVV/expiry, next to a phone / ref); AMBIGUOUS_NUMERIC_CHAIN → paste / upload / CSV not persisted (lines/rows named, no digits), e-mail / PDF attachment (and WhatsApp with configured retention) quarantined `SENSITIVE_REVIEW_REQUIRED`; bounded matching (no ReDoS) |
| Numeric-safety closure (OD-32, OD-33, supported grammar) | numbered-list / parenthesized / full-width cards, spaced CVV/CVC/CID, Amex CID; Luhn alone → ambiguous; WhatsApp external path only with configured retention; generated properties (confirmed cards never persisted, ambiguous never raw, safe phone/date/reference/flight/time/pax/vehicle/price data never lost); 20k/50k performance budget |
| Review 12 | Russian / international phone formats and labelled IDs with an MM/YY tail never confirmed as cards; cards wrapped at any split point, list markers (1) a) 1-, wide gaps, glued `+`, cards under a header never stored raw; flights never from "babies", "ADT", Russian counts; service-path performance budget (extraction label regex no longer cubic) |
| Review 13 | cards wrapped mid-group with an expiry / CVV on the last line, dot-separated card layouts (4-4-4-2, 4-4-4-4-2), a card with expiry and code never kept whatever the grouping, Russian phone lists with a "-NN-NN" tail, non-blank WhatsApp references, linear operator-input check (100 000 characters) |
| Review 14 | wrapped dotted cards no longer read as amounts (a price list only when every line is one amount), wrapped card pieces that start like a list marker (`94- …`, `11. `, `(9) `) read both ways, anchored cards continued on digit-only lines, spaced expiry after a card, printed card layouts never amounts, linear money and pax-label patterns, pax counts belong to their own label (`Infants: 1 Adults: 2`, `ADT 2 CHD 1`) |
| Review 15 | every line-leading list marker in a card window read as left out or taken in, on its own ("…111⏎1. 1111 12/27 123⏎2. Hotel", "(4) 4348-⏎26) 6783- 343⏎8- 5253- 318"), pax counts read left to right in both notations on one line ("2 adults 1 child, Infants: 1", "ADT-2 CHD-1", "2 ADT 1 CHD 1 INF"), linear anchor check, card windows bounded to four lines while they are built |
| Review 16 / fail-closed model (FC-1 … FC-10) | `review16.test.ts`: count word after a card (B1), wrapped card tail (B2), wrapped card with other data on its last line (B3) — seeded generators asserting no card digits stored in full or in part for those forms (reviews #17 and #18 found other forms — measurements: NOT YET MEASURED, `PROVENANCE.md` §Measured); legitimate numbered dates / phones next to a card kept or explicitly withheld, never altered (B4); marker-dense 100 000-character input under the 1.5 s gate (B5). `pax-fc7.test.ts`: mixed label notations read deterministically or not at all, `pax_ambiguous` routed to operator correction (B6) |
| Review 17 (owner decision: bounded fix) | `review17.test.ts`: a card span sharing a line with a separately withheld chain is withheld whole (B1 repros, seeded generators, e-mail / WhatsApp stored items); IBAN policy (a valid IBAN holding a 13–19-digit Luhn run is withheld whole, never partly); IBAN-dense 100 000-character input under 1.5 s on sanitize / paste / edit / reject (B5); pax totals only through the FC-7 parser — ranges, decimals, capacity, per-group wording give `pax_ambiguous` (B6); mixed-separator dates and glued phone tails never CONFIRMED as a card (B4 residue). 22 of its first 30 tests fail on the review #17 code |
| Review 18 (owner decision: Text Intake baseline) | `text-baseline.test.ts`: capability matrix (text ingested; CSV / XLSX / PDF / attachment / partner event HOLD, nothing persisted, no file names); metadata adversarial (card-shaped WhatsApp ids / chat reference, e-mail Message-ID / thread / sender → not persisted, field named; forwarded original sender and non-ISO times not kept; digit-free derived references); final guard finds a card-shaped value in any field by path, typed fields exempt only while they match their contract; closed pax grammar (owner's must-not-extract list); exact card span with every neighbouring line kept, whole line withheld when the card cannot be separated, an unlabelled number after a bare card never consumed as a code, multi-line ambiguous chains withheld per line; visa and IBAN-composite policy; guard coverage proven by evidence offsets and stored lines, linear at 100 000 characters |
| Anti-fabrication | provider UNKNOWN + TRANSFER, B2B_PARTNER_UNKNOWN + TOUR, empty input yields no facts |

**Status of the numeric rows (owner decision 2026-10-03, after review #16 BLOCK):** the rows "Numeric
classification", "Numeric-safety closure" and "Review 12"–"Review 15" test the retired weak-hint card classifier.
Review #16 contradicted their claims (card digits kept next to count words and in wrapped forms, numbered dates /
phones after a card destroyed, > 1.5 s on marker-dense 100 000-character input, mixed pax notations mis-assigned).
They are replaced by the fail-closed model (`DECISIONS.md` "Fail-closed card detection", `PROVENANCE.md` §Numeric
chains). The review repros from reviews #7–#16 are kept as regressions and now assert the fail-closed contract (a card
is redacted or the input routed — never kept raw or in part; legitimate data kept or explicitly withheld — never
silently altered); their earlier "classified SAFE / kept" expectations for card candidates are retired.

## Synthetic fixtures (23 kinds; the PDF / CSV / XLSX fixtures now exercise HOLD only)

Intui arrival · Intui departure · Intui round trip · OnWay arrival · OnWay departure · generic B2B · WhatsApp ·
e-mail body · e-mail + PDF · text PDF · scanned PDF (generated) · XLSX (rows via reader port) · CSV · unknown
provider · tour · hotel · package · ambiguous · duplicate · changed re-import · missing currency · unknown timezone
· passport-containing. Files: `packages/intake/test/fixtures/` (layouts invented; not partner formats).
