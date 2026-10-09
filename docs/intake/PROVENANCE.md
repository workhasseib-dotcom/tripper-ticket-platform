# Provenance, sanitized source and audit

## Source model (owner, 2026-10-02)

| Term | Meaning in UOI-1 | Field |
|---|---|---|
| RAW_SOURCE_REFERENCE | where the original lives **outside** Travel OS, if anywhere: `mail:<mailbox>/<folder>/<Message-ID>` (+ `#attachment=<file>`), `whatsapp:<number>/<message ids>`, `partner:<partner>/<connection>/<event>`; pasted text and uploads have none (`upload:<file> (original not retained)`) | `provenance.rawSourceReference` |
| RAW_SOURCE_HASH | SHA-256 of the input exactly as received; idempotency only | `provenance.rawHash` |
| SANITIZED_SOURCE | the normalized text with sensitive values replaced by markers (`[PASSPORT REDACTED]`, `[MRZ REDACTED]`, `[CARD REDACTED]`, `[CVV REDACTED]`, `[EXPIRY REDACTED]`; a possible card number `[NUMBER WITHHELD]`); every evidence span points into it | `layers.source.sanitizedText` |
| SENSITIVE_FIELD_DETECTION | per detection: field type (PASSPORT_NUMBER, MRZ, PAYMENT_CARD, AMBIGUOUS_NUMERIC_CHAIN), action EXCLUDED (confirmed) / WITHHELD (ambiguous), reason (SENSITIVE_EXCLUDED_FIELD / PII_POLICY_VIOLATION / SENSITIVE_NUMERIC_AMBIGUITY), policy version (`uoi1-sensitive-1`), span of the **marker** in the sanitized source — never the value | `layers.source.sensitiveDetections` |

Travel OS intake records never contain passport numbers or payment-card numbers. Originals are **not retained**
(`originalRetention: NOT_RETAINED`): copy/paste keeps only the sanitized representation; uploaded documents are
sanitized before application persistence; originals held elsewhere (e-mail provider, partner portal, approved
document store) are referenced, not copied. Storing an original sensitive artifact needs a separate secure-retention
decision (none exists). Sanitization happens before extraction, AI, logs, audit text and exceptions; tests assert that
no detected value appears anywhere in the serialized item. Fixtures use invented values and public test card
numbers only.

Detected (tested forms): after a passport label (English/Arabic, incl. "Passport no.", "Passports", "PP No",
"Pass. no", "ID/Passport", "رقم الجواز") every token with 6–14 digits (optional letter prefix/suffix) on the rest of
the line, names in between kept ("Passports: Ali A1234567, Mona B7654321", "Passport no. for Mr Ali: …", space- or
dash-split numbers, combined national-ID fields); then the following list lines ("1) …", "- …"), table rows when the
label line is a `|`/tab table header, and passenger rows (names + passport-like tokens only) — the scope ends at the
first other line, so booking lines after a passenger list keep their data; or the single next line when the label
carried no value — also across a PDF page break; MRZ runs (≥ 30 MRZ characters with '<' fillers, separate or joined
on one line); card numbers by the fail-closed model below (any 13–19-digit Luhn-valid card candidate, never persisted raw, no issuer-prefix
exemption), detected before passport numbers (a card next to a passport label is a card). How digit groups link (on
a line, across lines, list markers, parentheses) is the link grammar in **Numeric chains** below. A card that is
removed over several lines leaves its first line's prefix, blank continuation lines (page
breaks kept) and the marker on its last line. An unlabelled expiry (MM/YY) and/or 3–4 digit code directly
after each card number on a line, or at the start of the line after a card that ends its line; card security codes anywhere (CVV/CVC/CCV/CSC/CID/"Sec code"/card verification or identification code, also with spaced digits "1 2 3" incl. qualified labels —
"CVV code:", "CVV no.", "CVV2 code", "cvv-123", "CVV is:", "CVV code is:", "Security Code (CVV):", "CVV — …",
"CVV (…)", "CVV/CVC:", JSON `"cvv":"…"`, "رمز الأمان هو …", "رمز التحقق …") and expiry dates on a card line or the two lines after it. Dates are never
treated as passport numbers; a passport label's value ends at the next sentence, and any other `Label: value` line
ends a passport scope (so CSV rows and booking lines keep their dates). Card data also quarantines the item
(`PII_POLICY_VIOLATION`). Operator input (edit values, edit and reject reasons) containing a passport number, a card
number or a possible card number is refused without echoing the value; operator input is normalized (Arabic-Indic digits) and additionally checked with line breaks collapsed
(split card numbers). A passport label without a value may be followed by up to two blank lines before the value.

