# Tenant isolation

Travel Hub and Tripper **share code only**.

| Rule | Enforcement (`IntakeService`) | Test |
|---|---|---|
| The tenant comes from the session (`TenantContext`), never from the input | every entry point takes the context | — |
| Separate configuration per tenant: mailboxes/folders, approved senders, WhatsApp numbers, channel defaults, B2B partners, partner mapping, place catalogue, currency table, date order, review policy, AI/OCR switches | `TenantIntakeConfig` per tenant; unknown tenant → refused | Tripper has no date order → `03/11/2026` ambiguous there |
| Items, identities and idempotency keys are stored per tenant | stores keyed by tenant | the same order pasted in both tenants → two independent items, no duplicate |
| No lookup, listing, confirm or edit across tenants | `get/list/confirm/edit` read only the caller's tenant | Tripper cannot read or confirm a Travel Hub item |
| One tenant's sources are never another's | mailbox and WhatsApp number must belong to the tenant | Travel Hub's mailbox submitted under Tripper → `SOURCE_NOT_APPROVED` |
| Partner events only for their own tenant | `fromConnectorEvent` checks `tenant_id` | other tenant's event → `TENANT_MISMATCH` |
| Corrections/feedback carry the tenant; no cross-tenant learning, no AI training on customer data (unless separately approved) | feedback records | — |

In the database phase the same rules become RLS (`../05-TENANCY.md`, `../contracts/database/conventions.v1.md`):
`intake` schema tables with `tenant_id`, RLS ENABLE + FORCE, composite tenant foreign keys.
