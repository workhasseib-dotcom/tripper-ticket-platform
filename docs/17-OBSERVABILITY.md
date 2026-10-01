# 17 — Observability Model

Status: PROPOSED (ADR-0018).

## 1. Signals

| Signal | Implementation | Rules |
|---|---|---|
| Traces | OpenTelemetry SDK in api/worker/web server; trace context propagated through HTTP, outbox events (`trace_id` in envelope), jobs and connector calls | One trace from webhook receipt → intake → booking → job → message |
| Logs | Structured JSON; fields: timestamp, level, service, trace_id, span_id, request_id, tenant_id (opaque id), actor type, event/command name, outcome, duration | **No PII or secrets in log lines** (ids only); redaction middleware; payloads referenced by id |
| Metrics | OTel metrics: RED per endpoint/command, queue depth/latency per consumer, outbox lag, DB pool usage, connector success/error/latency/rate-limit usage, AI tokens/cost/latency, message delivery rates | Tenant as a label only where cardinality allows (aggregates otherwise) |
| Errors | Error tracking with release + trace link, PII scrubbing | Grouped by command/action |
| Audit events | `audit.audit_event` (business audit, not logs) | Separate retention and access |

## 2. Business-level monitoring (what management sees)

- **Integration health board**: per connector — status, last success, last error, records
  today vs expected, retry backlog. Alert when a connector is silent beyond its expected
  interval (e.g. no TripperTicket records for N hours during business hours) or error rate
  exceeds a threshold.
- **Operations health**: jobs at risk, unassigned within cut-off, unacknowledged assignments,
  flight changes unhandled, messages failed for critical templates.
- **Finance health**: reconciliation mismatches, cash-in-transit ageing, failed refunds.
- **AI monitoring** (`09` §8): cost vs budget, grounding violations, approval/rejection rates,
  automation executions, provider errors.

## 3. SLOs (proposed starting targets, OQ-OPS-1)

| SLO | Target |
|---|---|
| Console and API availability (24/7 — arrivals and departures run around the clock; monthly) | 99.9% |
| Field app command success (excluding client offline) | 99.9% |
| Webhook intake: receipt → ExternalRecord stored | p95 < 5 s |
| Booking event → job visible on board | p95 < 30 s |
| Outbox lag | p95 < 10 s |
| Critical message dispatch after approval | p95 < 60 s |

Each SLO has an alert on burn rate and a runbook (`docs/runbooks/`, created with the skeleton).

## 4. Job monitoring

Queue dashboards: depth, age of oldest job, retries, dead-letter counts per queue and tenant;
dead-lettered jobs are visible to platform ops with a replay action (idempotent by design).
Scheduled triggers report last run and next run; a missed schedule alerts.
