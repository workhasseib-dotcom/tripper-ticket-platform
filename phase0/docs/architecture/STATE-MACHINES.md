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
non-terminal `→ LOST [lost_reason_id]`; `LOST → QUALIFIED [reopen reason]
{crm.opportunity.manage with scope all}`.

**task.status** — `OPEN → DONE | CANCELLED [reason]`; `DONE → OPEN [reopen]`.

**follow_up.status** — `DUE → DONE [outcome; next follow-up date unless subject is
terminal]` · `DUE → SKIPPED [reason]`. Overdue is derived (`due_at < now AND status=DUE`).

## 2. Partners

**partner.lifecycle** — `PROSPECT → CONTACTED → REPLIED → QUALIFIED → NEGOTIATING →
CONTRACTED [≥1 agreement ACTIVE] → ACTIVE [first booking or activity]`;
`ACTIVE ⇄ DORMANT` (job after OD-11 days / new activity); any non-terminal `→ LOST
[reason]`; `LOST → CONTACTED [reopen]`.

**partner_agreement.status** — `DRAFT → PROPOSED {partners.agreement.propose}` ·
`PROPOSED → REVIEWED [terms checked] {partners.agreement.review}` · `REVIEWED → APPROVED
{partners.agreement.approve, approver ≠ proposer}` · `PROPOSED|REVIEWED → REJECTED
[reason]` · `REJECTED → DRAFT [revise]` · `APPROVED → ACTIVE [valid_from ≤ today,
job]` · `ACTIVE → EXPIRED [valid_to passed, job]` · `APPROVED|ACTIVE → TERMINATED [reason,
OWNER]`. Terms are immutable after APPROVED; changes create a new agreement with
`supersedes_id`.

## 3. Hotels & contracting

**hotel.derived_status** (computed by `hotels` on contract/stop-sale events and daily job):
`STOP_SALE` if a hotel-wide `stop_sale` row covers today; else `CONTRACTED` if an `ACTIVE`
contract covers today; else `ON_REQUEST`.
**hotel.override_status** — set `{hotels.status.override}` with reason, optional
`override_until`; cleared manually or by job at `override_until`. Values `SUSPENDED` or
`ON_REQUEST` only. Effective status precedence: `SUSPENDED` override > derived `STOP_SALE` > `ON_REQUEST`
override > derived status — an override can never hide a hotel-wide stop-sale.
Date-bounded stop-sales exist only as `stop_sale` rows (owned by `contracting`).

**contract.lifecycle** — `NOT_CONTACTED → CONTRACT_REQUESTED → NEGOTIATING →
CONTRACT_RECEIVED → UNDER_REVIEW`; `UNDER_REVIEW → NEGOTIATING [changes requested]`;
`UNDER_REVIEW → SIGNED [signed file uploaded; approver ≠ entered_by, no exceptions]
{contracting.contract.approve}`; `SIGNED → ACTIVE [valid_from ≤ today and ≥1 ACTIVE rate,
job]`; `ACTIVE → EXPIRING [valid_to − OD-10 days, job; creates renewal task]`;
`EXPIRING → EXPIRED [valid_to passed, job]`; `SIGNED|ACTIVE|EXPIRING → TERMINATED
[terminated_reason] {contracting.contract.approve}`.

**contract_rate.status** — created `DRAFT {contracting.rate.manage}` · `DRAFT → ACTIVE
[contract SIGNED/ACTIVE/EXPIRING; no overlap (exclusion constraint); currency = contract
currency; rate > 0; approver ≠ entrant] {contracting.rate.approve}` · `ACTIVE → RETIRED`.
Rates added to an already ACTIVE contract follow the same four-eyes activation.

## 4. RFQ

**hotel_request_line.status** — `MATCHED → SENT {rfq.request.manage} → WAITING →
OFFER_RECEIVED | NO_AVAILABILITY | DECLINED`; `WAITING → EXPIRED [response_due_at passed,
job]`; `MATCHED → SKIPPED [skip_reason]`; `OFFER_RECEIVED → DECLINED [hotel withdrew or
declined the booking, system/human]`.