## Numeric chains: fail-closed card detection (owner decision 2026-10-03 after review #16; OD-32, OD-33 in force)

**Status: IMPLEMENTED, REVIEW #17 BLOCK — bounded fix in progress (owner decision 2026-10-03).** Card core
`packages/intake/src/sensitive.ts`, FC-7 `src/pax.ts`, FC-8 line-end trim `src/text.ts`. It replaces the weak-hint classifier (headers, labels,
count words, list numbering and separators, a leading zero, neighbouring numbers as evidence of safety), which reviews
#10–#16 showed lets card digits survive or destroys legitimate data. Rules FC-1 … FC-10 are recorded in
`DECISIONS.md` ("Fail-closed card detection"); this section is their operational form.

Card leakage and over-redaction are separate risks, and both are closed the same way: a value that may be a card is
never kept, and a value that cannot be separated cleanly from a possible card is never silently cut — the whole field
or line goes to review.

### Link grammar (how digits join — structure, never evidence of safety)

| Element | Rule |
|---|---|
| Digits | ASCII and every Unicode decimal digit (Arabic-Indic, extended Arabic-Indic, full-width, Devanagari, mathematical …), read as ASCII |
| Link on a line | whitespace and invisible format characters (Unicode spaces, tabs, form feed, zero-width spaces/joiners, soft hyphen, bidi marks) with at most three of: any dash, `.`, `,`, `/`, `·`, `•`, `*`, `;`, `\|`, `~`, `#`, `'`, `"`, `=`, `،`, `_` (in-grammar); up to six non-letter characters (outside-grammar — AMBIGUOUS at most, never CONFIRMED) |
| Never a link | letters; a `+` that starts a number ("… +20 100 …"); a `+` glued to the digits before it ("4111+1111") is an outside-grammar link |
| Across lines | a number may continue on the next line(s) at any split point: at most four lines, at most two blank lines / a PDF page break between pieces |
| List markers | a line-leading `1)`, `2.`, `3-`, `(4)` is read both as a list marker and as card digits, each marker on its own; letter and bullet markers (`a)`, `(b)`, `-`, `•`, `*`) are never digits |
| Parentheses | a digit group in parentheses reads as the group: `(4111) 1111 1111 1111` |

A **chain** is a maximal run of linked digit groups (strong-token boundaries below applied). A **card candidate** is
any run of linked digit groups in a chain (list markers taken in or left out) with 13–19 digits that passes Luhn.

**FC-1 — absolute (owner amendment):** a card candidate is NEVER persisted raw, in whole or in part. No strong
grammar overrides this; there is no issuer-prefix exemption (not restricted to numbers beginning 2–6). There is no
SAFE outcome for a card candidate.

### Strong grammars — token boundaries, never an exemption

