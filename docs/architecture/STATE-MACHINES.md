# State Machines (MVP 1)

Canonical source for every status column in the ERD. Implemented in each module's
`domain/` as a transition map; the DB `CHECK` lists the same values. Every transition
writes `status_history` + `audit_event` + outbox event. Any transition not listed is
rejected. `actor_type='ai'` can perform none of them (AI-GOVERNANCE §2).

Notation: `FROM → TO [guard] {permission}`.

## 1. CRM

**lead.status** — `NEW → CONTACTED {crm.lead.manage}` · `CONTACTED → QUALIFIED [OD-06
criteria recorded]` · `QUALIFIED → CONVERTED [opportunity created/linked]` · `NEW|CONTACTED|
QUALIFIED → DISQUALIFIED [reason]` · `DISQUALIFIED → CONTACTED [reopen reason]`.

**opportunity.stage** — `NEW → CONTACTED → QUALIFIED → PROPOSAL [≥1 quote SENT] →
NEGOTIATION → WON [booking HOTEL_CONFIRMED or later]`; `PROPOSAL → WON` allowed; any
non-terminal `→ LOST [lost_reason_id]`; `LOST → QUALIFIED [reopen, SALES_MANAGER]`.

**task.status** — `OPEN → DONE | CANCELLED [reason]`; `DONE → OPEN [reopen]`.

**follow_up.status** — `DUE → DONE [outcome; next follow-up date unless subject is
terminal]` · `DUE → SKIPPED [reason]`. Overdue is derived (`due_at < now AND status=DUE`).

## 2. Partners

**partner.lifecycle** — `PROSPECT → CONTACTED → REPLIED → QUALIFIED → NEGOTIATING →
CONTRACTED [≥1 agreement ACTIVE] → ACTIVE [first booking or activity]`;
`ACTIVE ⇄ DORMANT` (job after OD-11 days / new activity); any non-terminal `→ LOST
[reason]`; `LOST → CONTACTED [reopen]`.

**partner_agreement.status** — `DRAFT → PROPOSED {partners.agreement.propose}` ·
`PROPOSED → APPROVED {partners.agreement.approve, approver ≠ proposer}` · `PROPOSED →
REJECTED [reason]` · `REJECTED → DRAFT [revise]` · `APPROVED → ACTIVE [valid_from ≤ today,
job]` · `ACTIVE → EXPIRED [valid_to passed, job]` · `APPROVED|ACTIVE → TERMINATED [reason,
OWNER]`. Terms are immutable after APPROVED; changes create a new agreement with
`supersedes_id`.

## 3. Hotels & contracting

**hotel.derived_status** (computed by `hotels` on contract/stop-sale events and daily job):
`STOP_SALE` if a hotel-wide `stop_sale` row covers today; else `CONTRACTED` if an `ACTIVE`
contract covers today; else `ON_REQUEST`.
**hotel.override_status** — set `{hotels.status.override}` with reason, optional
`override_until`; cleared manually or by job at `override_until`. Values `SUSPENDED` or
`ON_REQUEST` only. Effective status = active override else derived. Date-bounded
stop-sales exist only as `stop_sale` rows (owned by `contracting`).

**contract.lifecycle** — `NOT_CONTACTED → CONTRACT_REQUESTED → NEGOTIATING →
CONTRACT_RECEIVED → UNDER_REVIEW`; `UNDER_REVIEW → NEGOTIATING [changes requested]`;
`UNDER_REVIEW → SIGNED [signed file uploaded; approver ≠ entered_by, no exceptions]
{contracting.contract.approve}`; `SIGNED → ACTIVE [valid_from ≤ today and ≥1 ACTIVE rate,
job]`; `ACTIVE → EXPIRING [valid_to − OD-10 days, job; creates renewal task]`;
`EXPIRING → EXPIRED [valid_to passed, job]`; `SIGNED|ACTIVE|EXPIRING → TERMINATED
[terminated_reason] {contracting.contract.approve}`.

**contract_rate.status** — `DRAFT → ACTIVE [validation: no overlap (exclusion constraint),
currency = contract currency, rate > 0] {contracting.rate.manage}` · `ACTIVE → RETIRED`.

## 4. RFQ

**hotel_request_line.status** — `MATCHED → SENT {rfq.request.manage} → WAITING →
OFFER_RECEIVED | NO_AVAILABILITY | DECLINED`; `WAITING → EXPIRED [response_due_at passed,
job]`; `MATCHED → SKIPPED [skip_reason]`.

**hotel_request.request_status (stored — pre-quote phase only)** —
`NEW → HOTEL_MATCHED [≥1 line] → CONTRACT_CHECK → REQUEST_SENT [≥1 line SENT] →
WAITING_HOTEL → OFFER_RECEIVED [≥1 offer] → INTERNAL_REVIEW → VERIFIED [≥1 offer
VERIFIED and unexpired]`.
Terminal: `NO_AVAILABILITY [all lines terminal without offer]`, `EXPIRED [deadline passed
with no verified offer]`, `CANCELLED [reason]`. `VERIFIED → INTERNAL_REVIEW` if all
verified offers expire.

**RFQ display status (derived, never stored)** — the pipeline status users see:

