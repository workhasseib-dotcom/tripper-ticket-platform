# E-mail ingestion

Controlled ingestion only — **no uncontrolled mailbox ingestion**.

- Only configured **mailbox + folder** pairs and **approved senders** (exact address or `@domain`) per tenant;
  everything else → `SOURCE_NOT_APPROVED`, nothing but metadata kept.
- Kept per message (persistence boundary, `PROVENANCE.md`): the configured mailbox and folder, digit-free derived
  references of the Message-ID and thread id (`msg_…`, `thr_…`), the sender (a valid address), the original sender
  of a forward (only a valid address without a possible card number), the received time (ISO-8601, else null);
  idempotency = message reference + body hash. A Message-ID, thread id or sender carrying a possible card number →
  the message is not persisted (`SENSITIVE_NUMERIC_AMBIGUITY`, the field named, never the value).
- Body → its own item (when it contains booking content or when there is no attachment). **Attachments: HOLD**
  (owner decision on review #18) — each is reported as not ingested (`UNSUPPORTED_INPUT_TYPE`; no file name, type or
  content kept).
- Forwards (`Fwd:`/`FW:`, Gmail "Forwarded message", Outlook "Original Message"): the forwarder must be an approved
  sender (e.g. operations staff); the original sender from the forwarded header is used **for recognition only** (it
  is unauthenticated text); the forwarded header lines (From/To/Sent/Date/Subject/Cc) are removed before extraction.
- RAW_SOURCE_REFERENCE = `mail:<mailbox>/<folder>/msg_<derived>`; the message itself stays at the e-mail provider
  (the mailbox connector finds it by recomputing the reference); only the sanitized body text is kept.
- Status: implemented and tested on **parsed message objects**; the mailbox connector and MIME parsing are not built
  (OD-30).
- The mailbox connector (IMAP/Graph/inbound parsing) holds the mailbox credentials; the intake boundary and the
  booking engine never see them. Credentials follow `../integrations/CREDENTIAL-MODEL.md` principles.
- E-mail is an unauthenticated channel: never AUTO_READY; AMEND/CANCEL always to review (`23` §10.1).
