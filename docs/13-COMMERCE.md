# 13 — Commerce: Catalog, Pricing, Quotation, Packages, Payments

Status: PROPOSED. Money representation and ledger: `14-FINANCE.md`.

## 1. Catalog

- **Product → Variant** per service type (transfer, tour, activity/excursion, stay, package,
  guide, ticket/permit, extra), with i18n names/descriptions, inclusions/exclusions, policies
  (cancellation, child policy), duration, capacity, languages, required traveller data.
- **Locations, zones and routes** are first-class (transfer pricing is usually zone-to-zone by
  vehicle type).
- **Rates**: selling rate per variant, validity, pax band, vehicle type, channel (direct/B2B/
  marketplace), partner, currency. **Supplier rates** (net cost) live in Supply and are linked.
- **Availability** where applicable (allotments, departures with capacity, guide/vehicle
  availability); not every product needs inventory — the service type declares it.

## 2. Pricing engine

Deterministic, explainable, versioned:
```
net cost (supplier rate or internal cost model)
  + markup (rule: % / fixed / by channel / by season / by partner)
  − discount (rule or manual with permission; floor enforced)
  = selling price
commission (partner/agent/staff) computed separately — reduces margin, not the customer price (unless configured)
tax (where applicable; rules per tenant jurisdiction — OQ-FIN-2)
margin = selling − net cost − commission − (non-recoverable tax)
```
- Every computed price stores its **calculation trace** (rules and versions applied, FX rates
  used) so a quote/booking line can always be explained.
- Pricing formulas for packages are configurable expressions with a safe, sandboxed evaluator
  (no code execution), unit-tested per tenant before activation.
- Price below the margin floor requires approval by a holder of `booking.price.override.approve`
  (four-eyes per tenant policy).

## 3. Quotation engine

- Quote → versions → lines; multi-service (transfers, tours, stays, packages, custom items).
- Each line: selling price, net cost, markup, discount, commission, tax, margin, currency,
  supplier, dates, pax, type-specific detail.
- Totals in quote currency; FX conversions use stored rates (rate, source, timestamp).
- Lifecycle (`23` §4): draft → approval (by policy, e.g. margin or amount threshold) → sent
  (PDF + link) → accepted / declined / expired.
- **Acceptance converts the quote version into a Booking** with the same lines (items) and
  segments, then into operations jobs and payment intents — no re-entry.

## 4. Package builder

- Package template = components (airport transfer, hotel stay, tours, activities, guide,
  transportation, meals, tickets, permits, extras; flights only as a reference/component
  without ticketing) + date rules (e.g. tour on day 2, transfer on arrival) + pricing formula.
- Building a package for a customer instantiates the template into quote lines (a package line
  with component child lines), resolving supplier, cost and selling price per component; the
  margin of the whole package is visible (to permitted users).
- On acceptance the package becomes one BookingItem of type `package` with **child items** per
  component (`parent_item_id`): each child is executed and costed normally, and the package's
  selling price is allocated to the children by the template's allocation rule, so revenue by
  service type stays correct (`03` §3.5).

## 4a. Instant booking vs inquiry (owner decision 2026-10-01)

- **Instant booking**: products with a published price and instant confirmation (or paid at
  booking) enter with their items in `CONFIRMED` (so the booking derives `CONFIRMED`): from staff entry (P2), from the existing
  website's bookings arriving through the Integration Hub (after discovery, P3/P13), and from the
  customer portal once portal booking exists (P15).
- **Inquiry → quote**: group requests, discount requests, multi-company price comparison, and
  services needing hotel availability or custom pricing go through Inquiry and Quote; an
  accepted quote becomes a Booking without re-entry. The traveller concierge (`08` §14) can
  **prepare** a package from published products; the concierge never books. The customer
  submits it: as an instant booking through the portal's own booking command (actor = the
  customer, once P15 exists) if every component is instantly bookable, otherwise as a quote
  request to staff.

## 4b. Hotel stays (owner decision 2026-10-01)

- **Hotel stays are prepaid (owner decision 2026-10-01).** Direct customers (B2C) pay the **full
  amount before the booking is confirmed** to them; **companies / B2B partners** follow the
  payment terms of **their contract**. The money is a customer deposit until the stay is
  delivered (`14` §3).
  *Approved by the owner (2026-10-01):* availability is checked/held with the hotel while the
  quote is open; the hotel confirmation is finalized once payment is received; B2B terms are
  stored on the organization's agreement (prepayment percentage, credit limit, due days) and a
  B2B stay is confirmed when they are met. The general rule "instant confirmation (or paid at
  booking)" (§4a) never confirms a B2C stay without payment in full.
- **Cancellation and no-show follow each hotel's own policy.** The policy is stored as data on
  the supplier contract/rate (deadlines, nights or percentage charged, non-refundable flags) and
  is versioned; the policy in force at booking time is snapshotted on the item. For a
  cancellation or no-show (including one reported late by the hotel, via the outcome command,
  `23` §5.0) the system computes, from that policy: the amount retained from the customer, the
  amount refunded, and the amount payable to the hotel — each posted as new entries. **The customer is charged the same
  as the hotel's charge (owner decision 2026-10-01)**, plus an **optional company fee** that each
  tenant can enable and configure in settings.
- **Contracts v1:** the hold lifecycle is `23` §8a; the confirmation guards (B2C paid in full,
  B2B prepayment % and credit limit), charge records, the company-fee snapshot and every posting
  are specified in `contracts/finance/posting-rules.v1.md` §6, §9 and §14 with executable vectors.

## 5. Payments (Commerce module)

- **PaymentIntent**: what we expect (deposit, balance, schedule), with payment links via a
  payment provider (OD-10).
- **Payment** sources: online card (provider webhook), bank transfer (manual record +
  reconciliation), cash collected by driver (CashCollection → handover → finance confirm),
  B2B invoice payments, marketplace payouts (one payout may settle many bookings → allocation).
- Provider webhooks verified (signature + timestamp) and idempotent on provider transaction id.
- Refunds: requested → approved (four-eyes) → processed (provider) → completed; partial refunds
  allowed. **Cap:** the sum of all refunds of a payment in `REQUESTED`, `APPROVED`, `PROCESSING`
  and `COMPLETED` (i.e. not `REJECTED`/`CANCELLED`, and `FAILED` only until cancelled) may not
  exceed the payment amount minus its reversal, evaluated in the payment's currency while
  holding a row lock on the payment — enforced in the database layer as well as in the
  application, proven under concurrency. A refund is paid in the payment's currency; its
  booking-currency equivalent is the refunded share of the payment's own converted amount, so a
  full refund returns the customer position exactly (`contracts/finance/posting-rules.v1.md` §10).
  Paying a refund out in yet another currency is not in v1.
- Every payment/refund event posts to the ledger (`14`), except CASH payments, which post through
  CashCollection transitions (`23` §7.3). Booking payment status is derived.

## 6. Offers / upselling

Offers are Sales aggregates with a lifecycle (`23` §14); accepting an offer adds a BookingItem
through the normal booking command (price from rates, approval as for any price), creating jobs
and payment intents like any other item. Conversion, rejection reason, revenue and margin are
tracked per offer and per recommendation source (human, AI).