| Condition (latest non-superseded quote for the request / its booking) | Display |
|---|---|
| no active quote | `request_status` |
| quote `DRAFT`/`APPROVED` | `VERIFIED` |
| quote `SENT`, no follow-up completed | `SENT_TO_CLIENT` |
| quote `SENT`, ≥1 follow-up completed | `FOLLOW_UP` |
| quote `ACCEPTED`, no booking | `CLIENT_ACCEPTED` |
| quote `REJECTED` | `REJECTED` |
| quote `EXPIRED` | `EXPIRED` |
| booking `REQUESTED` | `BOOKING_REQUEST_SENT` |
| booking `HOTEL_CONFIRMED` | `HOTEL_CONFIRMED` |
| booking `PAYMENT_PENDING` / `PAID_OR_CREDIT` | `PAYMENT_CREDIT` |
| booking `VOUCHERED` | `VOUCHER` |
| booking `PRE_ARRIVAL` | `PRE_ARRIVAL` |
| booking `COMPLETED` | `COMPLETED` |
| booking `CANCELLED` | `CANCELLED` |
| booking `HOTEL_DECLINED` | `request_status` (request reopens for an alternative quote) |

## 5. Offers

**supplier_offer.status** — `UNVERIFIED → VERIFIED [every commercial field confirmed by a
human; if four_eyes_required then verified_by ≠ entered_by] {rfq.offer.verify}` ·
`UNVERIFIED → REJECTED [note]` · `UNVERIFIED|VERIFIED → EXPIRED [expires_at passed, job]` ·
`VERIFIED → UNVERIFIED [commercial field edited; only while locked_at IS NULL]` ·
`VERIFIED → SUPERSEDED [new offer with supersedes_id]`.
**Lock:** when a quote referencing the offer leaves `DRAFT`, `locked_at` is set; a locked
offer's commercial fields are immutable (trigger). Corrections create a new offer that
supersedes it, which forces a new quote revision.

## 6. Quotes & bookings

**quote.status** — `DRAFT → APPROVED [all hotel lines reference VERIFIED unexpired offers;
valid_until ≤ min(offer.expires_at); margin ≥ applicable margin_floor policy, or floor
exception approved {bookings.quote.approve_below_floor}; fx_snapshot set if any cost
currency ≠ sell currency] {bookings.quote.approve}` · `APPROVED → SENT` · `SENT →
ACCEPTED | REJECTED` · `DRAFT|APPROVED|SENT → EXPIRED [valid_until passed, job]` ·
`any non-terminal → SUPERSEDED [new quote with supersedes_id]`. Only one non-terminal
quote per request at a time.

**booking.status** — `REQUESTED [created from ACCEPTED quote] → HOTEL_CONFIRMED
[supplier_confirmation_ref on every line] → PAYMENT_PENDING → PAID_OR_CREDIT [payment
record or approved credit terms] → VOUCHERED [voucher issued] → PRE_ARRIVAL [checklist
task created, job at check_in − N days] → COMPLETED [check_out passed, job]`;
`REQUESTED → HOTEL_DECLINED [reason; offers superseded]`; any state before `COMPLETED →
CANCELLED [reason; cancellation policy outcome recorded; finance reversal entries]`.

## 7. Marketing

**marketing_offer.status** — `DRAFT → SUBMITTED → APPROVED {marketing.offer.approve} |
CHANGES_REQUESTED → SUBMITTED`; `APPROVED → RETIRED`.

**strategy_brief.status** — `DRAFT → SUBMITTED → APPROVED {marketing.strategy.approve} |
CHANGES_REQUESTED → SUBMITTED`; `APPROVED → RETIRED`. Editing an APPROVED revision
creates a new revision (`revision_no+1`, `DRAFT`); the old one stays APPROVED until the new
one is approved, then becomes RETIRED.

**campaign.status** — `DRAFT → PENDING_APPROVAL → APPROVED [brief revision APPROVED and
budget_status APPROVED] → ACTIVE [starts_on reached or manual] ⇄ PAUSED → COMPLETED →
REVIEWED [learning note]`; `PENDING_APPROVAL → REJECTED`; `APPROVED|ACTIVE|PAUSED →
CANCELLED [reason]`. Budget approval `{campaigns.budget.approve}` within the OWNER
envelope (`approval_policy` type `campaign_budget_envelope`); above it OWNER only.

**content_item.status** — `IDEA → STRATEGY_APPROVED [linked brief APPROVED] → BRIEF →
SCRIPT → ASSET_REQUEST → PRODUCTION → REVIEW → APPROVED [brand_check pass on current
version] {content.item.approve} → SCHEDULED → PUBLISHED [human confirms URL/post id] →
PERFORMANCE_REVIEW → LEARNING`; `REVIEW → PRODUCTION [changes]`; `SCHEDULED → APPROVED
[unschedule]`; any pre-PUBLISHED `→ ARCHIVED`.

**creative_asset.status** — `DRAFT → IN_REVIEW → APPROVED → ACTIVE → FATIGUED | RETIRED`.

**experiment.status** — `DRAFT → RUNNING → CONCLUDED [result_summary]` / `ABANDONED`.
