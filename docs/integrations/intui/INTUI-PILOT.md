# Intui — pilot connector #1 (owner, 2026-10-02)

No live API call, no production credentials, no real-data extraction until separately authorized.

## Two distinct opportunities (separate permissions, environment, mutation rights and audit scope)

| | A. Travel Hub as transport **supplier** (carrier) | B. Travel Hub / Travel OS as inventory **consumer / reseller** |
|---|---|---|
| Evidence | EV-01, EV-02, EV-04 | EV-05 |
| Profiles | `INTUI_MIGRATION_READONLY`, `INTUI_LIVE_SUPPLIER` | `INTUI_RESELLER` |
| Direction | inbound orders + outbound acceptance, prices, meeting instructions, driver/car | outbound search/book/amend/cancel |
| Status | pilot | later; not started |

## Connection profiles (implemented in `packages/connectors`)

| Profile | Mode | Operations (upper bound) | Use |
|---|---|---|---|
| `INTUI_MIGRATION_READONLY` | MIGRATION_READ_ONLY | reads only: order_list, booking_get, historical_export, reconciliation_export | authorized historical order retrieval (P14) — **no real-data extraction until separately authorized** |
| `INTUI_LIVE_SUPPLIER` | LIVE | accept, decline, rates, availability, service areas, vehicle classes, meeting instructions, driver/vehicle assignment + order_list, booking_get, reconciliation_export | operational supplier connection; each mutation only after written authorization (G7) |
| `INTUI_RESELLER` | LIVE | reseller search/book/amend/cancel, booking_get, order_list | resale (B) |

The three profiles never share permissions, environment, mutation rights or audit scope silently:
- each connection has its own profile, authorized operations and audit trail (entries carry the connection id);
- a connection's environment (SANDBOX/PRODUCTION) must equal its credential's;
- read-only = no business-state mutation, whatever the HTTP method (`../READ-ONLY-SEMANTICS.md`);
- credentials follow `../CREDENTIAL-MODEL.md`: separate credentials per purpose are preferred where Intui issues
  them; one credential for several profiles only if Intui's documented behaviour allows it, the scope is
  compatible and the sharing is audited (replaces the earlier blanket "no shared credential" rule);
- every operation also needs the capability (`../CAPABILITY-AND-POLICY.md`) and is checked against Intui's policy
  (agreement rules as data, EV-04 — not captured yet).

## Gates — stop before live mutation

| Gate | State | What is needed |
|---|---|---|
| G0 commercial relationship possible | met | public carrier agreement (EV-04); account confirmation (OD-25A) |
| G1 documentation captured | **blocked here** | capture EV-03 and the API IN test page as `LOCAL_AUTHORITATIVE_CAPTURE`, or have the owner/Intui supply them as files (OD-25C). External verification alone does **not** meet G1 |
| G2 documented field mapping | not started | `INTUI-CONTRACT-MAPPING.md` part B from captured documents only |
| G3 documented fixtures | not started | documented examples into `packages/connectors/fixtures/intui-documented/` (never derived from the hypothetical mock) |
| G4 sandbox / test credentials | request ready (`SANDBOX-CREDENTIAL-REQUEST.md`, non-binding, authorized J.15) | owner sends; test credentials go straight into the secrets manager as a `SANDBOX` binding |
| G5 sandbox end-to-end | not started | G3 + G4; all required tests on documented fixtures and in Test Mode |
| G6 security + reconciliation review | not started | safe reconciliation strategy established; `productionReadiness` free of automated blockers |
| — **STOP** — | | **no live mutation of any kind before G7** |
| G7 owner approval of live credentials and of each mutation type | not started | written owner authorization per operation |
| G8 controlled live pilot | not started | limited volume, monitored |
| G9 production approval | not started | owner |

## Required tests (owner list) — status

Run today as **ARCHITECTURE TESTS ONLY on the hypothetical shape** (`packages/connectors/test/intui-pilot.test.ts` and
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
| Reconciliation | ✓ (against the partner order list; strategy selected by capability) | pending G3 |
| Idempotent replay | ✓ (inbound redelivery ×3 and outbound retry ×3 with one key change nothing twice) | pending G3 |
