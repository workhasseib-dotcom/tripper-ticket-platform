# 23 — State Machines (canonical status vocabulary)

Status: PROPOSED. **This file is the only place where status values are defined.** A
machine-readable copy is `contracts/common/state-machines.v1.yaml`, checked against this file by
`contracts/tools/validate.py`. Every
status column holds exactly these UPPER_CASE values (CHECK constraint); transitions are enforced
in the domain layer, and for money/audit-critical aggregates also by a database guard trigger.
For **commanded** facts a transition not listed is refused; **derived** statuses are total pure
functions with explicit precedence (§5.0).

**Events:** every transition emits the generic event `<context>.<aggregate>.status_changed`
(payload: `from`, `to`, `reason`, `actor`). Transitions with business meaning additionally emit
the named events listed in `07-EVENTS.md` (e.g. `booking.item.confirmed`). Consumers that only
need lifecycle tracking subscribe to `status_changed`; the catalogue is therefore complete by
construction.

## 0. Deviations from the mission's draft statuses (OD-21 — all approved by the owner, 2026-10-01)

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

### 5.0 Commanded facts and derived statuses

- **Commands write input facts**, stored as columns (`04-ERD.md`): booking `rejected_at`;
  item `pre_service_state` (`REQUESTED`/`ON_REQUEST`/`CONFIRMED`), `cancelled_at`, `declined_at`;
  segment `cancelled_at` (+ `cancellation_charge_id` → a `booking.service_charge` record), and the segment **outcome fact** (`outcome`, `outcome_by`,
  `outcome_at`, `outcome_reason`). Commanded edges listed in this file are enforced; anything
  else is refused. **No commanded final fact may be written once service has started** where it
  would hide delivered service: `DECLINED`, item cancel and package cancel are allowed only while
  no segment (or child) has started ("started" as defined under *Outcome command* below).
- **Derived statuses are pure functions** of those facts and of child records. The functions
  below are total (every input combination has exactly one value) and use explicit precedence;
  a **commanded final fact always wins** over the derived part (a `DECLINED` or `CANCELLED` item
  is never turned back into something else).
- **Recomputation:** inside the Booking module, item and booking statuses are recomputed in the
  same transaction as the command that changed their inputs; segment statuses that depend on
  operation jobs are recomputed by the consumer of `ops.job.*` events (version-checked, `07` §1).
- **Commands validate against inputs, not against derived values.** Cancelling a segment/item
  with jobs is executed through Operations first: unstarted jobs are cancelled under row locks.
  A **late cancellation** (job already `EN_ROUTE` or `ARRIVED`, `23` §6.2) is one command that
  cancels the job **and** writes the segment's cancel fact with its charge record (`contracts/finance/posting-rules.v1.md` §6) in the same
  step, so the segment becomes final (`CANCELLED`) — allowed only while no job of that segment is
  `CLIENT_ON_BOARD` or later; otherwise only the affected job is cancelled and delivered parts
  stay. An "unserved segment" Issue can only be closed once its segment is cancelled or has an
  outcome (the outcome command may record `FAILED` once the start time has passed with no active
  job).
- **Outcome command** (audited, permission + reason): records `NO_SHOW`, `FAILED` or `DONE` on a
  segment that has **actually started** (for `requires_job = true`: a job `EN_ROUTE` or later;
  for `requires_job = false`: its start date reached), that already has an outcome, or that is
  unserved past its start time (`FAILED` only) — e.g. a
  hotel reports "no room on arrival" during the stay, or a no-show after the stay was marked done.
  It is **refused** on any segment that has a cancel fact (early or late cancellation — its fee
  is already final), and whenever the item, package or booking carries a commanded final fact
  (`CANCELLED`, `DECLINED`, `REJECTED`); a guest who "stayed anyway" is recorded as a new item, or
  a new booking if the booking is final. It is the only way an outcome changes after the fact.
  Segment final values: `DONE`, `NO_SHOW`, `FAILED`, `CANCELLED`.
- **Finals stay final** except through the outcome command: a final segment accepts no new jobs,
  no date or `requires_job` edits and no cancel; a final item accepts no new segments; a final
  package accepts no new children; a final booking accepts no new items.
