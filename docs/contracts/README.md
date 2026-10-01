# Contracts (DRAFT v0)

Status: **DRAFT — not approved.** Per the working rule "architecture first, contracts second",
these are outlines that make the architecture concrete enough to review. They become v1 only
after the owner approves the architecture package; then they move into `packages/contracts`
and are enforced by contract tests.

| File | Contract |
|---|---|
| `events/envelope.schema.json` | Domain event envelope (`07-EVENTS.md` §2) |
| `canonical-booking-draft.schema.json` | What an adapter/intake produces for a booking (`10`, `08` §4) |
| `provider-adapter.md` | ProviderAdapter interface and connector contract template (`10` §3) |
| `action-registry.md` | Typed action definition shape (`02` §3, `09` §1) |
| `connectors/` | One file per provider after discovery (none yet — discovery pending) |
