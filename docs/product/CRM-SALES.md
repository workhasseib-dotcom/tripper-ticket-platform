# CRM, Sales and Partner CRM

## 1. Entities

| Entity | Purpose |
|---|---|
| Customer | A buyer: person (traveller) or company (corporate) |
| Contact | A reachable person (for a customer, partner or hotel), with consent records. Owned by `crm` for all subjects |
| Lead | An unqualified expression of interest with its source (attribution) |
| Opportunity | A qualified sales pursuit with expected value and stage |
| Inquiry | The concrete travel requirement within an opportunity (hotel, package, MICE…) |
| Quote | Client-facing priced proposal (owned by `bookings`) |
| Booking | Confirmed commitment (owned by `bookings`) |
| Task | Any assignable to-do on any subject |
| FollowUp | A scheduled contact obligation with due time and outcome |
| Conversation | A logged interaction (call, email, WhatsApp, meeting) |

## 2. Lead lifecycle

`NEW → CONTACTED → QUALIFIED → CONVERTED` (creates/links an opportunity) or
`DISQUALIFIED` (reason required). Qualification criteria (OD-06 to confirm): travel dates
or window, destination, party size, budget signal or partner context, reachable contact.
Speed-to-lead: a follow-up is auto-created on lead capture, due within the SLA in
`lead_sla_policy` (most specific of market+channel, market, channel, entity default).

Duplicate handling: on capture, match by normalized email/phone within the business
entity → suggest merge; never auto-merge.

## 3. Sales pipeline (opportunity stages)

`NEW → CONTACTED → QUALIFIED → PROPOSAL → NEGOTIATION → WON | LOST`

- `PROPOSAL` requires at least one quote in `SENT`.
- `WON` requires a booking in `HOTEL_CONFIRMED` or later.
- Full transitions: STATE-MACHINES §1.
- `LOST` requires a lost reason (taxonomy: price, availability, timing, competitor,
  no response, other).
- Stage history is kept for velocity and conversion reporting.

## 4. Follow-up discipline

- Every open lead, opportunity, RFQ waiting on a hotel, and quote waiting on a client has
  a next follow-up or is flagged "no next step".
- Overdue follow-ups appear in *Needs Attention* on the dashboard and on the assignee's
  Today view.
- Completing a follow-up requires an outcome and, unless closing, the next follow-up date.

## 5. Partner CRM

Lifecycle: `PROSPECT → CONTACTED → REPLIED → QUALIFIED → NEGOTIATING → CONTRACTED →
ACTIVE → DORMANT → LOST` (DORMANT ⇄ ACTIVE allowed; LOST reachable from any
non-terminal state with reason).

Tracked per partner: contacts, meetings, emails/conversations, campaigns (B2B
outreach), opportunities, agreements, bookings, revenue, commission, performance
(bookings, revenue, margin, response time). `DORMANT` is set by a job after N days
without bookings/interaction (OD-11) and creates a reactivation task.

## 6. Corporate / MICE (MVP 2)

Companies, contacts (HR/admin), employee travel, groups, events and conferences, with
hotels, transfers, activities and packages, under commercial agreements. Uses the same
customer/opportunity/quote/booking core with a `corporate_account` extension.
