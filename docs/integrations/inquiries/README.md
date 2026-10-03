# Partner technical inquiries (P14-J J.14–J.15)

**Status: AUTHORIZED by the owner as non-binding technical inquiries (2026-10-02).** The owner sends them from
Travel Hub's own mailbox; this repository holds the drafts only.

Authorized to ask for: API documentation · sandbox access · test credentials · authentication documentation ·
webhook/polling options · historical order access · rate limits · commercial integration information.

**Not authorized** (each needs a separate owner decision): accepting new commercial terms · signing an agreement ·
enabling a production integration · sending production credentials · performing live booking mutations.

Rules for every inquiry: no credentials requested or sent in clear text (test credentials go straight into the
secrets manager as a `SANDBOX` binding); no customer data; no statement that Travel Hub will automate the partner's
portal (no scraping, no portal automation without written permission); account identifiers filled in by the owner
at sending time, never stored here.

| Partner | Draft | Precondition | Order |
|---|---|---|---|
| Intui | [`../intui/SANDBOX-CREDENTIAL-REQUEST.md`](../intui/SANDBOX-CREDENTIAL-REQUEST.md) (documentation + Test Mode) | carrier account confirmed (OD-25A) | 1 |
| OnWayTransfers | [`ONWAY-SUPPLIER-INQUIRY.md`](ONWAY-SUPPLIER-INQUIRY.md) | — | 2 |
| FindTransfers | [`FINDTRANSFERS-API-INQUIRY.md`](FINDTRANSFERS-API-INQUIRY.md) | supplier account confirmed (OD-25A) | 3 |
| World Transfer | [`WORLD-TRANSFER-PROVIDER-API-INQUIRY.md`](WORLD-TRANSFER-PROVIDER-API-INQUIRY.md) | **identity compared with Travel Hub's real World Transfer correspondence first (OD-25A)** | 4 |

Replies are recorded as `PARTNER_PROVIDED_DOCUMENT` evidence (`../EVIDENCE-REGISTER.md`) and update
`../partner-capabilities.v1.yaml`; nothing is marked SUPPORTED from a reply that does not state it.
