# Connector contract template (`connectors/<provider>.md`)

Filled during discovery (`10` §2), **before any adapter code**. A connector is configured only
after the owner approves its contract (`integ.create_integration` checks the version). No
scraping or undocumented interfaces without explicit owner approval (ADR-0014).

1. **Provider and documents** — provider, official documentation link and version, agreement /
   API terms reference, who signed it.
2. **Capabilities** — pull / webhook / push status / push cancel / import formats
   (`AdapterCapabilities`), amendment model, time semantics.
3. **Authentication** — method; credential owner; storage (secrets manager); rotation procedure.
4. **Limits** — rate limits, quotas, retry semantics, expected sync interval (silence alert).
5. **Webhooks** — signature algorithm and input, timestamp tolerance, event types, provider event
   id, secret rotation with a dual-secret overlap window, body size limit.
6. **Identity** — id stability, amendment model (same id + version vs new id), cancellation model,
   deletion semantics.
7. **Fields** — every field with type, unit, time-zone semantics, example, the canonical target in
   `canonical-booking-draft.schema.json`, and the proposed **field ownership** (`provider`,
   `travel_os`, `shared`, `append`, `10` §7).
8. **Money** — currency and minor-unit semantics of every amount; whether prices are gross or net
   of commission; payment status meaning (provider facts only — Travel OS payment status stays
   derived from its own ledger).
9. **Test** — sandbox availability; anonymized sample payloads committed as fixtures.
10. **Personal data** — what is received and sent, processing basis, retention, DPA reference.
11. **Outbound** — what Travel OS may push (status, driver details, cancellation) and when.
12. **Open questions and approval** — owner approval (date, version).
