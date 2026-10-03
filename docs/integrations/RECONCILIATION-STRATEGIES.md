# Reconciliation strategies (P14-J J.6)

The gateway selects a strategy from the partner's capabilities and from reports the agreement provides
(`packages/connectors/src/reconciliation.ts`). **A connector cannot pass production readiness without a SAFE
strategy** — one that enumerates the partner's complete set of bookings for a window and therefore finds bookings
missing on either side.

| Strategy (preference order) | Selected when | Coverage | Safe |
|---|---|---|---|
| ORDER_LIST | `ORDER_LIST` SUPPORTED | complete for a window | yes |
| EVENT_LEDGER | `BOOKING_PULL` SUPPORTED (cursor over all changes) | complete | yes |
| POLLING | `POLLING` SUPPORTED | complete | yes |
| HISTORICAL_EXPORT | `HISTORICAL_EXPORT` SUPPORTED | complete for the export range | yes |
| PARTNER_REPORT | `RECONCILIATION_EXPORT` SUPPORTED, or a report the agreement provides (declared per connection, with evidence) | complete | yes |
| SETTLEMENT_EXPORT | settlement statement the agreement provides | settled/billed bookings only | no — supplementary (amounts, billing) |
| WEBHOOK_LEDGER | `WEBHOOKS` SUPPORTED | only what was delivered; cannot reveal a missed delivery | no — supplementary |

Checks per run (`reconcileWithPartner`): missing in Travel OS, missing at the partner, status mismatch, amount or
currency mismatch; the strategy used is recorded in the result. A strategy the connection cannot use is refused.

`productionReadiness(connection)` (automated part; the owner's gates G1–G9 stay separate) blocks on: payload shape
not documented, sandbox environment, any authorized operation whose capability is not SUPPORTED, unusable
credential, no safe reconciliation.

Partner status today: Intui supplier role — order retrieval confirmed (EV-01) but list vs single-order unknown
until the documentation is captured, so **no safe strategy is established yet** for Intui supplier; Intui reseller —
ORDER_LIST (EV-05); OnWay, FindTransfers, World Transfer — unknown.
