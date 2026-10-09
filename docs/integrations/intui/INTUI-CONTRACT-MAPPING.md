# Intui → canonical connector contract

Two strictly separate parts (owner, 2026-10-02). Part A can be filled from external verification; part B only from
captured documentation (`LOCAL_AUTHORITATIVE_CAPTURE` or a partner/owner-provided document, `../EVIDENCE-REGISTER.md`).

## A. PUBLICLY_VERIFIED_CAPABILITIES

What Intui's official sources say exists — capability level only, no field-level detail. Machine-readable in
`../partner-capabilities.v1.yaml` (roles SUPPLIER and RESELLER).

| Role | Capability | Status | Evidence |
|---|---|---|---|
| Supplier (carrier) | booking push (new orders, "API IN") | SUPPORTED | EV-01, EV-02 |
| Supplier | amendment, cancellation | SUPPORTED | EV-01, EV-02 |
| Supplier | confirm, decline | SUPPORTED | EV-01, EV-02 |
| Supplier | offers/prices (price push) | SUPPORTED | EV-01 |
| Supplier | meeting instructions, driver and car details | SUPPORTED | EV-01 |
| Supplier | order retrieval | confirmed to exist; list vs single order UNKNOWN | EV-01 |
| Supplier | Test Mode / sandbox | exists | EV-02 |
| Supplier | webhooks vs polling, availability, historical export, reconciliation export, auth model, rate limits | UNKNOWN | read EV-03 |
| Reseller | booking functions (create), order-list retrieval | SUPPORTED | EV-05 |
| Reseller | everything else | UNKNOWN | — |

## B. DOCUMENTED_FIELD_MAPPING

**EMPTY — documentation not captured (G1 not met).** Nothing below may be filled from memory, search summaries,
the hypothetical mock or inference. Not invented here: field names, enums/status vocabularies, auth headers,
webhook payloads, signature scheme, rate limits, pagination, error codes, time formats.

| Intui method / event | Intui field (documented) | Type / format | Example (redacted) | Canonical field | Transformation | Time zone semantics | Source (document + section) |
|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — |

Coverage checklist (fill from the documentation): order identity and revision · status vocabulary · legs and round
trips · places and codes · local or UTC times · passengers · vehicle class · flight · extras (child seats) · price,
currency, net/gross basis · cancellation policy · confirm/decline method and deadlines · amendment model (same id
+ revision or new id) · meeting instructions · driver/car details · order retrieval (paging, date filters) · auth
method · webhooks or polling · signature · rate limits · error codes · test mode behaviour · idempotency keys.

`packages/connectors/src/adapters/mock-intui-hypothetical.ts` is **ARCHITECTURE TEST ONLY**: its shape is invented
and is never copied into part B or into `packages/connectors/fixtures/intui-documented/`.
