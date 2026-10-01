# API and contract conventions (v1)

Status: **DRAFT v1 (revision 2, after independent security and consistency reviews) — for owner review.** Normative for every HTTP operation, schema, action and
event in `docs/contracts/`. "MUST" statements become contract tests in P0 skeleton / P1.

## 1. Surfaces and base paths

One `api` deployable serves five surfaces. A session is bound to exactly one surface
(`iam.session.surface`); a request whose session surface differs from the path surface is
answered `404` (never `403`, so the endpoint's existence is not confirmed).

| Surface | Base path | Principal | Credential |
|---|---|---|---|
| Auth (pre-tenant) | `/auth/v1` | anonymous / authenticated user before tenant selection | session cookie set by these endpoints |
| Staff console | `/console/v1` | staff membership | HttpOnly cookie `__Host-tos_console` + CSRF header |
| Field app | `/field/v1` | field membership (driver, rep, guide) on an enrolled device | HttpOnly cookie `__Host-tos_field` + CSRF header |
| Portal | `/portal/v1` | customer (magic link / account) or supplier user | HttpOnly cookie `__Host-tos_portal` + CSRF header |
| Partner / integration API | `/partner/v1` | API client bound to one tenant and one integration | `Authorization: Bearer <api key>` (no cookies) |
| Inbound webhooks | `/hooks/v1/{public_endpoint_id}` | a provider | provider signature (per connector contract) |

Front-end origins (`app.`, `field.`, `portal.` on the OD-20 domain) reach the API through a
same-origin proxy path, so each surface's cookie stays first-party to its own origin.
CSRF: a state-changing request on a cookie surface MUST carry `X-CSRF-Token` equal to the
session's CSRF secret **and** an `Origin` header of that surface's own origin; the partner surface
uses bearer credentials and no cookies.

**Auth surface rules.** Before a tenant is chosen the user holds a pre-tenant session cookie
`__Host-tos_auth` (`Secure`, `HttpOnly`, `SameSite=Strict`, short TTL) used only by
`/auth/v1/memberships`, `/auth/v1/sessions` and `/auth/v1/invitations/accept-existing`; every
`/auth/v1` POST checks `Origin`. The session id **rotates** after MFA and on session creation.
`/auth/v1/sessions` refuses a membership whose kind does not match the requested surface. Magic
links are **single use**, short-lived, purpose-bound, hashed at rest and redeemed through a
confirm step (`16` §2); a new device needs a new link. Field-device enrolment codes are one-time,
≥ 128-bit (26 base32 characters), short-lived and attempt-capped. An invitation sets a password
only for a new user; an existing user accepts after logging in. Login answers identically for
unknown e-mail and wrong password.

## 2. Tenant context

- The tenant is **never** an input. No path, query or body field named `tenant_id` exists on the
  console, field, portal or partner surfaces (checked by `tools/validate.py`). The tenant comes
  from the session (or the API client); the infrastructure sets `app.tenant_id` with
  `SET LOCAL` per transaction (`05` §2).
- A record of another tenant, or outside the principal's scope, is answered `404` exactly like a
  missing record (IDOR suite, `06` §7).
- **Every identifier in a request** (path, query or body — e.g. `customer_id`, `supplier_id`,
  `contact_point_id`, `file_id`, `payment_intent_id`, `subject`) is resolved under the principal's
  scope before use; an unresolvable id answers `404`. An action's `scope` names the record whose
  scope decides (`actions/registry.v1.yaml`); records named in the path are always the scope
  record, never "tenant from session".
- Platform administration (tenant lifecycle, no tenant data) is a separate surface defined with
  the platform module; it is out of contracts v1.

## 3. Reads and writes

- **Reads** are `GET` on resources and collections. They never change state, except writing an
  access-log row for sensitive classes (`16` §3).
- **Writes are typed commands** (`02` §3, `09` §1). Every write operation is generated from one
  entry of `actions/registry.v1.yaml` and carries `x-action: <name>`:
  - create: `POST /<collection>`
  - command on a record: `POST /<collection>/{id}/<verb>` (e.g. `POST /booking-items/{booking_item_id}/cancel`)
  - there are **no** `PUT`, `PATCH` or `DELETE` operations; amendments are named commands so that
    each change has its own permission, risk class, audit template and events.
  - a request that carries a `readOnly` property (e.g. a derived status or `customer_segment`)
    is refused with `400 unknown_field`; derived facts are always computed by the server.
- One command = one database transaction: state change + audit row + outbox events (`07` §1).

## 4. Idempotency (MUST on every command)

- Header `Idempotency-Key`: 1–200 printable ASCII characters; clients SHOULD send a UUIDv7.
- Uniqueness scope: `(tenant, principal, action, key)` (`idempotency_key` table, `04` §3).
- Same key + same request hash (method, path, canonical JSON body) → the stored response is
  replayed with header `Idempotent-Replayed: true`, nothing executes again.
- Same key + different request hash → `409` with problem code `idempotency_key_reused`.
- Retention: at least 24 hours; **at least 30 days for money actions** (`actions/registry`
  `money: true`) and for partner/webhook writes.
- Field-app events are idempotent by `(tenant, membership, device, device_seq)` (`12` §5), where the
  device comes from the enrolled field session, never from the request body.
- **Secret-bearing responses** (actions with `secret_output`, e.g. a new API key or an enrolment
  code) are never stored for replay: a replay answers `409 idempotency_key_reused` without the
  secret, and the client issues a new request.

## 5. Optimistic concurrency

- Every aggregate read returns `ETag: "<aggregate version>"` (integer row version).
- A command on an existing aggregate MUST send `If-Match` with that version unless the action
  declares `concurrency: device_seq` (field events are facts and are recorded even when they
  conflict, `12` §5) or `concurrency: none` (append-only creations).
- Version mismatch → `412` with problem code `version_conflict` and the current version in
  `current_version`; the client re-reads and decides. Missing `If-Match` where required → `428`.

## 6. Errors — RFC 9457 `application/problem+json`

```json
{
  "type": "urn:travel-os:problem:rule_blocked",
  "title": "Blocked by a readiness rule",
  "status": 422,
  "code": "rule_blocked",
  "detail": "Departure transfer requires a room number before dispatch.",
  "request_id": "0192…",
  "errors": [{ "path": "/segments/0/room_number", "code": "required" }],
  "rule_violations": [{ "rule_id": "…", "rule_version": 3, "effect": "BLOCK", "message_key": "rules.room_number_required" }]
}
```

| Status | Codes (closed list, extended only by contract change) |
|---|---|
| 400 | `malformed_request`, `non_integer_minor_units`, `unknown_field` |
| 401 | `unauthenticated`, `session_expired` |
| 403 | `forbidden`, `step_up_required` (re-authenticate, then retry), `four_eyes_required` (approver must differ from requester), `surface_not_allowed` is **never** used (→ 404) |
| 404 | `not_found` (missing, other tenant, or out of scope — indistinguishable) |
| 409 | `invalid_transition` (state machine), `idempotency_key_reused`, `charges_changed` (cancellation/no-show charges differ from the ones the user accepted), `duplicate` |
| 412 / 428 | `version_conflict` / `if_match_required` |
| 413 | `payload_too_large` |
| 422 | `validation_failed`, `rule_blocked`, `guard_failed` (e.g. B2C stay not paid in full), `refund_cap_exceeded`, `period_closed`, `currency_not_allowed` |
| 429 | `rate_limited` (with `Retry-After`) |
| 500 / 503 | `internal_error` / `unavailable` — never with stack traces, SQL, secrets or another tenant's data |

`detail` texts are localized from `message_key` via `Accept-Language`; codes are stable.

### 6a. Reason codes
Commands that need a reason take free text `reason` (kept in the audit record) and an optional
`reason_code` (`^[a-z0-9_]{1,60}$`, from a per-tenant list in settings, default `unspecified`).
Events carry only `reason_code` — never free text, which may contain personal data.

## 7. Money

- JSON: `{ "amount_minor": 12345, "currency": "EUR" }`. `amount_minor` is a JSON integer in the
  currency's minor unit (ISO 4217 exponent: EUR/USD/GBP/EGP = 2). Database: `bigint`.
- **Non-integer minor units are rejected (MUST).** The API checks the **lexical** form of every
  `*_minor` value before conversion: `12.5`, `12.0`, `1e3`, `"123"` and values outside
  `[-9007199254740991, 9007199254740991]` are refused with `400 non_integer_minor_units`
  (a JSON parser alone would accept `12.0` as an integer). Contract test vectors:
  `tools/vectors/money-lexical.json`.
- `currency` is `^[A-Z]{3}$` **and** must be in the tenant's allowed currency list
  (`422 currency_not_allowed`).
- No floats anywhere in money; FX rates are decimal strings (`"53.0000000000"`, `numeric(20,10)`).
- Rounding (conversion and allocation) is defined once in `finance/posting-rules.v1.md` §2.

## 8. Time

- Instants: RFC 3339 with offset (`2026-11-03T12:20:00Z`), stored `timestamptz`.
- **Travel facts are local** (`02` §5 rule 6, ADR-0020): `{ "local_date": "2026-11-03",
  "local_time": "14:20", "tz": "Africa/Cairo" }` (+ `local_end_date` for spans). The API never
  accepts an instant for a pickup, flight or stay; it returns a derived read-only `starts_at`.
- `tz` is an IANA zone name; the server validates it against its tzdata.

## 9. Identifiers and references

- `id` fields are UUIDv7, lower-case, generated by the server — except client command ids on the
  field app (`client_event_id`, UUIDv7 generated on the device). Ids are not secrets (`16` §2).
- Human references (`TH-2026-004512`) are per-tenant sequences, read-only.

## 10. Collections

- Cursor pagination: `?limit=` (1–200, default 50) and `?cursor=` (opaque). Response:
  `{ "data": [...], "next_cursor": "…" | null }`. No total counts on large collections.
- Filters and sort keys come from per-query allow-lists (`api/queries.v1.yaml`); unknown
  parameters → `400 unknown_field`.
- List results are tenant-scoped by RLS and scope-filtered by the policy engine (`06` §4).

## 11. Field masks and `can`

- A field the principal may not see is **omitted** (not `null`), and its JSON pointer is listed in
  `meta.masked` so the UI can render "hidden". Mask rules are schema pointers in
  `actions/permissions.v1.yaml` (`masks`), checked to resolve by `tools/validate.py`.
- Masks apply equally to **history and payload documents**: `BookingChange.before/after`,
  `AuditEvent.before/after`, `AiAction.payload` and `ApprovalRequest.payload` omit masked field
  paths for principals without the key (cost and margin never leak through history or the
  approval inbox).
- Records carry `can: { "<action name>": true|false }` computed server-side for rendering only.
  The UI never decides permissions (`06` §4).

## 12. Live updates (SSE)

`GET /console/v1/stream` and `GET /field/v1/stream` (`text/event-stream`, `Last-Event-ID`
supported). Every message is an invalidation notice only:
`{ "type": "booking.item.confirmed", "aggregate_type": "booking", "id": "…", "version": 7 }` —
no amounts, prices or personal data; same-tenant and same-surface sessions only, and only for
aggregates the session can read under its scope (incident notices only with
`ops.incidents.view`); field streams only carry notices for jobs the driver can see (`07` §5).

## 13. Webhooks

- **Inbound** (`/hooks/v1/{public_endpoint_id}`): body limit per integration (default 1 MiB,
  `413` above), per-endpoint rate limit. Signature and timestamp (window ±5 minutes) are verified
  **in memory before anything is stored**; only verified bodies are persisted (encrypted), rejected
  deliveries are logged as metadata only (`10` §5). Deduplication uses the provider event id, or
  the body hash when the provider sends none. During secret rotation both secrets are accepted for
  at most 7 days. Responses: `202` (accepted, including duplicates); `401` with an empty body for
  an unknown endpoint, a disabled endpoint, a bad signature or a stale timestamp — identical, so
  endpoint existence is not revealed.
- **Outbound** (Travel OS → tenant systems, `10` §8): `POST` JSON with headers
  `TravelOS-Event-Id`, `TravelOS-Event-Type`, `TravelOS-Signature: t=<unix>,v1=<hex HMAC-SHA256 of
  "<t>.<raw body>">`; receivers reject `t` older than 5 minutes; at-least-once with retries;
  dual-secret overlap on rotation. Body = the public projection of the event (no internal
  fields). Subscriptions per event type; delivered only for the subscriber's tenant.

## 13a. Channels and source kinds

`Booking.source_channel` (where the booking came from) and `IntakeItem.source_kind` (how the input
arrived) are different facts: `manual` ↔ staff entry; `website`/`provider` ↔ `provider` (signed
webhook or pull); `partner_api` ↔ `api`; `email`/`whatsapp` ↔ the same; `import` ↔ `upload`;
`quote` ↔ quote acceptance (no intake item); `portal` ↔ portal booking (P15).

## 14. Versioning and change control

- Path version `v1`. Additive changes (new optional field, new endpoint, new enum value on an
  **output** enum documented as open) stay in v1. Anything else is breaking: a new version runs
  alongside the old until clients migrate.
- Events: `type` + `version` (`07` §1 rule 6); payload schemas are versioned files.
- CI (P0 skeleton) runs an OpenAPI diff and fails a breaking change without a version bump
  (`19` §3).
- Contract changes after v1 approval are made by PR with a note in `DECISIONS.md`.

## 15. Rate limits

Per IP, per user, per tenant and per integration (`16` §3); responses carry `RateLimit-Limit`,
`RateLimit-Remaining`, `RateLimit-Reset`; `429` with `Retry-After`. Stricter on `/auth/v1`, magic
links, public forms and AI endpoints. Numeric limits are configuration, set in P1.

## 16. Authorization rules (normative, `06`)

### 16.1 No escalation
A principal may grant, assign or invite only `(permission, scope, scope_ref)` pairs it holds
itself with an equal or wider scope (GLOBAL ⊇ BRANCH ⊇ TEAM ⊇ OWN; ASSIGNED is never wider), and
may change a role only if it holds every permission of the result for every scope the role is
assigned with. Owner and system-template roles are granted or changed only by an owner; the owner
role never loses a permission and the last active owner can be neither suspended, revoked nor
stripped. Suspending, reactivating or revoking another member, or removing their roles, requires
that the actor's grants cover the target's grants.

### 16.2 Approvals
- `@target` (approval actions): the approver must hold the target action's own permission **and
  scope** at execution time and, when the target is four-eyes, its `approve_permission`; the
  target's `step_up` and `additional_permissions` apply to the approver.
- Four-eyes: approver ≠ requester. For an AI proposal the requester is `requested_by`; an approver
  who **edits** the payload of a four-eyes target becomes its requester, so the edit becomes a new
  ApprovalRequest for someone else. Edits never change record identifiers.
- Actions that are themselves the approval step (`pay.approve_refund`, `fin.approve_settlement`)
  carry an `approver_rule` instead of `four_eyes` (no second approval).
- `@requester`: only the requester (withdrawing an approval request).

### 16.3 Automation policies
Only actions with `automatable: true` (listed with a reason in `automatable_review`) can be
automated; never money movements, cancellations, four-eyes or CRITICAL actions (OD-21(e)). A
policy may fix only the action's `policy_params`; recipients and records always come from the
trigger record. Approval of a policy is four-eyes (approver ≠ creator) and the approver must hold
the action's own permission. Every automatable action declares its `policy_params` (possibly
empty). Policies and AI proposals are separate paths: a policy runs only from its own trigger
event, and an AI proposal of a MEDIUM or HIGH action always waits for a human approval — a policy
never executes it.

### 16.4 Risk escalation
`risk_escalation` raises an action to CRITICAL above a tenant threshold (e.g. refunds, payment
intents, settlements above `money.critical_threshold`): CRITICAL is never proposed by the AI and
always needs step-up (`09` §2, OD-21(d)).
