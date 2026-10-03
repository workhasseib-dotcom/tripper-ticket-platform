# P14-J — Partner API & connectivity discovery (Travel Hub as Tenant Zero)

Status: **discovery + design + mock lab** (owner, 2026-10-02). This track is **not** migration completion and
not a production integration.

## Purpose

| | Question |
|---|---|
| A | Can Travel Hub **receive** bookings/data from marketplaces automatically (inbound / supplier connectivity)? |
| B | Can Travel Hub **publish** its transfer inventory, prices and availability to marketplaces (outbound / distribution)? |
| C | Can Travel Hub **consume** external travel inventory for resale where commercially useful (reseller)? |
| D | Can the same connector architecture serve other Travel OS tenants later? |

## Architectural rule (binding)

```
PARTNER → ADAPTER → INTEGRATION GATEWAY → CANONICAL CONTRACT → DOMAIN
```

- Partner-specific fields stop at the adapter boundary; anything kept goes to `partner_metadata` (opaque).
- Booking, Transfer, CRM and Finance never import a partner type; there is no `intui_booking`, `onway_booking`, …
- The gateway (Integration Hub, `../10-INTEGRATIONS.md`) owns I/O, credentials, signatures, idempotency, quarantine,
  tenant context and provenance; adapters are pure mappers (`../contracts/adapters/provider-adapter.v1.ts`).

## Documents

| File | Content |
|---|---|
| [`PARTNER-CAPABILITY-MATRIX.md`](PARTNER-CAPABILITY-MATRIX.md) | P01–P05 capability matrix with evidence levels; discovery backlog |
| [`PARTNER-DISCOVERY.md`](PARTNER-DISCOVERY.md) | per-partner research notes, commercial discovery, gates G0–G9, next actions |
| [`CANONICAL-CONNECTOR-CONTRACT.md`](CANONICAL-CONNECTOR-CONTRACT.md) | partner-neutral contract adapters map into (draft) + JSON Schema |
| [`TRAVEL-HUB-PARTNER-API-v1.md`](TRAVEL-HUB-PARTNER-API-v1.md) | DESIGN ONLY: Travel Hub's own external partner API facade |
| [`CONNECTOR-SECURITY.md`](CONNECTOR-SECURITY.md) | credentials, rotation, signatures, replay protection, rate limits, audit, isolation |
| [`INTEGRATION-INQUIRY-TEMPLATE.md`](INTEGRATION-INQUIRY-TEMPLATE.md) | formal integration inquiry to send to partners |
| [`EVIDENCE-REGISTER.md`](EVIDENCE-REGISTER.md) | every source behind a CONFIRMED capability |
| [`intui/`](intui/INTUI-PILOT.md) | Intui pilot connector #1: modes, gates, mapping template, sandbox request, commercial requirements |
| [`CAPABILITY-AND-POLICY.md`](CAPABILITY-AND-POLICY.md) | **technical capability ≠ commercial permission**: tri-state capabilities, sourced policy rules |
| [`partner-capabilities.v1.yaml`](partner-capabilities.v1.yaml) | evidence-based capabilities per partner and role (test-enforced) |
| [`CREDENTIAL-MODEL.md`](CREDENTIAL-MODEL.md) | credential binding + scope (replaces "no shared credential") |
| [`READ-ONLY-SEMANTICS.md`](READ-ONLY-SEMANTICS.md) | read-only = no business-state mutation, not "HTTP GET" |
| [`RECONCILIATION-STRATEGIES.md`](RECONCILIATION-STRATEGIES.md) | strategy selection by capability; production readiness needs a safe one |
| [`partner-policy.schema.json`](partner-policy.schema.json) | partner policy as versioned configuration with sourced rules (draft) + synthetic example |
| [`inquiries/`](inquiries/README.md) | non-binding technical inquiries (authorized): Intui docs/sandbox, OnWay, FindTransfers, World Transfer |
| `packages/connectors` | connector lab: capability, credential, policy, read-only and reconciliation model + mock adapters (synthetic fixtures only): `mock-intui-hypothetical` (invented shape, no fidelity claimed), `mock-onway`, generic marketplace; documented Intui fixtures go to `fixtures/intui-documented/` (empty until G1/G3) |

## Two directions, tracked independently

| Direction | Flow | Examples |
|---|---|---|
| Inbound / supplier connectivity | marketplace → Travel Hub | new booking, amendment, cancellation, passengers, flight, pickup, service status |
| Outbound / distribution connectivity | Travel Hub → marketplace | service areas, vehicle classes, availability, rates, extras, cancellation rules, booking acceptance, driver/vehicle assignment, meeting instructions |
| Resale (consumer) | Travel Hub → partner inventory | search, quote, book, cancel external services for resale |

## Migration connector vs live connector

| | Migration connector (P14) | Live connector |
|---|---|---|
| Purpose | historical, read-only ingestion | ongoing operational synchronization |
| Credentials | binding with read-only scope; a separate credential preferred where the partner issues one | binding with operational scope (`CREDENTIAL-MODEL.md`) |
| Business-state mutation at the partner | never, whatever the HTTP method (`READ-ONLY-SEMANTICS.md`) | only after gate G7 (owner approves live credentials and each operation) |
| Same adapter library | yes | yes |

## Read-only first

For existing Travel Hub partner accounts the first tests touch only: authentication capability, metadata,
schema, counts, date ranges, status vocabularies, API documentation. **No** booking create, cancellation,
price update or availability update. Any live write needs a separate written authorization.

## Not in scope (owner, 2026-10-02)

- Current Travel Hub Production, its Transfer go-live (P0 for Travel Hub), Step15, WordPress and the current
  Transfer Engine are not touched; P14-J must not take resources from the go-live release.
- Building Travel Hub's Partner API is **future work** until the current Transfer flow is stable live.
- No unofficial scraping or portal automation without written permission; no live partner mutation.

## Evidence levels (used in the matrix)

| Level | Meaning |
|---|---|
| E0 | no evidence |
| E1 | official public statement by the partner (website, marketing page) |
| E2 | official technical documentation read |
| E3 | verified in a sandbox/test environment |
| E4 | verified in a controlled live pilot |

`CONFIRMED` requires at least E1 and names the evidence; gate G1 (documentation obtained) requires E2.
Research note (2026-10-02): the partners' websites are blocked by this environment's network policy, so E1
evidence was taken from search-engine summaries of the official pages; it must be re-read directly (or the
domains allowed) before G1.
