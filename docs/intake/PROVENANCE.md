# Provenance, sanitized source and audit

## Source model (owner, 2026-10-02)

| Term | Meaning in UOI-1 | Field |
|---|---|---|
| RAW_SOURCE_REFERENCE | where the original lives **outside** Travel OS, if anywhere: `mail:<configured mailbox>/<configured folder>/msg_<derived>`, `whatsapp:wan_<derived>/wam_<derived>,…` (derived references, §Persistence boundary); pasted / entered text has none | `provenance.rawSourceReference` |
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
breaks kept) and the marker on its last line. An unlabelled expiry (MM/YY) — with a 3–4 digit code right after it — directly
after each card number on a line, or at the start of the line after a card that ends its line; card security codes anywhere (CVV/CVC/CCV/CSC/CID/"Sec code"/card verification or identification code, also with spaced digits "1 2 3" incl. qualified labels —
"CVV code:", "CVV no.", "CVV2 code", "cvv-123", "CVV is:", "CVV code is:", "Security Code (CVV):", "CVV — …",
"CVV (…)", "CVV/CVC:", JSON `"cvv":"…"`, "رمز الأمان هو …", "رمز التحقق …") and expiry dates on a card line or the two lines after it. Dates are never
treated as passport numbers; a passport label's value ends at the next sentence, and any other `Label: value` line
ends a passport scope (so CSV rows and booking lines keep their dates). Card data also quarantines the item
(`PII_POLICY_VIOLATION`). Operator input (edit values, edit and reject reasons) containing a passport number, a card
number or a possible card number is refused without echoing the value; operator input is normalized (Arabic-Indic digits) and additionally checked with line breaks collapsed
(split card numbers). A passport label without a value may be followed by up to two blank lines before the value.

## Numeric chains: fail-closed card detection (owner decision 2026-10-03 after review #16; OD-32, OD-33 in force)