International phone number (`+`, country code, 8–15 digits, phone grouping), written date and date-time (valid
values, one separator per date; times hh:mm(:ss)), airline e-ticket (`ddd-dddddddddd`, optional `-n` coupon), IBAN
(country letters, check digits, BBAN of the country's length, mod-97 valid). They only set token boundaries, keep
unrelated numbers apart, classify non-card operational data positively and preserve surrounding legitimate data:

- complete tokens of one grammar next to each other (a list or range of dates / date-times, several e-tickets) are
  separate numbers — never joined into one chain;
- an IBAN's components are never joined with digits outside the IBAN into a card candidate;
- every token stays subject to FC-1: a token whose own digit payload is a card candidate (a `+` number of 13–15
  digits or an e-ticket whose 13 digits pass Luhn) is AMBIGUOUS_NUMERIC_CHAIN and routed whole — a strong grammar is
  never a formatting bypass for card data;
- **IBAN (owner decision on review #17, 2026-10-03): a valid IBAN does not override FC-1.** The IBAN's digits are
  read as groups split at letters, spaces and the check-digit / BBAN boundary; when a run of these groups linked by
  spaces (or the BBAN glued to the check digits) has 13–19 digits and passes Luhn, the **entire IBAN token** is
  AMBIGUOUS_NUMERIC_CHAIN: copy/paste → not persisted; retrievable external source → the whole token withheld
  (`[NUMBER WITHHELD]`) and the item quarantined for review. Never a partial redaction of the IBAN, never the suspected
  card digits kept, never SAFE because mod-97 passes. (A card glued without any separator to further digits — e.g. a
  20-digit run — is outside the link grammar for every source, IBAN or not; review #17 NB-3.)

### Classification of a card candidate

| Step | Rule | Class |
|---|---|---|
| 1 | explicit card evidence: a card / payment-card label on its lines or on a label-only line just before; a CVV/CVC/CID association; an expiry association (OD-33: plausible MM/YY right after the digits or alone at the start of the next line); a card-specific structured field — and the candidate is linked inside the grammar | CONFIRMED_SENSITIVE |
| 2 | anything else (incl. every outside-grammar link) | AMBIGUOUS_NUMERIC_CHAIN |

Not evidence of anything, alone or combined: a leading zero, a header or label (booking, phone, reference, room,
price …), list numbering, count words (adults, nights, rooms …), list separators, amounts or price layouts,
neighbouring numbers, a local phone format. Luhn validity alone never confirms a card (OD-33). Pieces of a written
date (DD/MM/YYYY …) are never an expiry or part of a card record: a reading that runs into a date is AMBIGUOUS and
its chain MIXED (withheld), never CONFIRMED with the date consumed.

### Clean or mixed — the whole field / line rule

| Chain | Condition | Action |
|---|---|---|
| CLEAN | the card candidates cover every digit group of the chain (list-marker digits excepted; an unlabelled MM/YY with an optional 3–4-digit code directly after the card counts as part of the card record) | the chain is removed as one unit: `[CARD REDACTED]` (CONFIRMED; item quarantined `PII_POLICY_VIOLATION` — never silent) or `[NUMBER WITHHELD]` (AMBIGUOUS), expiry and code with it |
| MIXED | some digit group of the chain is not covered (card digits cannot be separated cleanly from other digits) | the whole of every line the chain touches is routed (below) — nothing partially redacted and persisted, no prefix / suffix of the candidate kept, no neighbouring value silently removed |
| SAFE | the chain has no card candidate | kept |

Labelled card security codes (CVV/CVC/CID …, also spaced digits) and labelled expiries on a card line or the two lines
after it are redacted — after a withheld possible card or line as well. An unlabelled MM/YY that is not directly
after the number (e.g. "… 171, thank you 06-31") is not card data on its own and is kept; the number itself is
withheld and the item routed, so a card and its expiry are never kept together.

### Routing

| Source | Original retrievable? | AMBIGUOUS (clean) or MIXED |
|---|---|---|
| copy/paste, manual entry, uploaded PDF / CSV / XLSX | no | **INTAKE_NOT_PERSISTED** — `rejection: SENSITIVE_NUMERIC_AMBIGUITY`; `sensitiveReview` names line (CSV/XLSX: row), field label and kind (`AMBIGUOUS_NUMERIC_CHAIN` / `MIXED_NUMERIC_LINE`) — never the digits; the operator corrects and resubmits; in a CSV/XLSX file only the affected booking is not persisted |
| e-mail body / forward, e-mail PDF attachment | yes (`mail:…`) | digits withheld (`[NUMBER WITHHELD]`; MIXED: the whole lines as `[LINE WITHHELD]`), item QUARANTINED `SENSITIVE_REVIEW_REQUIRED` (sticky), source reference / hash / safe metadata only |
| WhatsApp (**OD-32**) | only with stable message ids, chat reference and configured retention | as e-mail; otherwise as copy/paste |

CONFIRMED clean chains keep the existing path (redacted, `PII_POLICY_VIOLATION`). Operator input (edit values, edit
and reject reasons) containing a card candidate is refused without echo. No secret echo: warnings, errors,
`sensitiveReview`, stored items and the rejection log never contain a suspected card number, code or expiry. (Test
code uses synthetic numbers only; an assertion failure may print such a synthetic test value — review #17 NB-5.)

### Expected cost (accepted by the owner)

More input is routed for correction, never lost: unlabelled 13–19-digit references and IDs; chains joining several
numbers through in-grammar separators (two local phones joined by `/`, numbered lists of long IDs, multi-line price
lists, numeric tables); every line next to a card that cannot be separated; and — because FC-1 is absolute — values
that look like international phone numbers, e-tickets or other strong tokens whose 13–19-digit payload passes Luhn by
coincidence. Safety takes priority over automatic acceptance. Rates: NOT YET MEASURED (review #17 invalidated the
first measurement).

### Measured

**REVIEW #17 INVALIDATED — NOT YET MEASURED.** The figures published here after the first fail-closed implementation
(card raw / partial persistence 0, card digits next to legitimate lines 0, pax fabrication 0, worst save path 0.71 s
warm / 0.54 s fresh with linear growth) were contradicted by independent review #17 and are retracted:

- card digits were persisted raw (whole or in part) when a clean card span shared a line with a separate withheld
  chain (e-mail / WhatsApp / e-mail PDF paths);
- IBAN-dense 100 000-character input took up to 1.98 s on a save path, with quadratic growth;
- the pax-total pattern fabricated totals from ranges, decimals and capacity wording ("1-3 persons" → 3).

No replacement figure is published until the bounded fix (owner decision 2026-10-03, review #17 B1–B7) is implemented
and measured again. The figures of the retired weak-hint classifier stay withdrawn.

Limit (stated, not hidden): detection is pattern-based. A passport number written with **no** label and no MRZ
structure (e.g. a bare "A1234567" in free text) is not recognized as a passport number. Measuring this on approved,
redacted real samples is part of REAL_REDACTED_VALIDATED; until then the guarantee is "labelled and MRZ forms".

## Audit layers

| Layer | Content | Mutable? |
|---|---|---|
| SOURCE | sanitized source + sensitive detections + raw source reference/hash | never |
| EXTRACTED | candidate fields with method, confidence and evidence span (into the sanitized source; page/row) | operator fields are added as method OPERATOR; the previous value is in the correction record |
| NORMALIZED | typed values (dates, times, zone, instant, places, pax, money in minor units) | recomputed after edits |
| OPERATOR CORRECTION | field, from, to, by, at, reason — append-only | append-only |
| FINAL ACCEPTED | the draft as confirmed, by whom, when; no edits after acceptance | written once |

## Reconstruction

The audit answers: **"What non-excluded information did the intake source contain, and which sensitive fields were
intentionally excluded?"** — not "what did the original say". Preserved: sanitized source, field evidence spans,
extracted values, normalized values, operator corrections, final accepted values. For excluded sensitive fields only:
field type, detected/excluded, reason, policy version.

## Item provenance (`IntakeProvenance`)

channel · artifact reference · raw source reference · raw source hash · received at · submitted by · original
retention · e-mail (mailbox, folder, Message-ID, thread id, sender, original sender of a forward, received at,
attachment hashes) · WhatsApp (message ids, chat reference, sent at) · file (name, type, pages, rows) · connector
(partner, connection, event id, payload hash, adapter and mapping versions, signature verified) · recognition profile
id and version · extractor version (`uoi1-deterministic-1`) · normalization version (`uoi1-norm-1`).
Rejected (not admitted) inputs keep metadata only (tenant, channel, reason, hash, time), per tenant.
