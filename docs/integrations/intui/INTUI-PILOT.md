# Intui — pilot connector #1 (owner, 2026-10-02)

No live API call, no production credentials, no real-data extraction until separately authorized.

## Two distinct opportunities (never sharing credentials or permissions)

| | A. Travel Hub as transport **supplier** (carrier) | B. Travel Hub / Travel OS as inventory **consumer / reseller** |
|---|---|---|
| Evidence | EV-01, EV-02, EV-04 | EV-05 |
| Profiles | `INTUI_MIGRATION_READONLY`, `INTUI_LIVE_SUPPLIER` | `INTUI_RESELLER` |
| Direction | inbound orders + outbound acceptance, prices, meeting instructions, driver/car | outbound search/book/cancel |
| Status | pilot | later; not started |

## Connection modes (implemented as profiles in `packages/connectors`)

| Profile | Mode | Allowed outbound | Use |
|---|---|---|---|
| `INTUI_MIGRATION_READONLY` | MIGRATION_READ_ONLY | none | authorized historical order retrieval only (P14): booking ids, dates, statuses, amounts/currency, routes, amendments/cancellations — **no real-data extraction until separately authorized** |
| `INTUI_LIVE_SUPPLIER` | LIVE | accept, decline, rates, availability, service areas, vehicle classes, meeting instructions, driver/vehicle assignment — each only after written authorization (G7) | operational supplier connection |
| `INTUI_RESELLER` | LIVE | reseller search/book/cancel | resale (B) |

Rules enforced by the gateway and tested: a connection's mode must equal its profile's; authorized writes must lie
inside the profile; **no two connections may share a credential reference**; a migration connection never writes.

## Gates

| Gate | State | What is needed |
|---|---|---|
| G0 commercial relationship possible | met | public carrier agreement (EV-04); account confirmation (OD-25A) |
| G1 documentation | **blocked here** | capture `fleet.intui.travel/en/apifleet/` and the API IN test page: the partner domains are blocked by this environment's network policy (OD-25C) — allow them, or provide the documentation as files/PDF |
| G2 contract mapping | template ready (`INTUI-CONTRACT-MAPPING.md`) | documented fields |
| G3 documented mock | not started | documented examples into `packages/connectors/fixtures/intui-documented/` (separate from the hypothetical mock) |
| G4 test/sandbox access | request drafted (`SANDBOX-CREDENTIAL-REQUEST.md`) | owner sends; test credentials go straight into the secrets manager |
| G5 sandbox end-to-end | not started | G3 + G4 |
| G6–G9 | not started | security/reconciliation review, owner approval of live credentials, controlled pilot, production approval |

## Required tests (owner list) — status

Run today as **architecture tests on the hypothetical shape** (`packages/connectors/test/intui-pilot.test.ts` and
`lab.test.ts`); each is re-run on documented fixtures at G3.

| Scenario | Architecture test | On documented fixtures |
|---|---|---|
| New booking | ✓ | pending G3 |
| Duplicate delivery | ✓ | pending G3 |
| Amendment | ✓ | pending G3 |
| Out-of-order amendment | ✓ | pending G3 |
| Cancellation | ✓ | pending G3 |
| Round trip | ✓ | pending G3 |
| Price change | ✓ | pending G3 |
| Meeting instructions | ✓ (outbound, live profile only) | pending G3 |
| Driver assignment | ✓ (outbound, live profile only) | pending G3 |
| Vehicle assignment | ✓ (outbound, live profile only) | pending G3 |
| Unknown status | ✓ | pending G3 |
| Timezone | ✓ | pending G3 |
| Currency | ✓ | pending G3 |
| Retry | ✓ (same idempotency key, bounded attempts) | pending G3 |
| Auth failure | ✓ (no retry, audited; inbound bad signature rejected) | pending G3 |
| Rate limit / temporary failure | ✓ (Retry-After honoured, back-off, give-up) | pending G3 |
| Reconciliation | ✓ (against the partner order list) | pending G3 |
