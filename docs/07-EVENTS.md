# 07 — Event Architecture and Catalogue

Status: PROPOSED (ADR-0006, ADR-0028).

## 1. Principles

1. **Domain events are facts that already happened**, named `<context>.<aggregate>.<past_verb>`
   in lower case (e.g. `booking.item.confirmed`). Commands (requests) are not events.
2. **Transactional outbox**: the event row is written in the same transaction as the state
   change and the audit record. A relay in `worker` publishes committed events to consumers
   (BullMQ queues per consumer group). No dual writes, no "publish then commit".
3. **At-least-once delivery, idempotent consumers**: each consumer records processed
   `event_id`s (`outbox.inbox_dedup`); handlers are written to be safe on replay.
4. **Ordering**: guaranteed per aggregate (events carry `aggregate_version`; consumers that
   need order process per aggregate key); no global ordering is assumed.
5. **No hidden side effects between modules**: a module reacts to another module's events or
   calls its public application service; it never writes another module's tables.
6. **Versioned payloads**: `type` + `version`; additive changes keep the version; breaking
   changes publish a new version alongside the old during migration. JSON Schemas live in
   `docs/contracts/events/` (draft) and later in the `events` package.
7. **Events carry identifiers and the minimum facts**, not full PII dumps. Consumers fetch
   details through queries under the tenant context. Events are retained per retention policy.

## 2. Envelope

