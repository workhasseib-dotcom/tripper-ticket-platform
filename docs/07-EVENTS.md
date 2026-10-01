# 07 — Event Architecture and Catalogue

Status: PROPOSED (ADR-0006, ADR-0028).

## 1. Principles

1. **Domain events are facts that already happened**, named `<context>.<aggregate>.<fact>` in
   lower case, where `<fact>` is a past-tense verb or the state reached (e.g.
   `booking.item.confirmed`, `ops.job.en_route`). Commands (requests) are not events.
   **Completeness rule:** every state transition in `23-STATE-MACHINES.md` emits
   `<context>.<aggregate>.status_changed` (`from`, `to`, `reason`); the named events below are
   additional, business-meaningful facts. The context prefixes are canonical for the whole
   documentation set: `tenancy, iam, audit, rules, customer, catalog, supply, sales, quote,
   booking, ops, pay, fin, fx, comm, doc, integ, intake, wf, ai, time, platform`.
2. **Transactional outbox**: the event row is written in the same transaction as the state
   change and the audit record. A relay in `worker` publishes committed events to consumers
   (BullMQ queues per consumer group). No dual writes, no "publish then commit".
   Relay mechanics: it selects `WHERE published_at IS NULL ORDER BY id LIMIT n FOR UPDATE SKIP
   LOCKED` (no id cursor, so late-committing transactions are never skipped), enqueues, then
   sets `published_at`. It runs under a dedicated role whose only cross-tenant privilege is on
   `outbox.event` (`05-TENANCY.md` §2a). Queue names are per consumer, **not** per tenant; the
   tenant travels in the job data.
3. **At-least-once delivery, idempotent consumers**: each consumer records processed
   `event_id`s (`outbox.inbox_dedup`); handlers are written to be safe on replay.
4. **Ordering**: BullMQ does not order per key, so consumers that need order check
   `aggregate.version` against the last version they processed for that aggregate; an event
   arriving ahead of a gap is retried with backoff (bounded), then raised to monitoring. No
   global ordering is assumed.
5. **No hidden side effects between modules**: a module reacts to another module's events or
   calls its public application service; it never writes another module's tables.
6. **Versioned payloads**: `type` + `version`; additive changes keep the version; breaking
   changes publish a new version alongside the old during migration. The catalogue is machine-readable in
   `docs/contracts/events/catalog.v1.yaml` (kept equal to this table by `contracts/tools/validate.py`);
   payload JSON Schemas are generated into `docs/contracts/events/payloads.v1.json`, later the `events` package.
7. **Events carry identifiers and the minimum facts**, not full PII dumps. Consumers fetch
   details through queries under the tenant context. Events are retained per retention policy.

## 2. Envelope

```json
{
  "event_id": "uuidv7",
  "type": "booking.item.confirmed",
  "version": 1,
  "tenant_id": "uuid (always set: every event in the outbox belongs to one tenant)",
  "occurred_at": "2026-11-03T12:20:00Z",
  "recorded_at": "2026-11-03T12:20:00.120Z",
  "aggregate": { "type": "booking", "id": "uuid", "version": 7 },
  "actor": { "type": "user|ai|system|integration|automation|api_client", "id": "uuid|null",
             "requested_by": "uuid|null", "approved_by": "uuid|null" },
  "correlation_id": "uuid",
  "causation_id": "uuid|null",
  "idempotency_key": "string|null",
  "data_classification": "internal|personal|financial",
  "trace_id": "string|null",
  "payload": { }
}
```

## 3. Catalogue (v1)

