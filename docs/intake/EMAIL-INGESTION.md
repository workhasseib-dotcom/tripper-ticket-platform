# E-mail ingestion

Controlled ingestion only — **no uncontrolled mailbox ingestion**.

- Only configured **mailbox + folder** pairs and **approved senders** (exact address or `@domain`) per tenant;
  everything else → `SOURCE_NOT_APPROVED`, nothing but metadata kept.
- Kept per message: Message-ID, thread id, sender, original sender (forwards), received time, attachment hashes;
  idempotency = Message-ID + body hash.
- Body → its own item (when it contains booking content or when there is no attachment). Each PDF attachment → its
  own item (one e-mail can carry several orders). Other attachment types → `UNSUPPORTED_SOURCE_SHAPE`.
- Forwards (`Fwd:`/`FW:`, Gmail "Forwarded message", Outlook "Original Message"): the forwarder must be an approved
  sender (e.g. operations staff); the original sender from the forwarded header is used **for recognition only** (it
  is unauthenticated text); the forwarded header lines (From/To/Sent/Date/Subject/Cc) are removed before extraction.
- RAW_SOURCE_REFERENCE = `mail:<mailbox>/<folder>/<Message-ID>` (+ `#attachment=<file>`); the message itself stays at
  the e-mail provider; only the sanitized body/attachment text is kept.
- Status: implemented and tested on **parsed message objects**; the mailbox connector and MIME parsing are not built
  (OD-30).
- The mailbox connector (IMAP/Graph/inbound parsing) holds the mailbox credentials; the intake boundary and the
  booking engine never see them. Credentials follow `../integrations/CREDENTIAL-MODEL.md` principles.
- E-mail is an unauthenticated channel: never AUTO_READY; AMEND/CANCEL always to review (`23` §10.1).
