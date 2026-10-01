# 23 — State Machines (canonical status vocabulary)

Status: PROPOSED. **This file is the only place where status values are defined.** Every
status column has a CHECK constraint with exactly these values; transitions are enforced in
the domain layer, and for money/audit-critical aggregates also by a database guard trigger.
Every transition emits a domain event (`07-EVENTS.md`). A transition not listed is refused.

## 0. Two challenges to the mission's draft statuses

1. **Inquiry and quote are not booking states.** The mission's Booking list starts with
   `DRAFT, INQUIRY, QUOTED`. Mixing pre-sale and sold states in one column makes reports
   ("how many bookings?") ambiguous and lets operations see things nobody bought. Inquiry and
   Quote get their own lifecycles (§3, §4); a Booking exists from the moment something is
   sold or received from a source.
2. **Payment status mixes two different things.** `PARTIAL` and `REFUNDED` describe how much of
   a *booking* is paid, not the state of *one payment*. They are split into (a) the state of
   each Payment/Refund transaction (§7.1, §7.2) and (b) a **derived** booking payment status
   (§7.4) computed from ledger postings, never typed in by hand.

## 1. Tenant
`PROVISIONING → ACTIVE ⇄ SUSPENDED → OFFBOARDING → CLOSED`
- `SUSPENDED`: logins refused, integrations paused, data retained.
- `OFFBOARDING`: export produced, deletion schedule per retention policy; `CLOSED` is terminal.

## 2. Membership
`INVITED → ACTIVE ⇄ SUSPENDED → REVOKED` (`INVITED → REVOKED` allowed; `REVOKED` terminal).
Only the invitee accepts an invitation; nobody changes their own membership status.

## 3. Lead and Inquiry
- Lead: `NEW → CONTACTED → QUALIFIED → CONVERTED` · any non-terminal → `DISQUALIFIED`.
- Inquiry: `OPEN → QUOTING → QUOTED → WON | LOST | EXPIRED` (`WON` when a quote is accepted or a
  booking is created from it).

## 4. Quote (per version)
`DRAFT → PENDING_APPROVAL → APPROVED → SENT → ACCEPTED | DECLINED | EXPIRED`
- `DRAFT → SENT` allowed only when the tenant policy says this quote needs no approval
  (e.g. margin above floor).
- A change after `SENT` creates a **new version**; the old version becomes `SUPERSEDED`.
- `ACCEPTED` creates the Booking (and items) in one command — no re-entry.

## 5. Booking, BookingItem, ServiceSegment

