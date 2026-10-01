# 23 — State Machines (canonical status vocabulary)

Status: PROPOSED. **This file is the only place where status values are defined.** Every
status column holds exactly these UPPER_CASE values (CHECK constraint); transitions are enforced
in the domain layer, and for money/audit-critical aggregates also by a database guard trigger.
A transition not listed is refused.

**Events:** every transition emits the generic event `<context>.<aggregate>.status_changed`
(payload: `from`, `to`, `reason`, `actor`). Transitions with business meaning additionally emit
the named events listed in `07-EVENTS.md` (e.g. `booking.item.confirmed`). Consumers that only
need lifecycle tracking subscribe to `status_changed`; the catalogue is therefore complete by
construction.

## 0. Deviations from the mission's draft statuses (owner approval: OD-21)

1. **Inquiry and quote are not booking states.** Mixing pre-sale and sold states in one column
   makes "how many bookings?" ambiguous and lets operations see things nobody bought. Inquiry
   and Quote have their own lifecycles (§3, §4); a Booking exists from the moment something is
   sold or received from a source.
2. **Payment status mixes two things.** `PARTIAL` and `REFUNDED` describe a *booking's* paid
   position, not one payment. Split into each Payment/Refund transaction's state (§7.1, §7.2)
   and a **derived** booking payment status (§7.4) computed from ledger postings.
3. **`ISSUE` is not an operation state.** An issue can arise in any state and must not erase
   where the job actually is; Issues are separate aggregates (§13) and the job carries a
   computed `risk_level`.

## 1. Tenant
`PROVISIONING → ACTIVE ⇄ SUSPENDED → OFFBOARDING → CLOSED` (`ACTIVE → OFFBOARDING` allowed).
- `SUSPENDED`: logins refused, integrations paused, data retained. `CLOSED` is terminal.

## 2. Membership
`INVITED → ACTIVE ⇄ SUSPENDED → REVOKED` (`INVITED → REVOKED` allowed; `REVOKED` terminal).
Only the invitee accepts an invitation; nobody changes their own membership status.

## 3. Lead, Inquiry, Task
- Lead: `NEW → CONTACTED → QUALIFIED → CONVERTED` · `NEW|CONTACTED|QUALIFIED → DISQUALIFIED`.
- Inquiry: `OPEN → QUOTING → QUOTED → WON | LOST | EXPIRED` · `OPEN|QUOTING → LOST` (`WON` when a
  quote is accepted or a booking is created from it).
- Task / follow-up: `OPEN → IN_PROGRESS → DONE` · `OPEN|IN_PROGRESS → CANCELLED`.
- Opportunity (stage): `QUALIFYING → PROPOSAL → NEGOTIATION → WON | LOST` · `QUALIFYING|PROPOSAL|NEGOTIATION → LOST`.

## 4. Quote (per version)
`DRAFT → PENDING_APPROVAL → APPROVED → SENT → ACCEPTED | DECLINED | EXPIRED` ·
`DRAFT → SENT` only when tenant policy says the version needs no approval ·
`DRAFT|PENDING_APPROVAL|APPROVED|SENT → SUPERSEDED` (a new version replaces it) ·
`PENDING_APPROVAL → DRAFT` (returned for changes).
`ACCEPTED` creates the Booking (items, segments) in one command — no re-entry.

## 5. Booking, BookingItem, ServiceSegment

### 5.1 ServiceSegment (the executable unit's commercial view)
```
SCHEDULED ⇄ READY            (READY → SCHEDULED when a blocking rule starts failing again)
SCHEDULED|READY → IN_PROGRESS → DONE | NO_SHOW | FAILED
SCHEDULED|READY → CANCELLED
IN_PROGRESS → CANCELLED      (late cancellation; reason required; fee policy applies)
```
- `READY` = all blocking readiness rules pass (room number, flight, permit, pax, pickup point).
- Segments of kinds that **require a job** (transfers, tours with a guide/driver, rep services)
  derive their state from their OperationJob(s) (§6.3) and are never set by hand.
