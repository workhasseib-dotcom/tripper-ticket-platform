# Connector security model (P14-J)

Applies to every inbound, outbound and resale connector and to the Travel Hub Partner API.

| Concern | Rule |
|---|---|
| Credentials | per partner **and** per tenant connection; held in the secrets manager; adapters receive a `CredentialRef`, never raw values; **never in repository files**, logs, fixtures, tickets or chats |
| Separation of modes | a migration (read-only) connection and a live connection use **different credentials** and scopes |
| Rotation | two active secrets during rotation (≤ 7 days), then the old one is revoked; rotation is audited |
| Auth adapters | API key, OAuth 2.0 client credentials, HMAC request signing — implemented in the gateway, selected per connection |
| IP restrictions | allow-list partner source IPs for inbound webhooks where the partner publishes them; static egress IP for outbound where partners require allow-listing |
| Webhook verification | signature checked over the raw body **before** anything is stored; unknown key → reject |
| Timestamp / replay | signed timestamp within ±5 minutes; event id kept; a replayed event is acknowledged and ignored |
| Rate limits | per partner and connection, inbound and outbound; back-off on partner limits |
| Idempotency | inbound: `(tenant, partner, connection, event_id)`; outbound writes carry an idempotency key |
| Audit | every received event, outbound call, credential use and mode change is audited (who, what, when, result) |
| Tenant isolation | the connection decides the tenant; a payload can never select a tenant; data of one tenant is never visible to another tenant's connection |
| Partner isolation | an adapter only accepts payloads of its own partner; the same external id from two partners is two identities |
| Live writes | only after gate G7, per action type, with written owner authorization; read-only first |
| Portals | no scraping or portal automation without the partner's written permission |
| Personal data | minimum fields; contact values and room numbers in the protected store; no passport numbers |
| Connection profiles | every connection has a profile (e.g. `INTUI_MIGRATION_READONLY`, `INTUI_LIVE_SUPPLIER`, `INTUI_RESELLER`); mode must match; authorized writes must lie inside the profile; no credential reference is shared between connections (enforced and tested) |
| Outbound failures | 429 and 5xx retried with back-off honouring `Retry-After`, bounded attempts, the same idempotency key on every attempt; 401/403 stop immediately and raise an audited authentication alert; other 4xx are permanent and go to review |
| Test vs production credentials | sandbox/test credentials live under separate test connections; production credentials only after G5/G6 and owner approval (G7) |

