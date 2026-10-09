# Input channels

| Channel | Entry (`IntakeService`) | Admission rule | Idempotency key (`08` §4) | Status |
|---|---|---|---|---|
| Copy/paste | `submitText(PASTE)` | signed-in operator of the tenant | raw hash | **built, tested** (first proof) |
| WhatsApp | `submitText(WHATSAPP)` | only messages to the tenant's own business number; single message or explicitly selected messages — **no history import** | provider message id(s) | **built, tested** (synthetic) |
| E-mail body | `submitEmail` | approved mailbox **and** folder **and** sender | Message-ID + body hash | **built, tested** |
| E-mail forward | `submitEmail` (subject `Fwd:` / forwarded header) | forwarder must be an approved sender; original sender used for recognition only | Message-ID + body hash | **built, tested** |
| E-mail attachment | `submitEmail` → `submitPdf` per attachment | as e-mail; non-PDF attachments → `UNSUPPORTED_SOURCE_SHAPE` | file hash | **built (PDF), tested** |
| Text PDF | `submitPdf` | operator upload or approved e-mail | file hash | **built, tested** (native text layer) |
| Scanned PDF | `submitPdf` | as PDF; OCR only if enabled + approved processor | file hash | **NOT IMPLEMENTED** (routing + port only; quarantined) |
| Image / screenshot | — | — | — | **NOT IMPLEMENTED** (design only, OD-28) |
| XLSX | `submitXlsx` | operator upload | file hash + rows | **DESIGN_ONLY**: reader port + shared bulk path (fake reader in tests); no XLSX parsing (OD-29) |
| CSV | `submitCsv` | operator upload | file hash + rows | **built, tested** |
| Manual entry | `submitText(MANUAL)` | operator | raw hash | built (provider MANUAL) |
| Partner API | `fromConnectorEvent` | P14-J gateway (verified connection, signature) | provider + external id + version | **built, tested** (deterministic, no AI) |

Every channel produces the same envelope and runs the same validation, duplicate check, review policy and draft
builder. Channel-specific code stops at admission and raw handling.