| Event | Emitted when | Key payload | Main consumers |
|---|---|---|---|
| **Tenancy / identity** | | | |
| `tenancy.tenant.provisioned` / `.suspended` / `.reactivated` / `.offboarding_started` | Lifecycle transitions | tenant_id | platform, billing, integrations (pause/resume) |
| `iam.membership.invited` / `.activated` / `.suspended` / `.revoked` | Membership transitions | membership_id, kind | comm (invite), audit, ops (driver availability) |
| `iam.session.created` / `.revoked` | Login / logout / forced revoke | session_id, surface | security monitoring |
| `iam.role_assignment.changed` | Role/scope changed | membership_id | cache invalidation, audit |
| `iam.role.changed` | Role created or its permissions changed | role_id | cache invalidation, audit |
| `iam.device.enrolment_issued` | Field-device enrolment code issued | membership_id | security monitoring |
| `iam.api_client.created` / `.revoked` | API client lifecycle | api_client_id | integrations, security monitoring |
| `tenancy.setting.changed` · `tenancy.branch.created` | Configuration changes | key / branch_id | caches, audit |
| **Customer** | | | |
| `customer.customer.created` / `.merged` / `.updated` | Customer lifecycle | customer_id, merged_from | CRM timeline, search, AI memory |
| `customer.consent.granted` / `.withdrawn` | Consent change | customer_id, purpose, channel | comm (suppression) |
| `customer.organization.created` / `.terms_changed` | Organization lifecycle; B2B agreement terms changed | organization_id | finance (confirmation guards), CRM |
| `customer.traveller.created` / `.updated` | Traveller data | traveller_id | rules (passport/permit readiness), search |
| **Catalog / supply** | | | |
| `catalog.location.created` · `catalog.route.created` · `catalog.product.created` / `.updated` | Catalog master data | id | search, pricing |
| `catalog.rate.created` · `catalog.company_fee_rule.created` | Selling rates; optional company fee rule (OD-23) | id | pricing, booking (snapshot at item creation) |
| `supply.supplier.created` · `supply.supplier_rate.created` · `supply.driver.created` · `supply.vehicle.created` | Supply master data (supplier rates after four-eyes approval) | id | ops (candidates), finance (cost snapshots) |
| `supply.representative.created` · `supply.guide.created` | Field resources created | id | ops (candidates) |
| `supply.availability.changed` | Availability or block recorded | resource_type, resource_id | ops (candidates, conflicts) |
| **Sales / quote** | | | |
| `sales.lead.created` / `.qualified` / `.converted` / `.disqualified` | Lead lifecycle | lead_id, source | CRM, reporting |
| `sales.inquiry.opened` / `.won` / `.lost` | Inquiry lifecycle | inquiry_id, reason | reporting |
| `sales.offer.drafted` / `.sent` / `.accepted` / `.declined` / `.expired` | Upsell lifecycle | offer_id, booking_id, amount | booking (on accepted), reporting |
| `quote.version.approved` / `.sent` / `.accepted` / `.declined` / `.expired` | Quote lifecycle | quote_id, version | booking (on accepted), comm, reporting |
| `quote.availability_hold.requested` / `.held` / `.not_available` / `.released` / `.expired` / `.converted` | Hotel availability hold while a quote is open (`23` §8a) | hold_id, quote_version_id, supplier_id | quote, reservations, sales tasks (release on final quote) |
| **Booking** | | | |
| `booking.booking.created` | Booking created (any source) | booking_id, source_channel, integration_id | ops (jobs), CRM, comm (welcome workflow), commerce (payment intents; receivables open only at delivery if unpaid, `14` §3), AI (upsell evaluation), search |
| `booking.booking.confirmed` / `.in_service` / `.completed` / `.cancelled` / `.rejected` | Booking status | booking_id, reason | ops, finance, comm, reporting |
| `booking.booking.travellers_changed` / `.note_added` | Travellers linked/unlinked; internal note added | booking_id | ops (manifests), timeline |
| `booking.item.added` / `.confirmed` / `.declined` / `.in_service` / `.cancelled` / `.completed` / `.no_show` / `.failed` / `.outcome_corrected` | Item lifecycle (`.outcome_corrected` always emitted on an outcome change, `23` §5.0; finance recomputes recognition idempotently, one effective recognition per segment or charge — `contracts/finance/posting-rules.v1.md` §5) | booking_item_id, service_type | ops, finance, reservation |
| `booking.segment.outcome_corrected` | Outcome command changed a segment outcome | segment_id, from, to, reason | finance, ops, audit |
| `booking.segment.scheduled` / `.changed` / `.ready` / `.cancelled` | Segment created/changed (time, place, flight, pax, room) | segment_id, changed_fields | finance (on `.cancelled`: cancellation fee), ops (job update), rules, comm (change notice draft) |
| `booking.reservation.requested` / `.confirmed` / `.declined` / `.amendment_declined` / `.cancelled` | Supplier confirmation | reservation_id, supplier_id | ops, finance (payable), docs |
| `booking.price.changed` | Item price snapshot amended | booking_item_id, before/after | finance (adjustment posting), audit |
| **Operations** | | | |
| `ops.job.created` / `.updated` / `.cancelled` | Job lifecycle from segments | job_id, segment_id | dispatch board (SSE), rules |
| `ops.job.ready` / `.blocked` | Readiness changed | job_id, failing_rules | ops inbox, AI ops brief |
| `ops.job.assigned` / `.unassigned` | Assignment change | job_id, assignment_id, resource | comm (driver notification), manifest |
| `ops.job.acknowledged` / `.en_route` / `.arrived` / `.client_on_board` / `.completed` / `.no_show` / `.aborted` | Field transitions | job_id, at, device_seq | live board, comm (pickup info), finance (on completed: cost postings), CRM (follow-up), review request workflow |
| `ops.assignment.offered` / `.accepted` / `.declined` / `.expired` / `.withdrawn` | Assignment lifecycle | assignment_id, job_id, resource | dispatch board, comm, supplier portal |
| `ops.run.dispatched` / `.completed` | Vehicle run lifecycle | run_id, job_ids | manifest, finance (driver cost per run) |
| `ops.run.planned` / `.changed` / `.cancelled` | Run planned, its jobs changed, or cancelled | run_id | dispatch board, manifests |
| `ops.job_event.conflicted` | A field event arrived that conflicts with the current job state (recorded, not discarded) | job_id, job_event_id | ops inbox (issue) |
| `ops.issue.opened` / `.resolved` / `.dismissed` / `.reopened` | Issue lifecycle (finance releases held recognition on `.resolved` or `.dismissed` of an "unconfirmed service" Issue) | issue_id, subject, severity | finance (held recognition), ops inbox, management alerts |
| `ops.incident.reported` | Safety/security event | incident_id, severity | restricted alerting |
| `ops.flight.changed` | Flight status/time change detected | flight_watch_id, before/after, affected segments | ops (re-plan suggestion), comm (draft), AI |
| `pay.cash.recorded` / `.handed_over` / `.confirmed` / `.disputed` / `.written_off` / `.not_collected` | Driver cash (Commerce owns CashCollection) | cash_collection_id, amount | finance, ops (driver balance) |
| **Commerce / finance** | | | |
| `pay.payment.captured` / `.settled` / `.failed` / `.reversed` | Payment lifecycle | payment_id, method, amount, currency, booking_id | finance (posting for **non-CASH** methods; cash posts on `pay.cash.*`, `23` §7.3), booking payment status read model, comm (receipt) |
| `pay.payment_intent.opened` | Expected payment / link created | payment_intent_id, booking_id, amount | comm (payment link message draft), booking payment status |
| `pay.payment_intent.paid` / `.expired` | Intent fully paid by payments, or expired | payment_intent_id, booking_id | comm (reminder policies), booking payment status |
| `pay.refund.requested` / `.approved` / `.completed` / `.rejected` / `.failed` | Refund lifecycle | refund_id, amount | finance, comm, audit |
| `fin.entry.posted` | Journal entry posted | entry_id, source | reporting, reconciliation |
| `fin.receivable.opened` / `.settled` · `fin.payable.opened` / `.settled` | Open items | id, party, amount | reporting, reminders |
| `fin.period.closed` | Period closed | period_id | reporting snapshots |
| `fin.settlement.approved` / `.executed` / `.reversed` | Settlement lifecycle | settlement_id, amount | finance (postings), reporting |
| `fin.reconciliation.completed` · `fin.credit_note.issued` | Daily reconciliation finished (mismatches open `RECONCILIATION_MISMATCH` issues); credit note posted (four-eyes) | id, counts / booking_id, amount | finance inbox, reporting |
| **Communication / documents** | | | |
| `comm.message.drafted` / `.approved` / `.queued` / `.sent` / `.delivered` / `.read` / `.failed` | Outbound lifecycle | message_id, channel, template_version | timeline, monitoring |
| `comm.message.received` | Inbound message | message_id, conversation_id | intake (if booking-like), CRM, AI support |
| `doc.document.generated` | Voucher/invoice/etc. rendered | document_id, kind, subject | comm (attach), portal |
| `doc.file.uploaded` · `comm.trip_link.issued` | Upload completed (scanned); single-use My Trip link sent by template | file_id / booking_id, message_id | intake, audit |
| **Integration / intake** | | | |
| `integ.external_record.received` / `.changed` / `.orphaned` | Provider object received/changed/removed | external_record_id, provider, type | intake |
| `integ.external_record.conflict` | Provider change collides with Travel-OS-owned data | external_record_id, fields | review queue |
| `integ.integration.degraded` / `.recovered` / `.paused` | Connector health | integration_id, error | management alert, ops banner |
| `integ.integration.connected` / `.disconnected` | Connector connected after a credential check / disconnected (credentials revoked) | integration_id | monitoring, sync scheduler |
| `integ.integration.created` | Connector instance configured (approved connector contract only) | integration_id, provider | monitoring |
| `intake.item.received` / `.proposed` / `.needs_review` / `.committed` / `.rejected` / `.duplicate_detected` / `.failed` | Intake pipeline | intake_item_id, intent, confidence, booking_id | review queue, booking |
| **Rules / automation / AI** | | | |
| `rules.violation.raised` / `.cleared` | Rule result changed for a subject | subject, rule_id, effect | ops inbox, risk queue |
| `rules.violation.overridden` · `rules.rule.published` | Human override of a blocking rule (permission + reason); new rule version | subject, rule_id | ops inbox, audit |
| `wf.automation.executed` / `.failed` | Automation run | policy_id, action, result | audit, monitoring |
| `wf.automation.activated` / `.paused` | AutomationPolicy approved / paused | policy_id | workflow runner, audit |
| `wf.approval_request.requested` / `.executed` / `.rejected` / `.expired` / `.cancelled` / `.stale` | Human four-eyes request lifecycle (`23` §15a) | approval_request_id, action_name | approval inbox, audit |
| `ai.action.proposed` / `.invalid` / `.pending_approval` / `.approved` / `.rejected` / `.executed` / `.failed` / `.expired` / `.stale` | AI action lifecycle | ai_action_id, risk_class, action_name, requested_by, approved_by | approval inbox, audit, AI metrics, security monitoring (`.invalid`) |
| `ai.settings.changed` | Kill switch / draft-only mode changed | scope, enabled | AI runtime, audit |
| **Scheduled (time) events** | | | |
| `time.segment.due_in` (`T-48h`, `T-24h`, `T-2h`, configurable) | Scheduler for upcoming segments | segment_id, offset | rules (room number before departure), comm (reminders), ops brief |
| `time.day.opened` (per tenant **branch**, local midnight in the branch's time zone) | Daily rollover | tenant_id, branch_id, local_date | daily operations brief, manifests |

## 4. Reference workflows (event → reaction)

| Trigger | Reactions (each an idempotent consumer, each producing its own events) |
|---|---|
| `booking.booking.created` | create jobs for executable segments → evaluate readiness rules → link/create customer timeline entry → create payment intents → (policy) draft welcome message → AI upsell evaluation (proposal only) |
| `ops.flight.changed` | find affected segments/jobs → raise risk → open issue if pickup window broken → AI proposes new pickup time + driver re-plan + customer message draft (approval required) |
| `time.segment.due_in(T-24h)` for departures | rule "room number required" → if missing: issue + message draft requesting room number (auto-send only if an AutomationPolicy covers it) |
| `ops.job.assigned` | notify driver (push/WhatsApp per policy) → regenerate manifest → (policy) customer pickup confirmation draft |
| `ops.job.completed` | post driver/supplier cost accruals → close segment → booking status derivation → follow-up task / review request (policy) |
| `pay.payment.captured` (non-CASH methods) | post journal entry (bank/provider clearing ↔ deposits/receivable) → recompute booking payment status → receipt document → receipt message (policy) |

## 5. Live updates (SSE) carry no data

Events fanned out to browsers are **invalidation notices only**: `{type, aggregate type, id,
version}`. The client re-fetches the record or view through the normal authorized query, so
scope filters and field masks apply. A notice is only sent to sessions of the same tenant;
nothing about amounts, prices or personal data travels over the live channel.

