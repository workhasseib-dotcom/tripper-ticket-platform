# 10 — Integration Architecture (Integration Hub)

Status: PROPOSED (ADR-0014, ADR-0024, ADR-0025).

## 1. Shape

```
Provider ──(API · webhook · scheduled pull · file import · manual import)──► Connector instance
   Connector = ProviderAdapter (code, per provider) + Integration (config, per tenant)
        │ 1. receive / fetch raw          → WebhookInbox (QUARANTINED, size-limited, encrypted) / SyncRun
        │ 2. verify (signature, timestamp, schema) → VERIFIED, or REJECTED (quarantine purged on schedule)
        │ 3. upsert ExternalRecord        → (tenant, provider, record_type, external_id) unique; payload hash
        │ 4. normalize → CanonicalDraft   → adapter's mapping, versioned
        │ 5. hand to Intake               → IntakeItem → proposal → commit (or update via field ownership)
        ▼
 Canonical core (Booking, Customer, …) — never sees provider shapes
```

`ExternalBooking` (provider truth, in `integ.external_record`) + `ProviderAdapter` (translation)
+ `CanonicalBooking` (Travel OS truth, in `booking.*`) — exactly the triad the mission asks for.

## 2. Connector onboarding (discovery first)

For every provider, before code:
1. Obtain the **official, documented** interface (API reference, webhook spec, export format)
   and the contractual right to use it (partner agreement / API terms / credentials).
2. Record a **connector contract** (`docs/contracts/connectors/<provider>.md`): capabilities
   (read bookings, push status, cancellations, amendments), auth method, rate limits, webhook
   signatures, id stability, time zone semantics, test/sandbox availability, sample payloads
   (anonymized).