- **Outcome changes reach finance:** whenever a segment's or item's final outcome changes (by the
  outcome command), `booking.segment.outcome_corrected` / `booking.item.outcome_corrected`
  (`from`, `to`, `reason`) are **always** emitted (not first-entry-only). Finance keeps **one
  effective recognition per unit** (each segment, each cancellation charge) and recomputes it
  idempotently from current facts (`contracts/finance/posting-rules.v1.md` §5), so a named event
  and an `outcome_corrected` event for the same change never post twice.
- **Events:** `status_changed` fires on every change; named events (`07`) fire only on the
  **first** entry into a state, so a derived value moving back and forth never re-triggers
  communication or finance consumers.

### 5.1 ServiceSegment (derived)
Values: `SCHEDULED`, `READY`, `IN_PROGRESS`, `DONE`, `NO_SHOW`, `FAILED`, `CANCELLED`.
Inputs: cancel fact, outcome fact, `requires_job`, `local_start_date`, `local_end_date`, jobs.

Precedence:
1. outcome fact present → its value (`NO_SHOW` / `FAILED` / `DONE`);
2. cancel fact present → `CANCELLED`;
3. `requires_job = true` — let J = jobs not `CANCELLED`:
   a. J empty → `READY` if every blocking readiness rule passes, else `SCHEDULED` (jobs are
      generated asynchronously, or were cancelled without the segment being cancelled — the
      segment is **not** cancelled; inside the dispatch cut-off an "unserved segment" Issue opens);
   b. every job in J final → `DONE` if any `COMPLETED` (other parts' `NO_SHOW`/`ABORTED` open
      Issues); else `NO_SHOW` if all `NO_SHOW`; else `FAILED`;
   c. any job in J `EN_ROUTE` or later → `IN_PROGRESS`;
   d. otherwise → `READY` / `SCHEDULED` by readiness;
4. `requires_job = false` — a function of the **current local date** (so a late run catches up):
   before `local_start_date` → `READY`/`SCHEDULED` by readiness; from start to end date →
   `IN_PROGRESS`; after `local_end_date` → `DONE`. If the item is not `CONFIRMED` when the start
   date arrives, an Issue opens ("unconfirmed service starting") — the value still follows the date.

### 5.2 BookingItem
Commanded pre-service edges:
```
REQUESTED → ON_REQUEST → CONFIRMED         (ON_REQUEST = waiting for supplier confirmation, §8)
REQUESTED → CONFIRMED                       (own fulfilment / instant confirmation)
  guard on EVERY entry into CONFIRMED (REQUESTED → CONFIRMED, ON_REQUEST → CONFIRMED, and an item
  created directly as CONFIRMED): a B2C hotel stay requires payment in full (owner decision,
  `13` §4b); a B2B stay requires its contract terms to be met
ON_REQUEST → DECLINED                       (supplier cannot fulfil; only while no segment has started —
                                             cancels all segments and jobs. After start, the
                                             outcome command records what actually happened)
REQUESTED|ON_REQUEST|CONFIRMED → CANCELLED  (only while no segment has started; cancels all segments)
cancel command on an item in service       (cancels every segment not yet started; the outcome
                                            then follows the derived rule)
```
Every non-package item has **at least one segment** (extras and tickets get a segment of kind
`extra`, usually `requires_job = false`, dated on the day they are delivered).

Derived status, precedence:
1. commanded final fact (`DECLINED`, `CANCELLED`) → that value;
2. every segment `CANCELLED` → `CANCELLED`;
3. any segment in `IN_PROGRESS`, `DONE`, `NO_SHOW` or `FAILED` (execution has begun):
   a. every non-cancelled segment final → `COMPLETED` if any `DONE`; else `NO_SHOW` if all
      `NO_SHOW`; else `FAILED` (Issue opened);
   b. otherwise → `IN_SERVICE` (if the commanded pre-service state was not `CONFIRMED`, an Issue
      opens: service is happening without confirmation — reality is recorded, not refused);