```json
{
  "event_id": "uuidv7",
  "type": "booking.item.confirmed",
  "version": 1,
  "tenant_id": "uuid",
  "occurred_at": "2026-11-03T12:20:00Z",
  "recorded_at": "2026-11-03T12:20:00.120Z",
  "aggregate": { "type": "booking", "id": "uuid", "version": 7 },
  "actor": { "type": "user|ai|system|integration|automation", "id": "uuid", "on_behalf_of": "uuid|null" },
  "correlation_id": "uuid",
  "causation_id": "uuid|null",
  "idempotency_key": "string|null",
  "data_classification": "internal|personal|financial",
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
| **Customer** | | | |
| `customer.customer.created` / `.merged` / `.updated` | Customer lifecycle | customer_id, merged_from | CRM timeline, search, AI memory |
| `customer.consent.granted` / `.withdrawn` | Consent change | customer_id, purpose, channel | comm (suppression) |
| **Sales / quote** | | | |
| `sales.lead.created` / `.qualified` / `.converted` / `.disqualified` | Lead lifecycle | lead_id, source | CRM, reporting |
| `sales.inquiry.opened` / `.won` / `.lost` | Inquiry lifecycle | inquiry_id, reason | reporting |
| `sales.offer.proposed` / `.sent` / `.accepted` / `.declined` | Upsell lifecycle | offer_id, booking_id, amount | booking (on accepted), reporting |
| `quote.version.approved` / `.sent` / `.accepted` / `.declined` / `.expired` | Quote lifecycle | quote_id, version | booking (on accepted), comm, reporting |
| **Booking** | | | |
| `booking.booking.created` | Booking created (any source) | booking_id, source_channel, integration_id | ops (jobs), CRM, comm (welcome workflow), finance (receivable), AI (upsell evaluation), search |
| `booking.booking.confirmed` / `.in_service` / `.completed` / `.cancelled` / `.rejected` | Booking status | booking_id, reason | ops, finance, comm, reporting |
| `booking.item.added` / `.confirmed` / `.declined` / `.cancelled` / `.completed` / `.no_show` | Item lifecycle | booking_item_id, service_type | ops, finance, reservation |
| `booking.segment.scheduled` / `.changed` / `.ready` / `.cancelled` | Segment created/changed (time, place, flight, pax, room) | segment_id, changed_fields | ops (job update), rules, comm (change notice draft) |
| `booking.reservation.requested` / `.confirmed` / `.declined` / `.cancelled` | Supplier confirmation | reservation_id, supplier_id | ops, finance (payable), docs |
| `booking.price.changed` | Item price snapshot amended | booking_item_id, before/after | finance (adjustment posting), audit |
| **Operations** | | | |
| `ops.job.created` / `.updated` / `.cancelled` | Job lifecycle from segments | job_id, segment_id | dispatch board (SSE), rules |
| `ops.job.ready` / `.blocked` | Readiness changed | job_id, failing_rules | ops inbox, AI ops brief |
| `ops.job.assigned` / `.unassigned` | Assignment change | job_id, assignment_id, resource | comm (driver notification), manifest |
| `ops.job.acknowledged` / `.en_route` / `.arrived` / `.client_on_board` / `.completed` / `.no_show` | Field transitions | job_id, at | live board, comm (pickup info), finance (on completed: cost postings), CRM (follow-up), review request workflow |
| `ops.issue.opened` / `.resolved` / `.reopened` | Issue lifecycle | issue_id, subject, severity | ops inbox, management alerts |
| `ops.incident.reported` | Safety/security event | incident_id, severity | restricted alerting |
| `ops.flight.changed` | Flight status/time change detected | flight_watch_id, before/after, affected segments | ops (re-plan suggestion), comm (draft), AI |
| `ops.cash.recorded` / `.handed_over` / `.confirmed` / `.disputed` | Driver cash | cash_collection_id, amount | finance |
| **Commerce / finance** | | | |
| `pay.payment.captured` / `.settled` / `.failed` / `.reversed` | Payment lifecycle | payment_id, amount, currency, booking_id | finance (posting), booking payment status read model, comm (receipt) |
| `pay.refund.requested` / `.approved` / `.completed` / `.rejected` / `.failed` | Refund lifecycle | refund_id, amount | finance, comm, audit |
| `fin.entry.posted` | Journal entry posted | entry_id, source | reporting, reconciliation |
| `fin.receivable.opened` / `.settled` · `fin.payable.opened` / `.settled` | Open items | id, party, amount | reporting, reminders |
| `fin.period.closed` | Period closed | period_id | reporting snapshots |
| `fx.rate.published` | New reference rate | pair, rate, source, as_of | quotes, reporting |
| **Communication / documents** | | | |
| `comm.message.drafted` / `.approved` / `.queued` / `.sent` / `.delivered` / `.read` / `.failed` | Outbound lifecycle | message_id, channel, template_version | timeline, monitoring |
| `comm.message.received` | Inbound message | message_id, conversation_id | intake (if booking-like), CRM, AI support |
| `doc.document.generated` | Voucher/invoice/etc. rendered | document_id, kind, subject | comm (attach), portal |
| **Integration / intake** | | | |
| `integ.external_record.received` / `.changed` / `.orphaned` | Provider object received/changed/removed | external_record_id, provider, type | intake |
| `integ.external_record.conflict` | Provider change collides with Travel-OS-owned data | external_record_id, fields | review queue |
| `integ.integration.degraded` / `.recovered` / `.paused` | Connector health | integration_id, error | management alert, ops banner |
| `intake.item.received` / `.proposed` / `.needs_review` / `.committed` / `.rejected` / `.duplicate_detected` | Intake pipeline | intake_item_id, confidence, booking_id | review queue, booking |
| **Rules / automation / AI** | | | |
| `rules.violation.raised` / `.cleared` | Rule result changed for a subject | subject, rule_id, effect | ops inbox, risk queue |
| `wf.automation.executed` / `.failed` | Automation run | policy_id, action, result | audit, monitoring |
| `ai.action.proposed` / `.approved` / `.rejected` / `.executed` / `.failed` / `.expired` | AI action lifecycle | ai_action_id, risk_class, action_name | approval inbox, audit, AI metrics |
| **Scheduled (time) events** | | | |
| `time.segment.due_in` (`T-48h`, `T-24h`, `T-2h`, configurable) | Scheduler for upcoming segments | segment_id, offset | rules (room number before departure), comm (reminders), ops brief |
| `time.day.opened` (per tenant, local midnight) | Daily rollover | tenant_id, local_date | daily operations brief, manifests |

## 4. Reference workflows (event → reaction)

| Trigger | Reactions (each an idempotent consumer, each producing its own events) |
|---|---|
| `booking.booking.created` | create jobs for executable segments → evaluate readiness rules → link/create customer timeline entry → open receivable → (policy) draft welcome message → AI upsell evaluation (proposal only) |
| `ops.flight.changed` | find affected segments/jobs → raise risk → open issue if pickup window broken → AI proposes new pickup time + driver re-plan + customer message draft (approval required) |
| `time.segment.due_in(T-24h)` for departures | rule "room number required" → if missing: issue + message draft requesting room number (auto-send only if an AutomationPolicy covers it) |
| `ops.job.assigned` | notify driver (push/WhatsApp per policy) → regenerate manifest → (policy) customer pickup confirmation draft |
| `ops.job.completed` | post driver/supplier cost accruals → close segment → booking status derivation → follow-up task / review request (policy) |
| `pay.payment.captured` | post journal entry (cash/bank ↔ receivable) → recompute booking payment status → receipt document → receipt message (policy) |