3. If no documented interface exists, the fallback is **structured import** (CSV/XLSX export
   from the provider's UI, uploaded by a user) or **e-mail ingestion** of booking notifications
   via the AI intake pipeline. Scraping or undocumented endpoints are not used unless the owner
   approves it explicitly for that connector, with the risk recorded (ADR-0014).

## 3. ProviderAdapter interface (contract outline)

```
capabilities(): { pull, webhook, push_status, push_cancel, import_formats[] }
verifyWebhook(headers, rawBody, secret) → ok | reason
parse(raw) → ProviderRecord[]                 // pure, no I/O
externalId(record) → { record_type, external_id, version_hint }
normalize(record, mappingConfig) → CanonicalDraft + warnings   // pure, versioned
pull(cursor, credentials) → { records, nextCursor }            // for scheduled sync
push(change, credentials) → result                             // only if capability exists
```
Adapters are pure where possible (parse/normalize are deterministic, unit-tested with recorded
fixtures). I/O, retries, rate limits and credentials are handled by the hub, not the adapter.

## 4. Per-connector operational surface

Each Integration exposes: **health** (`ACTIVE/DEGRADED/PAUSED/DISCONNECTED`), last successful
sync, last error, error counts, retry queue depth, rate-limit budget and usage, logs (with
payload references, not PII in log lines), mapping configuration (versioned), field-ownership
policy, and a manual "resync record / resync window" action. Management is alerted when a
connector is degraded or silent beyond its expected interval (`17-OBSERVABILITY.md`).

## 5. Idempotency and replay

- Webhook secrets rotate with a dual-secret overlap window (old and new both accepted until the
  provider switches), recorded per integration.
- Webhooks: `(integration_id, provider_event_id or body hash)` unique in `webhook_inbox`;
  duplicate deliveries return 2xx without reprocessing; signature + timestamp window checked
  in memory before anything is stored (replay protection; rejected deliveries are kept as
  metadata only); unknown endpoints and bad signatures get the same answer
  (`contracts/CONVENTIONS.md` §13).
- Pulls: cursor-based; re-pulling the same window is a no-op when payload hashes match.
- Imports: file hash + row key; re-uploading the same file changes nothing.
- Canonical writes from intake use idempotency keys derived from the external record version,
  so a retried job cannot create a second booking, payment, job, message or customer.

## 6. Deduplication

1. **Exact**: same `(tenant, provider, record_type, external_id)` → same ExternalRecord.
2. **Cross-source**: the same trip arriving from two sources (e.g. a marketplace and an e-mail
   from the same customer). Candidate keys: lead traveller name similarity + overlapping
   service dates + same flight number or same route/hotel + contact point match. Candidates
   are scored; above a threshold the intake item becomes `NEEDS_REVIEW` with a
   `DuplicateCandidate`. Merging is a human action (MEDIUM) that links both ExternalRecords to
   one canonical booking and records the decision.
3. **Customer dedup**: contact point exact match (normalized phone/e-mail) → link; fuzzy name
   only → candidate, never auto-merge.

## 7. Field ownership and conflicts

Every mapped field has an owner per integration (`integ.field_ownership_policy`):

| Owner | Meaning on provider update |
|---|---|
| `provider` | Provider value wins; change applied as a BookingChange with source = integration; downstream events fire (e.g. segment time changed → ops re-plan) |
| `travel_os` | Provider value is stored in the ExternalRecord only; canonical value unchanged |
| `shared` | If canonical value was changed locally after the last sync → `CONFLICT`, review queue; otherwise apply |
| `append` | Provider value is added alongside existing values and never replaces them (e.g. a provider-supplied phone number becomes an extra contact point with `source = provider`; verified contact points stay primary) |

**Dispatched work is never changed silently:** a provider-owned change (time, place, flight,
pax) to a segment whose job is `ASSIGNED` or later, or inside the dispatch cut-off, is held as a
`CONFLICT` for operations review and raises an Issue — even for authenticated providers. Changes
arriving through unauthenticated channels (e-mail, WhatsApp) always go to review (`23` §10.1).

Cancellations from a provider never delete anything: they transition the item/booking through
the state machine (with cancellation fees handled by finance policy). An authenticated
cancellation is applied automatically only while no affected job is `ASSIGNED` or later and the
dispatch cut-off has not passed; otherwise it goes to review with an operations Issue — one rule,
defined in `23` §10.1. The `source.authenticated` flag is set by the hub from the verified
channel, never by extraction.

## 8. Outbound integration

- Status push-back (confirmations, driver details, completion) only where the provider supports
  it and the tenant enables it; every push is a typed action (risk-classed), retried with
  backoff, and recorded.
- Webhooks **from** Travel OS to tenant systems (e.g. WordPress) are signed (HMAC), versioned,
  retried, and subscribable per event type.
- Public API for B2B partners: REST + OpenAPI, API clients scoped per partner, rate limits,
  idempotency keys required on writes.

## 9. Google Sheets (bridge, not truth)

- Allowed uses: scheduled **export** (read model → sheet), and a **controlled legacy import**
  (sheet → intake items, never direct table writes).
- No two-way "live" sync of operational data. A sheet edit is never authoritative; if a team
  needs to edit, they edit in Travel OS.
- Exports respect authorization (export runs as a user/service principal with scopes) and data
  classification (no passport or payment data).

## 10. Initial connector list (status: discovery required for each)

| Connector | Kind | Interface known? | First mode |
|---|---|---|---|
| TripperTicket | Booking source | **No — discovery** (`11-TRIPPERTICKET.md`) | Structured import / e-mail intake until API confirmed |
| Travel Hub website (WordPress) | Sales channel | **No — discovery** (OD-16) | Outbound webhook from site **only after owner approval**; otherwise e-mail/form intake |
| Direct web forms | Leads/bookings | Ours | Hosted form endpoint / embeddable widget |
| WhatsApp | Channel + intake | Provider-dependent (OD-09) | WhatsApp Business Platform (Cloud API or BSP) |
| E-mail | Channel + intake | Ours (inbound parsing provider TBD) | Per-tenant inbound address + forwarding |
| Manual entry | Staff | Ours | Console |
| B2B partners | Source | Per partner | Partner API (ours) or import |
| Intui, OnWayTransfers, FindTransfers, World Transfer | Marketplaces | **No — discovery each** (OD-17) | E-mail intake / structured import until documented API access exists |
| Payment providers | Commerce | TBD (OD-10) | Payment links + webhooks |
| Flight data | Data | TBD (OD-11) | Pull by flight + date |
| Maps | Data | TBD | Geocoding + ETA |
| Google Sheets | Bridge | Google Sheets API | Export first |

Partner connectivity discovery, the draft canonical connector contract, the Travel Hub Partner API design and the mock connector lab: `docs/integrations/` (P14-J, 2026-10-02).