- Segments of kinds that **require no job** (e.g. a hotel stay without rep service) are moved by
  the scheduler: `IN_PROGRESS` at the start of their local start date, `DONE` at the end of
  their local end date — unless cancelled or an Issue marks them `FAILED` / `NO_SHOW` (a human
  action with reason).

### 5.2 BookingItem
```
REQUESTED → ON_REQUEST → CONFIRMED         (ON_REQUEST = waiting for supplier confirmation, §8)
REQUESTED → CONFIRMED                       (own fulfilment, no supplier confirmation needed)
ON_REQUEST → DECLINED                       (supplier cannot fulfil)
CONFIRMED → IN_SERVICE                      (first segment IN_PROGRESS)
REQUESTED|ON_REQUEST|CONFIRMED → CANCELLED
IN_SERVICE → CANCELLED                      (late cancellation; only if no segment is DONE)
CONFIRMED|IN_SERVICE → COMPLETED | NO_SHOW | FAILED   (by the outcome rule below)
```
**Outcome rule** (applied when every non-cancelled segment is terminal):
`COMPLETED` if at least one segment is `DONE` (other legs' `NO_SHOW`/`FAILED` stay visible on the
segments, and a `FAILED` leg opens an Issue); otherwise `NO_SHOW` if every non-cancelled segment is
`NO_SHOW`; otherwise `FAILED` (no leg delivered, at least one failed — an Issue is opened).
Terminal: `COMPLETED`, `NO_SHOW`, `FAILED`, `CANCELLED`, `DECLINED`.

**Package items** (`service_type = package`, `03` §3.5) have no segments of their own; their state
is derived from their child items with the same function as the booking (§5.3), mapped
`PENDING → REQUESTED`, `CONFIRMED → CONFIRMED`, `IN_SERVICE → IN_SERVICE`, `COMPLETED → COMPLETED`,
`CANCELLED → CANCELLED`.

### 5.3 Booking (a pure function of its items)
"Active items" = items not in `CANCELLED` or `DECLINED`; "terminal" = `COMPLETED`, `NO_SHOW`,
`FAILED`. The booking status is computed with this precedence:

1. `REJECTED` — set only by the explicit reject command (duplicate/invalid; allowed while nothing
   was executed; it cancels all items) and then final;
2. no active items → `CANCELLED`;
3. every active item terminal → `COMPLETED`;
4. any active item `IN_SERVICE`, **or** a mix of terminal and non-terminal active items → `IN_SERVICE`;
5. every active item `CONFIRMED` → `CONFIRMED`;
6. otherwise → `PENDING`.

Allowed edges (exactly those the function can produce):
`PENDING → CONFIRMED | IN_SERVICE | CANCELLED | REJECTED` ·
`CONFIRMED → PENDING` (a new item added on request) `| IN_SERVICE | COMPLETED | CANCELLED` ·
`IN_SERVICE → COMPLETED | CANCELLED` (late cancellation of every undelivered item).
`COMPLETED`, `CANCELLED`, `REJECTED` are terminal: a terminal booking accepts no new items (an
upsell after the trip is a new booking). A booking-level "cancel" command cancels every item
that can still be cancelled; delivered items stay, and the function decides the result.
Financial postings may follow any terminal state.

## 6. Operations

### 6.1 Run (vehicle trip) — optional grouping
`PLANNED → DISPATCHED → IN_PROGRESS → COMPLETED` · `PLANNED|DISPATCHED → CANCELLED`
A Run groups jobs executed together by one vehicle/driver (shared shuttle, several bookings,
or one part of a group split across vehicles). Jobs keep their own states.

