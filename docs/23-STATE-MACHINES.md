# 23 — State Machines (canonical status vocabulary)

Status: PROPOSED. **This file is the only place where status values are defined.** Every
status column holds exactly these UPPER_CASE values (CHECK constraint); transitions are enforced
in the domain layer, and for money/audit-critical aggregates also by a database guard trigger.
For **commanded** statuses a transition not listed is refused; **derived** statuses are pure
functions of other records and follow their function (§5.0).

**Events:** every transition emits the generic event `<context>.<aggregate>.status_changed`
(payload: `from`, `to`, `reason`, `actor`). Transitions with business meaning additionally emit
the named events listed in `07-EVENTS.md` (e.g. `booking.item.confirmed`). Consumers that only
need lifecycle tracking subscribe to `status_changed`; the catalogue is therefore complete by
construction.

## 0. Deviations from the mission's draft statuses (owner approval: OD-21)

1. **Inquiry and quote are not booking states — APPROVED by the owner (2026-10-01).** Customers
   compare prices with several companies (foreign or Egyptian), groups ask for discounts, and
   prices for selected hotels are still being prepared and checked for availability: that is an
   Inquiry → Quote, not a booking. Services with a published price that the customer books with
   instant confirmation or payment (e.g. on the website) enter directly as a Booking in
   `CONFIRMED`. Inquiry and Quote have their own lifecycles (§3, §4); an accepted quote becomes a
   Booking without re-entry. (Revenue recognition is separate: `14` §3.)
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

### 5.0 Commanded states vs derived states

Two kinds of status exist and are treated differently:
- **Commanded** status changes only through a command (confirm, cancel, decline, assign, …); the
  edges listed in this file are enforced and anything else is refused.
- **Derived** status is a **pure function** of other records (it is recomputed whenever they
  change and is never written by a command). For derived status the function **is** the
  specification: the value moves to whatever the function returns, and the only invariants are
  the ones stated with the function (e.g. "terminal stays terminal"). Derived: ServiceSegment
  (from jobs / scheduler), BookingItem *execution* status (`IN_SERVICE` and outcomes), package
  item status, Booking status, booking payment status (§7.4).

### 5.1 ServiceSegment (derived)
Values: `SCHEDULED`, `READY`, `IN_PROGRESS`, `DONE`, `NO_SHOW`, `FAILED`, `CANCELLED`.
Each segment has `requires_job` (set from the product/segment kind; e.g. transfer legs = true;
a hotel stay without rep service = false) and `local_start_date` / `local_end_date`.

**Segments with jobs** — function over the segment's non-cancelled jobs:
1. all jobs `CANCELLED` (or the segment was cancelled by command) → `CANCELLED`;
2. all non-cancelled jobs terminal → `DONE` if any `COMPLETED` (other parts' `NO_SHOW`/`ABORTED`
   open Issues); else `NO_SHOW` if all `NO_SHOW`; else `FAILED`;
3. any non-cancelled job started or finished (`EN_ROUTE` or later) → `IN_PROGRESS`;
4. otherwise `READY` if every blocking readiness rule passes, else `SCHEDULED`.

**Segments without jobs** — the scheduler acts only when the item is `CONFIRMED` or
`IN_SERVICE`: `IN_PROGRESS` at the start of `local_start_date`, `DONE` at the end of
`local_end_date`; a human may set `NO_SHOW` or `FAILED` through an Issue (reason required); a
cancel command sets `CANCELLED`.
Invariant: `DONE`, `NO_SHOW`, `FAILED`, `CANCELLED` are final.

