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
- Price below the margin floor requires the `price.override` permission and approval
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
- Building a package for a customer instantiates the template into quote lines, resolving
  supplier, cost and selling price per component; the margin of the whole package is visible
  (to permitted users).

## 5. Payments (Commerce module)

- **PaymentIntent**: what we expect (deposit, balance, schedule), with payment links via a
  payment provider (OD-10).
- **Payment** sources: online card (provider webhook), bank transfer (manual record +
  reconciliation), cash collected by driver (CashCollection → handover → finance confirm),
  B2B invoice payments, marketplace payouts (one payout may settle many bookings → allocation).
- Provider webhooks verified (signature + timestamp) and idempotent on provider transaction id.
- Refunds: requested → approved (four-eyes) → processed (provider) → completed; partial refunds
  allowed up to what was paid net of prior refunds — enforced in the database layer as well as
  in the application (cap under concurrency).
- Every payment/refund event posts to the ledger (`14`). Booking payment status is derived.

## 6. Offers / upselling

Offers are commerce objects with a lifecycle (`23` §14); accepting an offer adds a BookingItem
through the normal booking command (price from rates, approval as for any price), creating jobs
and payment intents like any other item. Conversion, rejection reason, revenue and margin are
tracked per offer and per recommendation source (human, AI).