### 5.1 Booking
```
PENDING ──confirm──► CONFIRMED ──first segment starts──► IN_SERVICE ──last segment done──► COMPLETED
   │                     │                                    │
   └──cancel──► CANCELLED ◄──cancel (policy, may incur fees)──┘ (IN_SERVICE → CANCELLED only for
                                                                  unstarted items; partial cancel
                                                                  is item-level)
PENDING ──reject (e.g. duplicate, invalid)──► REJECTED
```
- `PENDING`: received/created but not confirmed (awaiting supplier confirmation, payment
  deposit, or review of an intake proposal's open questions).
- Booking status is **derived from items** where possible: `CONFIRMED` when all non-cancelled
  items are confirmed; `IN_SERVICE` when any segment started; `COMPLETED` when all non-cancelled
  items are completed; `CANCELLED` when all items are cancelled.
- `COMPLETED`, `CANCELLED`, `REJECTED` are terminal for operations; financial postings can still
  follow (late refunds, supplier invoices).

### 5.2 BookingItem
`REQUESTED → ON_REQUEST → CONFIRMED → IN_SERVICE → COMPLETED` · `REQUESTED|ON_REQUEST|CONFIRMED → CANCELLED` · `ON_REQUEST → DECLINED` (supplier cannot fulfil) · `CONFIRMED → NO_SHOW` (customer did not appear, from job outcome).
- `ON_REQUEST`: waiting for supplier confirmation (Reservation §8).

### 5.3 ServiceSegment
`SCHEDULED → READY → IN_PROGRESS → DONE` · `SCHEDULED|READY → CANCELLED` · `IN_PROGRESS → FAILED`
- `READY` = all blocking readiness rules pass (room number, flight, permit, pax, pickup point).
- Segment status mirrors its OperationJob's outcome; it does not duplicate dispatch detail.

## 6. OperationJob and Assignment

### 6.1 OperationJob
```
UNASSIGNED ─assign─► ASSIGNED ─driver ack─► ACKNOWLEDGED ─start─► EN_ROUTE ─arrive─► ARRIVED
                                                                                    │
            ┌──────────── CLIENT_ON_BOARD ◄────────── picked up ───────────────────┘
            └─complete─► COMPLETED
ARRIVED ─no show (after policy wait time + ops confirmation)─► NO_SHOW
any active state ─report issue─► (job keeps its state; an Issue is opened and risk_level raised)
UNASSIGNED|ASSIGNED|ACKNOWLEDGED ─segment cancelled─► CANCELLED
ASSIGNED|ACKNOWLEDGED ─unassign/reassign─► UNASSIGNED (new Assignment created on reassign)
```
- The mission's `ISSUE` state is **not** a job state: an issue can happen in any state and must
  not erase where the job actually is. Issues are separate aggregates linked to the job;
  `risk_level` (`NONE, LOW, MEDIUM, HIGH, CRITICAL`) is computed.
- `NO_SHOW` requires an operations confirmation (driver reports, ops confirms) because it can
  trigger fees.
- Dispatch preconditions: `UNASSIGNED → ASSIGNED` refused while a blocking rule fails.

### 6.2 Assignment
`OFFERED → ACCEPTED → ACTIVE → RELEASED` · `OFFERED → DECLINED` · `OFFERED|ACCEPTED → WITHDRAWN`
- For own drivers, assignment may be created directly as `ACCEPTED` (tenant policy);
  supplier/partner assignments start `OFFERED`.

## 7. Money

### 7.1 Payment (one transaction)
`PENDING → AUTHORIZED → CAPTURED → SETTLED` · `PENDING|AUTHORIZED → FAILED | CANCELLED` · `CAPTURED|SETTLED → (reversal record)`
- Cash and bank transfers enter as `CAPTURED` when recorded and `SETTLED` when reconciled.
- A settled payment is never edited; chargebacks and corrections are **reversal payments**
  (`reverses_payment_id`, unique — at most one reversal).

### 7.2 Refund
`REQUESTED → APPROVED → PROCESSING → COMPLETED` · `REQUESTED → REJECTED` · `PROCESSING → FAILED → PROCESSING (retry)`
- `REQUESTED → APPROVED` requires a different user than the requester (four-eyes).

### 7.3 CashCollection (driver)
`RECORDED → HANDED_OVER → CONFIRMED` · `RECORDED|HANDED_OVER → DISPUTED → CONFIRMED | WRITTEN_OFF (approval)`

### 7.4 Booking payment status (derived, read-only)
Computed from ledger postings per booking currency: `UNPAID`, `PARTIALLY_PAID`, `PAID`,
`OVERPAID`, `PARTIALLY_REFUNDED`, `REFUNDED`. Never stored as an editable field.

## 8. Reservation (supplier confirmation)
`DRAFT → REQUESTED → CONFIRMED` · `REQUESTED → DECLINED | EXPIRED` · `CONFIRMED → CANCELLATION_REQUESTED → CANCELLED` · `CONFIRMED → AMENDMENT_REQUESTED → CONFIRMED`

## 9. Message
```
DRAFT ─submit─► PENDING_APPROVAL ─approve─► QUEUED ─provider accepted─► SENT ─► DELIVERED ─► READ
DRAFT ─(no approval needed: user-authored or approved automation)─► QUEUED
PENDING_APPROVAL ─reject─► REJECTED
QUEUED|SENT ─provider error─► FAILED ─retry policy─► QUEUED
inbound: RECEIVED
```
- AI-drafted customer messages are always `DRAFT → PENDING_APPROVAL` unless a tenant
  AutomationPolicy covers that exact template and trigger (`09` §4).

## 10. Intake
- IntakeItem: `RECEIVED → EXTRACTING → PROPOSED → NEEDS_REVIEW → COMMITTED` · `PROPOSED → COMMITTED` (only when every critical field meets the confidence threshold and no duplicate candidate) · `NEEDS_REVIEW → REJECTED` · `EXTRACTING → FAILED → EXTRACTING (retry)` · `any → DUPLICATE` (linked to the existing booking).
- Proposal: `OPEN → ACCEPTED | EDITED_AND_ACCEPTED | REJECTED | SUPERSEDED`.

## 11. AiAction
```
PROPOSED ─validate (schema, permission, rules)─► VALIDATED ─┬─ low risk & allowed ─► EXECUTING
                                                           └─ needs approval ─► PENDING_APPROVAL
PENDING_APPROVAL ─approve (optionally edited)─► APPROVED ─► EXECUTING ─► EXECUTED | FAILED
PENDING_APPROVAL ─reject─► REJECTED      PENDING_APPROVAL ─timeout─► EXPIRED
PROPOSED ─validation fails─► INVALID
```
- `EXECUTING` runs the same typed command a human would run, with the approver recorded as
  `on_behalf_of`; stale proposals (the underlying record changed since the proposal's
  `as_of` version) are refused and re-proposed.

## 12. Integration and sync
- Integration: `DRAFT → CONNECTING → ACTIVE ⇄ DEGRADED ⇄ PAUSED → DISCONNECTED`.
- ExternalRecord sync state: `RECEIVED → NORMALIZED → LINKED` · `NORMALIZED → CONFLICT → LINKED (after resolution)` · `any → ERROR → RECEIVED (retry)` · `LINKED → ORPHANED` (provider deleted/cancelled the record).
- SyncRun: `RUNNING → SUCCEEDED | PARTIAL | FAILED`.

## 13. Issue
`OPEN → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CLOSED` · `RESOLVED → REOPENED → IN_PROGRESS` · `OPEN → DISMISSED` (with reason).

## 14. Offer (upsell)
`DRAFT → PENDING_APPROVAL → SENT → ACCEPTED | DECLINED | EXPIRED` (`ACCEPTED` creates a BookingItem through the normal command).

## 15. Financial period and journal
- FinancialPeriod: `OPEN → CLOSING → CLOSED` (postings into a closed period are refused; corrections post in the open period with a reference).
- JournalEntry has no status: it exists (posted) or it does not. Reversal = a new entry.