**Status: IMPLEMENTED; review #17 BLOCK → bounded fix; review #18 BLOCK → owner decision 2026-10-03: Text Intake
baseline, one final bounded cycle implemented (exact-candidate evidence, exact-span redaction, IBAN composite, closed
pax grammar, persistence boundary); one fresh review pending.** Card core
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
- **IBAN composite (owner decision on review #18):** a valid IBAN stays linked to digits around it; when the IBAN plus
  adjacent / continued digits form a linked 13–19-digit Luhn candidate, the composite (every line it touches) is
  AMBIGUOUS_NUMERIC_CHAIN and withheld whole — never cut through the IBAN, mod-97 never a card-safety bypass;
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
| 1 | explicit card evidence **tied to the exact candidate** (owner decision on review #18): a card label right before the number with only label glue between ("Card: …", "Visa no. …", "CC # …", "Visa ending in …"), or a label-only line right above a number that starts its line ("Card number:" ⏎ …); a CVV/CVC/CID/expiry label right after the number and its tail with no other digits between, or a security line of its own right below a number that ends its line; an unlabelled plausible MM/YY written apart right after the digits (OD-33) — and the candidate is linked inside the grammar. A card word elsewhere on the line is not evidence; **"visa" alone is not evidence** ("Visa requirements for Egypt"); capitalization never counts | CONFIRMED_SENSITIVE |
| 2 | anything else (incl. every outside-grammar link) | AMBIGUOUS_NUMERIC_CHAIN |

Not evidence of anything, alone or combined: a leading zero, a header or label (booking, phone, reference, room,
price …), list numbering, count words (adults, nights, rooms …), list separators, amounts or price layouts,
neighbouring numbers, a local phone format. Luhn validity alone never confirms a card (OD-33). Pieces of a written
date (DD/MM/YYYY …) are never an expiry or part of a card record: a reading that runs into a date is AMBIGUOUS and
its chain MIXED (withheld), never CONFIRMED with the date consumed. A date written with mixed separators
("13-03/2026", four-digit year) is a date too. An unlabelled expiry counts as evidence only when written apart from the
number (space, `,` `;` `|`, or alone at the start of the next line) — glued by `-` `/` `.` ("… 790-05-45", a phone
tail) it is not, and the reading stays AMBIGUOUS (review #17 B4).

### Clean or mixed — the whole field / line rule

| Chain | Condition | Action |
|---|---|---|
| CLEAN | the card candidates cover every digit group of the chain (list-marker digits excepted; an unlabelled MM/YY with an optional 3–4-digit code directly after it counts as part of the card record — a 3–4-digit number after a bare card without an expiry never does: review #18, a price or reference is never consumed as a "code") | the chain is removed as one unit: `[CARD REDACTED]` (CONFIRMED; item quarantined `PII_POLICY_VIOLATION` — never silent) or `[NUMBER WITHHELD]` (AMBIGUOUS), expiry and code with it |
| MIXED | some digit group of the chain is not covered (card digits cannot be separated cleanly from other digits) | the whole of every line the chain touches is routed (below) — nothing partially redacted and persisted, no prefix / suffix of the candidate kept, no neighbouring value silently removed |
| not exact (review #18) | a CONFIRMED chain whose card readings do not all have the same extent, an unconfirmed chain spanning several lines, or a chain joining an IBAN with outside digits | as MIXED: every line it touches withheld whole (`[LINE WITHHELD]`) and named in `sensitiveReview` — a confirmed redaction never consumes a phone, e-ticket, date, booking reference or price |
| SAFE | the chain has no card candidate | kept |

Labelled card security codes (CVV/CVC/CID …, also spaced digits) and labelled expiries on a card line or the two lines
after it are redacted — after a withheld possible card or line as well. An unlabelled MM/YY that is not directly
after the number (e.g. "… 171, thank you 06-31") is not card data on its own and is kept; the number itself is
withheld and the item routed, so a card and its expiry are never kept together.

### Routing

| Source | Original retrievable? | AMBIGUOUS (clean) or MIXED |
|---|---|---|
| copy/paste, manual entry | no | **INTAKE_NOT_PERSISTED** — `rejection: SENSITIVE_NUMERIC_AMBIGUITY`; `sensitiveReview` names line, field label and kind (`AMBIGUOUS_NUMERIC_CHAIN` / `MIXED_NUMERIC_LINE`) — never the digits; the operator corrects and resubmits |
| e-mail body / forward | yes (`mail:…`) | digits withheld (`[NUMBER WITHHELD]`; MIXED: the whole lines as `[LINE WITHHELD]`), item QUARANTINED `SENSITIVE_REVIEW_REQUIRED` (sticky), source reference / hash / safe metadata only |
| WhatsApp (**OD-32**) | only with stable message ids, chat reference and configured retention | as e-mail; otherwise as copy/paste |
| CSV, XLSX, PDF / file upload, e-mail attachment, partner-API event | — | **HOLD** (owner decision on review #18): not ingested, `UNSUPPORTED_INPUT_TYPE`, metadata only |

### Persistence boundary (owner decision on review #18 — Text Intake baseline)

No externally supplied string is persisted because it came from another field or path. Every value an item keeps is
(A) typed and validated by its own contract, (B) passed through the same sensitive-numeric boundary as the text
(`sanitize`, FC-1 … FC-10), or (C) withheld / represented by a safe derived reference. There is no "safe because
metadata" path.

| Value | Rule |
|---|---|
| source text | (B) sanitized before anything else |
| extracted / normalized values, warnings, draft | derived from the sanitized text, and (B) re-checked by the final guard |
| WhatsApp message ids, chat reference, business number | (C) digit-free derived references `wam_` / `wac_` / `wan_` + 24 letters (SHA-256 over tenant, kind and value, hex mapped to a–p — never card-shaped); an id or chat reference carrying a possible card number → message not persisted (`SENSITIVE_NUMERIC_AMBIGUITY`, `sensitiveReview` names the field path, line 0) |
| e-mail Message-ID, thread id | (C) `msg_` / `thr_` derived references; a possible card number in either → not persisted |
| mailbox, folder | (A) the tenant's configured values (admission already requires an exact match) |
| sender, forwarded original sender | (A) a valid address and (B) no possible card number; a sender failing either is not admitted / not persisted; an original sender failing either is not kept (recognition loses that weak signal) |
| received / sent time | (A) ISO-8601, else `null` |
| file names, content types, attachment hashes | not kept (HOLD) |
| rejection log | tenant, channel, reason, a SHA-256 of the whole input (never of one identifier alone), time |

**Final guard:** before a new item is kept, every string leaf of the envelope is checked with
the text boundary. The stored text is the boundary's own output for this input and is not run through it a second
time, and neither is a value proven to be a piece of it (an evidence `text` equal to the stored text at its own
`start`–`end`, or a whole stored line). Re-reading sanitized text is not meaningful for passport labels whose value is
already a marker (a second pass would read the next line as the passport number and reject a legitimate item); for
card classes it finds nothing new — measured on 60 000 generated documents (3 seeds): 0 second-pass card / ambiguous
/ mixed detections. Every other value with at least 13 decimal digits is scanned on its own with every detection kind
(the check stays linear in the item's size). System-generated typed fields —
the SHA-256 input hash (`rawHash`), the artifact reference, the intake id — are exempt only while their value
matches its own contract (a value that does not match is scanned like any other string). The draft idempotency key
and the duplicate content key carry their hashes in a digit-free alphabet. A hit means the item is not persisted (`SENSITIVE_NUMERIC_AMBIGUITY`,
the field paths named, never the value). Operator edits and reasons are refused when they carry such a number
(below), so an edit cannot introduce one.

CONFIRMED clean chains keep the existing path (redacted, `PII_POLICY_VIOLATION`). Operator input (edit values, edit
and reject reasons) containing a card candidate is refused without echo. No secret echo: warnings, errors,
`sensitiveReview`, stored items and the rejection log never contain a suspected card number, code or expiry. (Test
code uses synthetic numbers only; an assertion failure may print such a synthetic test value — review #17 NB-5.)

### Expected cost (accepted by the owner)

More input is routed for correction, never lost: unlabelled 13–19-digit references and IDs; chains joining several
numbers through in-grammar separators (two local phones joined by `/`, numbered lists of long IDs, multi-line price
lists, numeric tables); every line next to a card that cannot be separated; and — because FC-1 is absolute — values
that look like international phone numbers, e-tickets or other strong tokens whose 13–19-digit payload passes Luhn by
coincidence. Safety takes priority over automatic acceptance. Rates: NOT YET MEASURED (invalidated by review #18).

### Measured

**INVALIDATED BY REVIEW #18 — NOT YET MEASURED.** The figures published after the review #17 fix are retracted:
independent review #18 found pax totals fabricated from ranges, limits and per-vehicle wording ("2 to 3 passengers",
"minimum 6 guests", "Car 1: 3 pax / Car 2: 3 pax", "Pax: 4; Pax: 5"), card digits stored raw from comma-grouped CSV
cells and in metadata (file names, WhatsApp ids), CSV cells beyond the header silently dropped, and legitimate values
after a card's expiry CONFIRMED as a card and destroyed. No replacement figure is published until the narrowed Text
Intake baseline (owner decision 2026-10-03 on review #18) is implemented and measured again.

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
retention · e-mail (configured mailbox and folder, message and thread references, sender, original sender of a
forward, received at or null) · WhatsApp (message references, chat reference, sent at or null) · recognition profile
id and version · extractor version (`uoi1-deterministic-1`) · normalization version (`uoi1-norm-1`). (File and
connector provenance were removed with the held channels.)
Rejected (not admitted) inputs keep metadata only (tenant, channel, reason, hash, time), per tenant.