4. otherwise → the commanded pre-service state (`REQUESTED`, `ON_REQUEST`, `CONFIRMED`).
Final: `COMPLETED`, `NO_SHOW`, `FAILED`, `CANCELLED`, `DECLINED`.

**Package items** (`service_type = package`, `03` §3.5) have no segments. A cancel command on a
package: while no child has started, it writes the package cancel fact and cancels all children;
after a child has started, it writes **no** package fact and only applies the in-service cancel
to each child (unstarted segments cancelled, delivered ones kept). "Active children" = not `CANCELLED`/`DECLINED`; "final" =
`COMPLETED`, `NO_SHOW`, `FAILED`. Precedence: commanded cancel → `CANCELLED`; no active children
→ `CANCELLED`; every active child final → `COMPLETED` if any `COMPLETED`, else `NO_SHOW` if all
`NO_SHOW`, else `FAILED`; any active child `IN_SERVICE`, or a mix of final and non-final active
children → `IN_SERVICE`; every active child `CONFIRMED` → `CONFIRMED`; otherwise `REQUESTED`.

### 5.3 Booking (derived)
"Active items" = not `CANCELLED`, not `DECLINED`; "final" = `COMPLETED`, `NO_SHOW`, `FAILED`.
Precedence:
1. rejected fact (reject command — duplicate/invalid — allowed while no segment of the booking
   has started; it cancels all items) → `REJECTED`;
2. no active items → `CANCELLED`;
3. every active item final → `COMPLETED`;
4. any active item `IN_SERVICE`, or a mix of final and non-final active items → `IN_SERVICE`;
5. every active item `CONFIRMED` → `CONFIRMED`;
6. otherwise → `PENDING`.
`COMPLETED`, `CANCELLED`, `REJECTED` are final (no new items: an upsell after the trip is a new
booking). Earlier values may recur (e.g. `IN_SERVICE → CONFIRMED` when the only started item is
cancelled late); named events do not re-fire (§5.0). A booking-level cancel command cancels every
item that can still be cancelled and every not-yet-started segment of items in service.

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
  payment stays `CAPTURED` permanently (the customer's debt is paid; the money never reached the
  company's cash, so it is never `SETTLED`); finance posts only the loss (write-off expense or
  driver receivable against cash in transit, `14` §3).
- All cash postings are keyed to **CashCollection** transitions (`RECORDED`, `CONFIRMED`,
  `WRITTEN_OFF`, `NOT_COLLECTED`); payment events of a CASH payment (`captured`, `settled`,
  `reversed`) post nothing.
- `NOT_COLLECTED` — the dispute concludes the customer never paid: a **reversal payment** of the
  CASH payment is recorded (the customer owes again; cash in transit is cleared by that reversal);
  no write-off is posted.

### 7.4 Booking payment status (derived, read-only)
`UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERPAID`, `PARTIALLY_REFUNDED`, `REFUNDED` — computed from
ledger postings per booking; never an editable field.

### 7.5 PaymentIntent
`OPEN → PARTIALLY_PAID → PAID` · `OPEN → PAID` (one payment covers all) · `OPEN|PARTIALLY_PAID → CANCELLED | EXPIRED`

### 7.6 Receivable / Payable (open items)
`OPEN → PARTIALLY_SETTLED → SETTLED` · `OPEN → SETTLED` · `OPEN|PARTIALLY_SETTLED → WRITTEN_OFF` (four-eyes) ·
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
`CONFIRMED|AMENDMENT_REQUESTED → CANCELLATION_REQUESTED → CANCELLED` · `CONFIRMED → CANCELLED` (the
supplier cancels on its own, e.g. overbooking — an Issue opens)
- A supplier decline after service has started does not change the item: operations records
  what actually happened with the outcome command and opens an Issue.

## 8a. AvailabilityHold (hotel availability while a quote is open — owner-approved 2026-10-01)
`REQUESTED → HELD | NOT_AVAILABLE` · `REQUESTED → RELEASED` · `HELD → CONVERTED | RELEASED | EXPIRED`
- A hold belongs to a quote version line and a supplier; `HELD` carries the hotel's reference and
  `held_until`. Staff record the hotel's answer (`quote.record_hold_response`).
