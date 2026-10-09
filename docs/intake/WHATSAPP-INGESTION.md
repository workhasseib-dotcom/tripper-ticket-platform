# WhatsApp ingestion

Controlled ingestion only — **no uncontrolled WhatsApp history ingestion**.

- Only messages received on the tenant's own business number(s); a single message, or messages an operator
  explicitly selects. Message ids, chat reference and business number are kept only as digit-free derived references
  (`wam_…`, `wac_…`, `wan_…`; persistence boundary, `PROVENANCE.md`); idempotency by the message references; an id or
  chat reference carrying a possible card number → the message is not persisted. Sent time: ISO-8601, else null.
- Egyptian Arabic and English, Arabic-Indic digits (٠–٩) normalized; Arabic labels (الاسم، عدد الأفراد، رقم
  الرحلة …) and keywords (استقبال، مغادرة، ذهاب وعودة) recognized.
- Provider: a named partner, or the owner-confirmed channel default (`TRAVEL_HUB_DIRECT` in the synthetic config,
  OD-27).
- **Follow-up questions** (`followUpQuestions`, English or Egyptian Arabic) for exactly the missing or unclear
  fields — direction, date (incl. year), time, flight, pax split, pickup, drop-off, hotel, currency, place. They are
  questions only: **never** a proposed price, currency, flight, hotel, pax or time. Replies are staff drafts
  (`../15-COMMUNICATIONS.md`, `../09-AI-GOVERNANCE.md`).
- WhatsApp is unauthenticated: never AUTO_READY.
- **Possible card numbers (OD-32, closed 2026-10-03):** a WhatsApp message is treated as an external source — the
  number withheld, the item QUARANTINED `SENSITIVE_REVIEW_REQUIRED` for review against the message — only when a
  stable message reference exists (non-blank message id(s) + non-blank chat reference, `RAW_SOURCE_REFERENCE` =
  `whatsapp:wan_<derived>/wam_<derived>,…`) and the tenant configures `whatsappSourceRetention` (`retrievable: true`,
  `retentionDays > 0`). Otherwise the copy/paste rule applies: INTAKE_NOT_PERSISTED / `SENSITIVE_NUMERIC_AMBIGUITY`
  (`PROVENANCE.md` §Numeric chains).