### 6.2 OperationJob
```
UNASSIGNED → ASSIGNED → ACKNOWLEDGED → EN_ROUTE → ARRIVED → CLIENT_ON_BOARD → COMPLETED
ARRIVED → NO_SHOW                        (driver reports, operations confirms after policy wait time)
EN_ROUTE|ARRIVED|CLIENT_ON_BOARD → ABORTED  (cannot be completed: breakdown without replacement,
                                           customer refused, safety — reason required)
ASSIGNED|ACKNOWLEDGED → UNASSIGNED       (unassign / before reassignment)
UNASSIGNED|ASSIGNED|ACKNOWLEDGED → CANCELLED
EN_ROUTE|ARRIVED → CANCELLED             (late cancellation; reason; fee policy)
```
- Dispatch precondition: `UNASSIGNED → ASSIGNED` refused while a blocking rule fails.
- Mid-job replacement (vehicle breakdown): the active Assignment is `WITHDRAWN`, a new one is
  created; the job state does not go back.
- `risk_level` (`NONE, LOW, MEDIUM, HIGH, CRITICAL`) is computed, not a state.

### 6.3 Job → segment mapping
| Job state | Segment state |
|---|---|
| UNASSIGNED, ASSIGNED, ACKNOWLEDGED | SCHEDULED or READY (readiness decides) |
| EN_ROUTE, ARRIVED, CLIENT_ON_BOARD | IN_PROGRESS |
| COMPLETED | DONE |
| NO_SHOW | NO_SHOW |
| ABORTED | FAILED |
| CANCELLED | CANCELLED |