- When the quote version becomes `SUPERSEDED`, `DECLINED` or `EXPIRED`, the system opens a task to
  release the hold with the hotel; releasing is a staff action (`quote.release_hold`), never an
  automation (OD-21(e)). `HELD` past `held_until` → `EXPIRED` (scheduler).
- On acceptance **and** payment in full (B2C) or agreement terms met (B2B), the hold becomes a
  Reservation linked to the booking item (`CONVERTED`; the reservation starts `REQUESTED`).
- Holds are commitments, never journal entries (`contracts/finance/posting-rules.v1.md` §9).

## 8b. File upload and flight status
- File upload (`doc.file.upload_status`): `PENDING → SCANNING → AVAILABLE | REJECTED`; a file is
  usable only when `AVAILABLE` (malware scan passed).
- Flight status (`ops.flight_watch.last_status`, reported by the flight data provider, OD-11):
  `SCHEDULED`, `DELAYED`, `DEPARTED`, `LANDED`, `CANCELLED`, `DIVERTED`, `UNKNOWN` — any value may
  follow any other; changes raise `ops.flight.changed`.

## 9. Message and conversation
```
DRAFT → PENDING_APPROVAL → QUEUED → SENT → DELIVERED → READ
DRAFT → QUEUED                    (no approval needed: user-authored, or covered by an AutomationPolicy)
PENDING_APPROVAL → REJECTED | DRAFT (returned for edits)
QUEUED|SENT → FAILED → QUEUED     (retry policy)   FAILED → CANCELLED   DRAFT → CANCELLED (discarded)
inbound: RECEIVED
```
- AI-drafted customer messages are always `DRAFT → PENDING_APPROVAL` unless an AutomationPolicy
  covers that exact template and trigger (`09` §4) — **or** the message is a traveller-concierge
  reply that passes every control of `09` §4a (OD-22 approved by the owner, 2026-10-01) (then `DRAFT → QUEUED`,
  `author_type = ai_concierge`).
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
2. the source is authenticated and structured (signed webhook / API pull / partner API), or a
   structured import in a format declared by an approved connector contract — then the commit is
   attributed to the uploading staff member and needs their `booking.create` permission and scope. Unauthenticated channels (e-mail, WhatsApp, paste, upload) never auto-commit:
   creating a booking is HIGH risk and untrusted input needs human approval (`09` §6); extraction
   confidence (OQ-AI-2) only decides how much is pre-filled for review;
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
PROPOSED → VALIDATED → EXECUTING → EXECUTED | FAILED      (without approval only for LOW risk, or a concierge reply under 09 §4a;
                                                          an AutomationPolicy never executes an AI proposal)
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

## 15a. ApprovalRequest (human four-eyes for actions without their own approval states)
`PENDING → EXECUTED | REJECTED | EXPIRED | CANCELLED | STALE`
- Created when a four-eyes action (`contracts/actions/registry.v1.yaml`, `four_eyes`) is invoked:
  e.g. cash write-off / not collected, payment reversal, manual journal, write-off of open items,
  supplier rate, price below floor, charge override, settlement reversal, execution-cost adjustment,
  credit note. Refunds and settlement approval are themselves approval steps (approver ≠ requester/creator).
  Refunds keep their own `REQUESTED → APPROVED` states (§7.2).
- `EXECUTED`: an approver ≠ requester holding the action's approve permission approves; the action
  runs in the same transaction under the approver's authority. `STALE`: the target record changed
  after the request (version check). `CANCELLED`: withdrawn by the requester.

## 16. Master and configuration data (one shared lifecycle)
Applies to: Rule, RuleSet, Branch, Supplier, Driver, Representative, Guide, Vehicle, Product, Customer,
Organization, ApiClient, ChannelAccount, KnowledgeSource, CompanyFeeRule, MessageTemplate / DocumentTemplate
(per template; versions are immutable) — each of these tables has a `status` column with these
values:
`DRAFT → ACTIVE ⇄ INACTIVE → ARCHIVED` (`DRAFT → ARCHIVED` allowed). Customers merged into
another customer move to `ARCHIVED` with `merged_into_id` — the merge command is the only path
`ACTIVE → ARCHIVED`.