### 5.2 BookingItem
**Commanded edges:**
```
REQUESTED → ON_REQUEST → CONFIRMED         (ON_REQUEST = waiting for supplier confirmation, §8)
REQUESTED → CONFIRMED                       (own fulfilment, no supplier confirmation needed)
ON_REQUEST → DECLINED                       (supplier cannot fulfil)
REQUESTED|ON_REQUEST|CONFIRMED → CANCELLED  (cancels all segments)
IN_SERVICE → cancel command                 (cancels every segment not yet started; the item's
                                             outcome then follows the derived rule below)
```
**Derived execution status** (applies once any segment is `IN_PROGRESS` or terminal):
1. every segment `CANCELLED` → `CANCELLED`;
2. every non-cancelled segment terminal → `COMPLETED` if any `DONE`; else `NO_SHOW` if all
   `NO_SHOW`; else `FAILED` (Issue opened);
3. otherwise → `IN_SERVICE`.
If a segment starts while the item is still `REQUESTED` or `ON_REQUEST` (service happening without
supplier confirmation), the item becomes `IN_SERVICE` **and an Issue is opened automatically**
— reality is recorded, not refused.
Final: `COMPLETED`, `NO_SHOW`, `FAILED`, `CANCELLED`, `DECLINED`.

**Package items** (`service_type = package`, `03` §3.5) have no segments; their status is derived
from their child items: all children `CANCELLED`/`DECLINED` → `CANCELLED`; all non-cancelled
children final → the item outcome rule applied to the children's outcomes (`COMPLETED` if any
child `COMPLETED`, else `NO_SHOW` if all `NO_SHOW`, else `FAILED`); any child `IN_SERVICE` or a mix
of final and non-final children → `IN_SERVICE`; all non-cancelled children `CONFIRMED` →
`CONFIRMED`; otherwise `REQUESTED`.

### 5.3 Booking (derived)
"Active items" = items not `CANCELLED` and not `DECLINED`; "final" = `COMPLETED`, `NO_SHOW`,
`FAILED`. Precedence:
1. `REJECTED` — set by the explicit reject command (duplicate / invalid), allowed while no
   segment of the booking has started (from `PENDING` or `CONFIRMED`); it cancels all items and
   is final;
2. no active items → `CANCELLED`;
3. every active item final → `COMPLETED`;
4. any active item `IN_SERVICE`, or a mix of final and non-final active items → `IN_SERVICE`;
5. every active item `CONFIRMED` → `CONFIRMED`;
6. otherwise → `PENDING`.
Invariants: `COMPLETED`, `CANCELLED`, `REJECTED` are final, and a final booking accepts no new
items (an upsell after the trip is a new booking). The value may move "back" (e.g.
`IN_SERVICE → CONFIRMED` after the only started item is cancelled late, or `CONFIRMED → PENDING`
when an on-request item is added) — that is the function telling the truth, not an error.
A booking-level cancel command cancels every item that can still be cancelled and every
not-yet-started segment of items already in service; delivered segments stay.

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

Segments with several jobs follow the function in §5.1.

### 6.4 Assignment
`OFFERED → ACCEPTED → ACTIVE → RELEASED` · `OFFERED → DECLINED | EXPIRED` ·
`OFFERED|ACCEPTED|ACTIVE → WITHDRAWN`
- Own drivers: assignment may start `ACCEPTED` (tenant policy). Supplier/partner assignments
  start `OFFERED` with a response deadline (`EXPIRED` when it passes).
- Every assignee (own driver, rep, guide, supplier) sees an `OFFERED` assignment through the
  minimal-column view so that they can accept or decline it.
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
`DISPUTED → CONFIRMED | WRITTEN_OFF | NOT_COLLECTED` (write-off and not-collected require four-eyes approval)
- `CONFIRMED`: the CASH payment is `SETTLED`.
- `WRITTEN_OFF` — the customer paid the driver but the cash was lost/not handed over: the CASH
  payment is still `SETTLED` (the customer's debt is paid); finance posts only the loss
  (write-off expense or driver receivable against cash in transit, `14` §3).
- `NOT_COLLECTED` — the dispute concludes the customer never paid: a **reversal payment** of the
  CASH payment is recorded (the customer owes again; cash in transit is cleared by that reversal);
  no write-off is posted.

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