A segment with **several jobs** (a group split across vehicles): while any job is non-terminal,
the segment takes the state of the least advanced non-terminal job in the order
`SCHEDULED < READY < IN_PROGRESS`. When all jobs are terminal: `CANCELLED` if all are cancelled;
otherwise `DONE` if any job is `COMPLETED` (other parts' `NO_SHOW`/`ABORTED` open Issues);
otherwise `NO_SHOW` if every non-cancelled job is `NO_SHOW`; otherwise `FAILED`.

### 6.4 Assignment
`OFFERED → ACCEPTED → ACTIVE → RELEASED` · `OFFERED → DECLINED | EXPIRED` ·
`OFFERED|ACCEPTED|ACTIVE → WITHDRAWN`
- Own drivers: assignment may start `ACCEPTED` (tenant policy). Supplier/partner assignments
  start `OFFERED` with a response deadline (`EXPIRED` when it passes).
- `ACTIVE` from the job's `EN_ROUTE`; `RELEASED` when the job is terminal.

## 7. Money

### 7.1 Payment (one transaction)
`PENDING → AUTHORIZED → CAPTURED → SETTLED` · `PENDING → CAPTURED` (methods without
authorization) · `PENDING|AUTHORIZED → FAILED | CANCELLED`
- Cash collected by a driver creates a Payment (method `CASH`) in `CAPTURED` when the
  CashCollection is `RECORDED`; it becomes `SETTLED` when the collection is `CONFIRMED` (§7.3).
- A settled or captured payment is never edited; chargebacks and corrections are **reversal
  payments** (`reverses_payment_id`, unique — at most one reversal per payment).

### 7.2 Refund
`REQUESTED → APPROVED → PROCESSING → COMPLETED` · `REQUESTED → REJECTED` ·
`PROCESSING → FAILED → PROCESSING` (retry) · `FAILED → CANCELLED`
- `REQUESTED → APPROVED` requires an approver different from the requester (four-eyes).

### 7.3 CashCollection (driver)
`RECORDED → HANDED_OVER → CONFIRMED` · `RECORDED|HANDED_OVER → DISPUTED` ·
`DISPUTED → CONFIRMED | WRITTEN_OFF` (write-off requires four-eyes approval)
- `CONFIRMED` settles the CASH payment (`CAPTURED → SETTLED`). `WRITTEN_OFF` records a **reversal
  payment** of the CASH payment (the original stays `CAPTURED`, reversed; append-only) together
  with the write-off posting (`14` §3).

### 7.4 Booking payment status (derived, read-only)
`UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERPAID`, `PARTIALLY_REFUNDED`, `REFUNDED` — computed from
ledger postings per booking; never an editable field.

### 7.5 PaymentIntent
`OPEN → PARTIALLY_PAID → PAID` · `OPEN|PARTIALLY_PAID → CANCELLED | EXPIRED`

### 7.6 Receivable / Payable (open items)
`OPEN → PARTIALLY_SETTLED → SETTLED` · `OPEN|PARTIALLY_SETTLED → WRITTEN_OFF` (four-eyes) ·
`OPEN → CANCELLED` (source document cancelled before any settlement)

### 7.7 Settlement
`DRAFT → APPROVED → EXECUTED` · `DRAFT|APPROVED → CANCELLED` · `EXECUTED → REVERSED` (by a
reversing settlement)

### 7.8 Commission
`ACCRUED → APPROVED → PAID` · `ACCRUED|APPROVED → CANCELLED`

### 7.9 Financial period
`OPEN → CLOSING → CLOSED` (postings into a closed period are refused; corrections post in an
open period with a reference). A JournalEntry has no status: it exists or not; reversal = new
entry.

## 8. Reservation (supplier confirmation)
`DRAFT → REQUESTED → CONFIRMED` · `REQUESTED → DECLINED | EXPIRED` ·
`CONFIRMED → AMENDMENT_REQUESTED → CONFIRMED` (amendment accepted, or declined by the supplier —
the original confirmation stands; event `booking.reservation.amendment_declined`) ·
`CONFIRMED|AMENDMENT_REQUESTED → CANCELLATION_REQUESTED → CANCELLED`

## 9. Message and conversation
```
DRAFT → PENDING_APPROVAL → QUEUED → SENT → DELIVERED → READ
DRAFT → QUEUED                    (no approval needed: user-authored, or covered by an AutomationPolicy)
PENDING_APPROVAL → REJECTED | DRAFT (returned for edits)
QUEUED|SENT → FAILED → QUEUED     (retry policy)   FAILED → CANCELLED
inbound: RECEIVED
```
- AI-drafted customer messages are always `DRAFT → PENDING_APPROVAL` unless an AutomationPolicy
  covers that exact template and trigger (`09` §4).
- Template version provider approval (e.g. WhatsApp): `NOT_REQUIRED` · `PENDING → APPROVED | REJECTED` ·
  `APPROVED → PAUSED → APPROVED` (as reported by the provider).
- Conversation: `OPEN → PENDING_CUSTOMER → OPEN` · `OPEN|PENDING_CUSTOMER → CLOSED` ·
  `CLOSED → OPEN` (new inbound message).

## 10. Intake
IntakeItem:
```
RECEIVED → EXTRACTING → PROPOSED
EXTRACTING → FAILED → EXTRACTING (retry)
PROPOSED → COMMITTED            (auto-commit of a NEW booking, only if ALL auto-commit conditions below hold;
                                 or an authenticated AMEND/CANCEL applied automatically under §10.1)
PROPOSED → NEEDS_REVIEW         (otherwise)
NEEDS_REVIEW → COMMITTED | REJECTED
RECEIVED|EXTRACTING|PROPOSED|NEEDS_REVIEW → DUPLICATE   (linked to existing booking; never from COMMITTED)
```
**Auto-commit conditions (single definition, referenced by `08` §4):**
1. intent is `NEW` (amendments and cancellations follow §10.1);
2. the source is authenticated and structured (signed webhook / API pull / known import format)
   **or** every critical field meets the confidence threshold (OQ-AI-2);
3. no duplicate candidate above threshold;
4. the tenant policy enables auto-commit for this source.

### 10.1 Amendments and cancellations
An intake item whose intent is `AMEND` or `CANCEL` produces a proposal **against an existing
booking**, routed through field ownership (`10` §7):
- From **unauthenticated channels** (e-mail, WhatsApp, paste, upload) → always `NEEDS_REVIEW`.
- From **authenticated provider channels** → applied automatically per field ownership
  (`PROPOSED → COMMITTED`), **except** amendments **and cancellations** affecting a segment whose
  job is `ASSIGNED` or later, or inside the dispatch cut-off → `NEEDS_REVIEW` plus an operations
  Issue (operations must actively stop or re-plan the assigned work). This is the single rule
  referenced by `10` §7 and `11` §4.
Proposal: `OPEN → ACCEPTED | EDITED_AND_ACCEPTED | REJECTED | SUPERSEDED`.

## 11. AiAction
```
PROPOSED → VALIDATED → EXECUTING → EXECUTED | FAILED      (allowed without approval: LOW risk, or covered by policy)
PROPOSED → INVALID                                          (schema, permission or rule validation failed)
VALIDATED → PENDING_APPROVAL → APPROVED → EXECUTING
PENDING_APPROVAL → REJECTED | EXPIRED
APPROVED → STALE                (a referenced record changed after the proposal's as_of version;
                                 refused, may be re-proposed)
```
- `EXECUTING` runs the same typed command a human would run; the event/audit actor is the AI
  run, with `requested_by` (user the AI acted for) and `approved_by` (approver) recorded.

## 12. Integration and sync
- Integration: `DRAFT → CONNECTING → ACTIVE ⇄ DEGRADED` · `ACTIVE|DEGRADED ⇄ PAUSED` ·
  `any → DISCONNECTED` · `DISCONNECTED → CONNECTING`.
- ExternalRecord sync state: `RECEIVED → NORMALIZED → LINKED` · `NORMALIZED → CONFLICT → LINKED` ·
  `RECEIVED|NORMALIZED → ERROR → RECEIVED` (retry) · `LINKED → ORPHANED` (provider deleted/
  cancelled the record).
- SyncRun: `RUNNING → SUCCEEDED | PARTIAL | FAILED`.
- WebhookInbox: `QUARANTINED → VERIFIED → PROCESSED` · `QUARANTINED → REJECTED` (bad signature,
  outside timestamp window, oversize) · `VERIFIED → FAILED → VERIFIED` (retry) · `VERIFIED → DUPLICATE`.

## 13. Issue and Incident
- Issue: `OPEN → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CLOSED` · `RESOLVED → REOPENED →
  IN_PROGRESS` · `OPEN|ACKNOWLEDGED → DISMISSED` (reason required).
- Incident (restricted): `REPORTED → UNDER_REVIEW → ESCALATED → CLOSED` · `UNDER_REVIEW → CLOSED`.

## 14. Offer (upsell, Sales)
`DRAFT → PENDING_APPROVAL → SENT → ACCEPTED | DECLINED | EXPIRED` · `PENDING_APPROVAL → REJECTED`
(`ACCEPTED` adds a BookingItem through the normal booking command).

## 15. Workflow and automation
- AutomationPolicy: `DRAFT → PENDING_APPROVAL → ACTIVE ⇄ PAUSED → RETIRED`.
- WorkflowRun: `RUNNING → SUCCEEDED | FAILED | CANCELLED` · `FAILED → RUNNING` (retry).

## 16. Master and configuration data (one shared lifecycle)
Applies to: Branch, Supplier, Driver, Representative, Guide, Vehicle, Product, Customer,
Organization, ApiClient, ChannelAccount, KnowledgeSource, MessageTemplate / DocumentTemplate
(per template; versions are immutable) — each of these tables has a `status` column with these
values:
`DRAFT → ACTIVE ⇄ INACTIVE → ARCHIVED` (`DRAFT → ARCHIVED` allowed). Customers merged into
another customer move to `ARCHIVED` with `merged_into_id`.