**hotel_request.request_status (stored — pre-quote phase only)** —
`NEW → HOTEL_MATCHED [≥1 line] → CONTRACT_CHECK → REQUEST_SENT [≥1 line SENT] →
WAITING_HOTEL → OFFER_RECEIVED [≥1 offer] → INTERNAL_REVIEW → VERIFIED [≥1 offer
VERIFIED and unexpired]`.
Terminal: `NO_AVAILABILITY [all lines terminal without a usable offer]`, `EXPIRED
[deadline passed with no verified offer]`, `CANCELLED [reason]`.
`VERIFIED → INTERNAL_REVIEW [system: no VERIFIED unexpired offer remains, for any reason —
expiry, withdrawal, supersession]`; `INTERNAL_REVIEW → NO_AVAILABILITY [all lines
terminal without usable offer]`. **These re-evaluations run only when the request has no
ACCEPTED quote with a live booking** (booking not HOTEL_DECLINED/CANCELLED); otherwise the
stored status is frozen and the display status comes from the booking. RFQ dashboard
counts ("Hotel RFQs Waiting") use the display status.

**RFQ display status (derived, never stored)** — the pipeline status users see:

| Condition (latest non-superseded quote for the request / its booking) | Display |
|---|---|
| no active quote | `request_status` |
| quote `DRAFT`/`APPROVED` | `VERIFIED` |
| quote `SENT`, no follow-up completed | `SENT_TO_CLIENT` |
| quote `SENT`, ≥1 follow-up completed | `FOLLOW_UP` |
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
human; if four_eyes_required then verified_by ≠ entered_by and ≠ any commercial-field
editor] {rfq.offer.verify}` · `UNVERIFIED → REJECTED [note]` ·
`UNVERIFIED|VERIFIED → EXPIRED [expires_at passed, job; the job skips offers referenced
by a non-cancelled booking_line of a booking that is not HOTEL_DECLINED/CANCELLED — the
hotel's commitment is then governed by the booking]` ·
`VERIFIED → UNVERIFIED [commercial field edited; only while locked_at IS NULL]` ·
`VERIFIED → SUPERSEDED [new offer with supersedes_id]` ·
`VERIFIED|EXPIRED → WITHDRAWN [its booking_line DECLINED, booking HOTEL_DECLINED, or hotel
withdrew; system/human; allowed while locked — status-only]`.
Terminal: `REJECTED`, `SUPERSEDED`, `WITHDRAWN`. `EXPIRED` is terminal except for
`EXPIRED → WITHDRAWN`.
**Lock:** when a quote referencing the offer leaves `DRAFT`, `locked_at` is set; a locked
offer's commercial fields are immutable (trigger). Corrections create a new offer that
supersedes it, which forces a new quote revision.

## 6. Quotes & bookings

**quote.status** — `DRAFT → APPROVED [all hotel lines reference VERIFIED unexpired offers;
valid_until ≤ min(offer.expires_at); for **every option**: margin ≥ the margin_floor
policy applicable to the record's scope, or, if **no ACTIVE policy applies to that
scope**, the floor exception is required (fail-closed); floor exceptions recorded per
option {bookings.quote.approve_below_floor}; fx_snapshot on every line whose cost currency
≠ sell currency] {bookings.quote.approve}` · `APPROVED → SENT` ·
`SENT → ACCEPTED [client acceptance recorded; accepted_option_id set; every offer in that
option still VERIFIED and unexpired — otherwise the quote must be superseded; the booking
is created by the system in the same transaction] {bookings.quote.manage}` · `SENT → REJECTED` · `DRAFT|APPROVED|SENT → EXPIRED [valid_until passed,
job]` · `DRAFT|APPROVED|SENT → SUPERSEDED [new quote with supersedes_id]` ·
`DRAFT|APPROVED|SENT → SUPERSEDED [system, no successor: every option contains a
WITHDRAWN offer]`. `CLIENT_ACCEPTED` is therefore a momentary pipeline step (the
acceptance event), displayed from the booking in `REQUESTED` onward.
Terminal: `ACCEPTED`, `REJECTED`, `EXPIRED`, `SUPERSEDED`. Only one non-terminal quote per
request at a time. A new quote for the same request is allowed after its booking becomes
`HOTEL_DECLINED` or `CANCELLED` (the ACCEPTED quote stays as history). "Quote ACCEPTED
without booking" cannot occur.

**booking.status** — `REQUESTED [created atomically with quote ACCEPTED, from the accepted
option's lines] → HOTEL_CONFIRMED [every line CONFIRMED or CANCELLED, ≥1 CONFIRMED] →
PAYMENT_PENDING → PAID_OR_CREDIT [**paid in full** per FINANCE-MODEL §6 (net received ≥
current collected amount), **or** credit per FINANCE-MODEL §6
{finance.credit.approve, approver ≠ requester}] → VOUCHERED [voucher issued
{bookings.voucher.issue}] → PRE_ARRIVAL [checklist task created, job at check_in − OD-17
days] → COMPLETED [check_out passed, job]`;
`REQUESTED → HOTEL_DECLINED [all lines DECLINED or CANCELLED, ≥1 DECLINED; request
re-evaluated per §4]`; any state before `COMPLETED → CANCELLED [reason; in the same transaction every
REQUESTED/CONFIRMED line → CANCELLED via the booking_line transition in §8 (both charges
recorded per line) and FINANCE-MODEL §3 "Booking line cancelled" entries posted]`;
`REQUESTED|HOTEL_CONFIRMED|PAYMENT_PENDING|PAID_OR_CREDIT|VOUCHERED|PRE_ARRIVAL →
CANCELLED [system: the last live line was cancelled individually and no line is
DECLINED]` (with a DECLINED line the HOTEL_DECLINED rule applies). A line cancellation after PAID_OR_CREDIT
recomputes the collected amount (which keeps the cancelled line's customer charge);
only net received − collected amount is refundable, through FINANCE (refund policy).

When a single **booking_line** becomes `DECLINED`, its offer → `WITHDRAWN` and its request
line → `DECLINED` immediately (not only on booking HOTEL_DECLINED).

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
CANCELLED [reason]`. When a new brief revision is approved, campaigns on the old
revision are re-pointed to it (audited). If a brief is RETIRED without a replacement,
its ACTIVE campaigns move to `PAUSED` (system) until re-pointed. Budget approval `{campaigns.budget.approve}` within the OWNER
envelope (`approval_policy` type `campaign_budget_envelope`); above it OWNER only.

**content_item.status** — `IDEA → STRATEGY_APPROVED [linked brief APPROVED] → BRIEF →
SCRIPT → ASSET_REQUEST → PRODUCTION → REVIEW → APPROVED [brand_check pass on current
version] {content.item.approve} → SCHEDULED → PUBLISHED [human confirms URL/post id] →
PERFORMANCE_REVIEW → LEARNING`; `REVIEW → PRODUCTION [changes]`; `SCHEDULED → APPROVED
[unschedule]`; any pre-PUBLISHED `→ ARCHIVED`.

**creative_asset.status** — `DRAFT → IN_REVIEW → APPROVED → ACTIVE → FATIGUED | RETIRED`.

**experiment.status** — `DRAFT → RUNNING → CONCLUDED [result_summary]` / `ABANDONED`.

## 8. Additional status columns

**booking_line.status** — `REQUESTED → CONFIRMED [supplier_confirmation_ref; for
contract-sourced lines allotment_usage rows are created — room type from
`supplier_offer_rate_basis → contract_rate.room_type_id`, rooms from the request's
`hotel_request_room` rows, allocated per room and its contract rate, one row per stay
date; if no allotment covers a date no usage row is created and an alert is raised;
exceeding `allotment.rooms` does not
block confirmation (the hotel's written confirmation is authoritative) but raises a
contracting alert]` ·
`REQUESTED → DECLINED [reason]` · `DECLINED → CANCELLED [client agreed to proceed without
it; both charges set to 0 by the system]` · `REQUESTED|CONFIRMED → CANCELLED [reason, or
booking CANCELLED; charges recorded by a human (0 allowed, audited) from the offer's
cancellation terms, or for service/fee lines from the terms stated on the quote line; for
commissionable lines the human enters the supplier charge and the trigger computes the
customer charge; allotment_usage rows of the line are released; finance reversal +
charge entries per FINANCE-MODEL §3]` · `CONFIRMED → COMPLETED [booking COMPLETED]`.
Both charges are NOT NULL whenever a line is CANCELLED (CHECK).

**lead_attribution.status** — `SOURCE_PENDING → ATTRIBUTED [touchpoint linked]` ·
`SOURCE_PENDING → UNATTRIBUTED [source unknowable, reason]` · `UNATTRIBUTED → ATTRIBUTED
[late evidence, audited] {attribution.link.manage}`. System sets the initial status at
capture.

**campaign.budget_status** — `PENDING → APPROVED | REJECTED {campaigns.budget.approve}`;
`APPROVED|REJECTED → PENDING [budget amount changed; re-approval required]`.

**financial_period.status** — `OPEN → CLOSED [reconciliation clean or exceptions
accepted] {finance.period.close}`; `CLOSED → OPEN [OWNER, reason, re-auth]`.

**credit_terms.status** — `DRAFT → ACTIVE [approver ≠ requester] {finance.credit.approve}
→ RETIRED`.

**approval_policy.status** — `DRAFT {policy.approval.propose} → ACTIVE [re-auth]
{policy.approval.manage} → RETIRED`. **Record scope resolution:** market = the
hotel_request's market (quotes/offers) or lead's market; partner = opportunity.partner_id
(quotes) or hotel.partner_id (offers); product = `product_category` code(s) of the
record — hotel lines/offers → `hotel`; service and fee lines → `service` in MVP 1
(`package`, `transfer`, `activity`, `mice` product policies take effect in MVP 2 when
those inventories exist); a quote option spanning several categories is evaluated against
each and the strictest result applies; campaign = the booking/lead first-touch campaign.
**Refunds** use the booking's scope: market of its hotel_request (or
lead), partner of its opportunity, first-touch campaign of its attribution snapshot, and
the product categories of its lines (strictest applies). Payouts and settlements have no
policy: always four-eyes. If a threshold's currency differs
from the amount's currency and no `fx_snapshot` of the entity with base = amount currency
and quote = threshold currency dated on or before the evaluation date exists (the latest
such snapshot is used), four-eyes is required
(fail-closed), as for offers.
Precedence: the most specific scope wins (campaign/partner > product > market > entity);
when policies of equal specificity both apply (e.g. campaign and partner), the
**strictest** applies — highest margin floor, lowest four-eyes/refund threshold.
`scope_ref` validation (trigger): NULL for `entity`; a `product_category.code` for
`product`; otherwise an existing market/partner/campaign row of the same entity.

**Fail-closed defaults when no ACTIVE policy applies to the record's scope** (a policy
ACTIVE for another market/product/partner does not count): offer four-eyes → required;
margin floor → every quote option needs `approve_below_floor`; refund → four-eyes
always; payouts/settlements → four-eyes always (unconditionally); manual adjustments/reversals → four-eyes always (no policy can relax
this); credit → not available without ACTIVE `credit_terms`. Tests must cover a
scoped policy with an out-of-scope record. (Deposits are not part of MVP 1: full payment
or credit is required before voucher — OD-18.)

**inquiry.status** — `OPEN → IN_PROGRESS [hotel_request or quote created] → CLOSED
[opportunity WON/LOST]`; `OPEN|IN_PROGRESS → CANCELLED [reason]`.

**user.status** — `INVITED → ACTIVE [invite accepted, MFA enrolled where mandatory] ⇄
DISABLED {auth.credential.reset}`; `ACTIVE → LOCKED [security action: suspected account
compromise, by the system or an admin — never by failed logins alone, which only add delay
and a challenge (SECURITY-TEST-PLAN, rate limiting), so an attacker cannot lock a user out]
→ ACTIVE [admin unlock after review]`. A LOCKED user is not an active member anywhere and
cannot accept invitations (proof S13, O8).
**membership.status** — `INVITED → ACTIVE ⇄ SUSPENDED → REVOKED {auth.membership.manage}`.
**business_entity.status** — `ACTIVE ⇄ SUSPENDED` (OWNER only).

**tracking_link.status**, **promo_code.status**, **public_form.status**,
**channel.status**, **market.status**, **persona.status**, **customer.status** —
`ACTIVE ⇄ INACTIVE` by the module's manage permission; inactive codes/forms reject new
touchpoints/leads (logged).

**file_object.scan_status** — `pending → clean | infected` (system only); infected files
are never served.

**ai_suggestion.review_status** — `PENDING → ACCEPTED | REJECTED` (human only).

**ai_run.status** (MVP 3) — `QUEUED → RUNNING → SUCCEEDED | FAILED`; `SUCCEEDED →
DISCARDED [output failed schema validation or rejected]` (system).

**spend_import_batch.status** — `VALIDATED → APPLIED | REJECTED {campaigns.spend.enter}`.

**finance_request.status** — `PENDING → APPROVED` · `PENDING → REJECTED [reason]` ·
`PENDING → CANCELLED [by the requester only]` · REJECTED/CANCELLED by ACTIVE members only.
- *Create permission:* adjustment/reversal `finance.entry.post`; refund/payout
  `finance.payment.record` (FINANCE prepares; see RBAC note ⁷).
- *Approve permission:* adjustment/reversal `finance.entry.post`; refund
  `finance.refund.approve` (re-auth); payout `finance.payout.approve` (re-auth).
  Always `decided_by ≠ requested_by`.
- *Guards, re-validated **at execution** under the booking write-lock (payouts: on each
  target payable); an approval itself moves no money:* refund ≤ current refundable excess (approved refunds are already
  recorded and are not subtracted again) and in the booking sell currency; existing
  concessions + the new one ≤ collected amount before concessions (never negative);
  **each payout settlement amount ≤ min(target payable's current outstanding, the
  line's supplier line balance)** (both computed from effective rows only), target must be an unreversed payable, and in MVP 1 only
  supplier payables; the booking row is written first (`cash_seq`), then the payable
  row. MVP 1 has no direct (unapproved) refund path.
- *Effects:* the ledger row is dated `occurred_on` = approval date if the original
  period is CLOSED. An approved `payout` inserts only `financial_entry` rows with
  `entry_type = 'settlement'` — never a `payment_record`. An approved `refund` inserts a
  `payment_record` (kind `customer_refund`, direction `out`); an approved `reversal` with
  `target_payment_id` inserts the reversal `payment_record` (FINANCE-MODEL §5). The
  derived `refund` ledger rows are written by trigger in the same transaction. Only
  original customer payments are recorded without a request — and can never cite one
  (CHECK `payment_record_request_citation`), so a receipt can never "execute" a
  refund or payout request. Enforced by triggers:
  an original `customer_refund` requires an executed request of kind `refund` with the
  same amount and currency; every reversal row requires kind `reversal` with
  `target_payment_id = reverses_payment_id` (payment rows) or `target_entry_id =
  reversal_of` (ledger rows); `finance_request` kind `payout` may insert only
  `settlement` entries of exactly the approved amount and currency; each request is
  claimed once (`executed_at`), by an AFTER-insert trigger whose claim is bound to the
  request's kind and target (a row of one kind can never execute a request of another —
  two independent layers: M31 removes neither, the matrix proves the guard for every kind, and
  Z proves the claim on its own with the guards switched off); CHECK `(entry_type = 'refund') = (payment_record_id IS NOT NULL)`.
