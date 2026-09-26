# Business Model

> Commercial values (commission percentages, markups, fees, payout terms) are **not**
> defined in this document. They are configured per agreement by authorized users.
> Nothing here is a price or rate.

## 1. Position

Tripper Ticket is a **B2B2C travel distribution and growth platform**:

- **B2B supply side:** hotels, DMCs, tour operators — contracted or on-request.
- **B2B demand side:** travel agencies, OTAs, aggregators, corporates, MICE organizers.
- **Growth side:** affiliates, influencers, local referrers.
- **B2C:** direct travellers reached by Tripper Ticket marketing, served directly or
  through partners.

## 2. Partner types

Stored as reference data (`partner_type`), seeded with:

`TRAVEL_AGENCY`, `TOUR_OPERATOR`, `HOTEL`, `DMC`, `CORPORATE`, `MICE`, `AFFILIATE`,
`INFLUENCER`, `LOCAL_REFERRER`, `OTA`, `AGGREGATOR`, `OTHER`.

A partner organization may hold **multiple roles** (e.g. a DMC that is both supplier and
distributor). Roles are a many-to-many relation, not a single column.

## 3. Revenue models

Seeded reference data (`revenue_model`). Agreements reference one; booking lines
reference one of the **line models** (all except `AFFILIATE_MARGIN`, which is a reporting
view — margin after affiliate payable; see FINANCE-MODEL §3):

| Code | Meaning | Where the money comes from |
|---|---|---|
| `BOOKING_COMMISSION` | Supplier pays a commission on bookings we generate | Supplier → Tripper Ticket |
| `NET_RATE_MARKUP` | We buy at a net rate and sell at a marked-up price | Customer price − supplier net cost |
| `SERVICE_MARGIN` | Margin on a service we assemble (transfer, activity, package) | Selling price − service costs |
| `AFFILIATE_MARGIN` | Our margin on bookings referred by an affiliate, after affiliate payout | Margin − affiliate commission |
| `CORPORATE_SERVICE_FEE` | Contracted fees for corporate travel management | Corporate client |
| `CONTRACTING_REVENUE` | Fees for contracting/representation services | Hotel or partner |
| `DISTRIBUTION_REVENUE` | Fees for distributing inventory to partner channels | Supplier or channel |

Future (not built until core is stable): `WHITE_LABEL`, `API`, `SAAS`.

## 4. Unit economics the platform must compute

Per booking (and aggregated per campaign, market, partner, persona):

```
gross_booking_value = sum(selling price of booking lines)       (GBV, reported separately)
revenue             = gross_revenue + commission_receivable − customer concessions (FINANCE-MODEL §3)
supplier_cost       = supplier_cost entries (net-rate and service lines)
gross_margin        = revenue − supplier_cost
partner_payable     = commissions owed to distributing partners (net of reversals)
affiliate_payable   = commissions owed to affiliates/influencers/referrers (net of reversals)
net_contribution    = gross_margin − partner_payable − affiliate_payable
marketing_contribution = net_contribution − attributed marketing spend
```

All values are integer minor units in a single currency per calculation; cross-currency
aggregation uses an explicit, dated FX snapshot (FINANCE-MODEL §4).

## 5. Commercial authority

| Decision | Authority |
|---|---|
| Selling price / markup on a quote | SALES drafts; SALES_MANAGER or RESERVATIONS approves within the margin floor (`bookings.quote.approve`); below floor OWNER only |
| Supplier rate acceptance | CONTRACTING (contract, four-eyes) / RESERVATIONS or CONTRACTING (RFQ offer verification) |
| Partner agreement terms | PARTNER_MANAGER proposes, OWNER approves |
| Affiliate/partner commission rates | Part of the agreement: FINANCE reviews, OWNER approves |
| Campaign budget | MARKETING_DIRECTOR proposes within envelope; OWNER approves envelope |
| Payouts / settlements | FINANCE prepares, OWNER approves (four-eyes) |

Exact thresholds are **owner decision OD-05**, stored in `approval_policy`. Permission
codes: RBAC §3.

## 6. Multi-business

The platform supports multiple `business_entity` records (e.g. Tripper Ticket legal
entities per country, or future operators). Each has its own data scope, currency
defaults, numbering sequences and users' role memberships. Another operator can become a
connected supplier or distributor **only via API integration**.
