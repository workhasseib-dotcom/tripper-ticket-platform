# Input channels

| Channel | Entry (`IntakeService`) | Admission rule | Idempotency key (`08` §4) | Status |
|---|---|---|---|---|
| Copy/paste | `submitText(PASTE)` | signed-in operator of the tenant | raw hash | **built, tested** (first proof) |
| WhatsApp | `submitText(WHATSAPP)` | only messages to the tenant's own business number; single message or explicitly selected messages — **no history import** | derived message reference(s) | **SUPPORTED** only under OD-32 and the persistence boundary |
| E-mail body | `submitEmail` | approved mailbox **and** folder **and** sender | derived message reference + body hash | **SUPPORTED** (persistence boundary) |
| E-mail forward | `submitEmail` (subject `Fwd:` / forwarded header) | forwarder must be an approved sender; original sender used for recognition only | derived message reference + body hash | **SUPPORTED** (persistence boundary) |
| E-mail attachment | `submitEmail` | — | — | **HOLD** — `UNSUPPORTED_INPUT_TYPE`, nothing of the attachment kept |
| PDF upload (text or scanned) | `submitPdf` | — | — | **HOLD** — `UNSUPPORTED_INPUT_TYPE` (scanned PDF: NOT IMPLEMENTED) |
| Image / screenshot | — | — | — | **NOT IMPLEMENTED** (design only, OD-28) |
| XLSX | `submitXlsx` | — | — | **HOLD** — `UNSUPPORTED_INPUT_TYPE` (reader library OD-29) |
| CSV | `submitCsv` | — | — | **HOLD** — `UNSUPPORTED_INPUT_TYPE` (requires a safe structured import) |
| Manual entry | `submitText(MANUAL)` | operator | raw hash | **SUPPORTED** (direct text) |
| Partner API into intake | `fromConnectorEvent` | P14-J gateway | — | **HOLD** — `UNSUPPORTED_INPUT_TYPE` (P14-J connector package unchanged) |

Every supported channel produces the same envelope and runs the same validation, duplicate check, review policy and
draft builder. Channel-specific code stops at admission and raw handling. Held channels keep metadata only (tenant,
channel, reason, hash, time) in the rejection log.
