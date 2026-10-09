# Attribution Model

Attribution connects marketing activity to **business outcomes** (bookings, revenue,
margin), not to clicks.

```
AD / CONTENT → CLICK → SESSION → LEAD → CRM → QUOTE → BOOKING → REVENUE → MARGIN
```

## 1. Identifiers captured

| Identifier | Captured at | Stored on |
|---|---|---|
| UTM (source, medium, campaign, content, term) | landing | `web_session` |
| `tracking_link.code` (→ campaign, creative, channel, partner) | click redirect `/t/<code>` | `touchpoint` |
| `promo_code` / `referral_code` / `affiliate_code` | form, call, WhatsApp, booking | `touchpoint` |
| `campaign_id`, `creative_id` | resolved from link/code/UTM mapping | `touchpoint` |
| landing page | first page of session | `web_session` |
| click IDs (gclid, fbclid, ttclid…) | landing | `web_session` (hashed; raw only if consent allows) |
| offline source (phone, walk-in, partner referral) | manual lead entry | `touchpoint` with `touch_type=offline` |

Visitors are identified by a first-party anonymous key **only when consent permits**
analytics cookies (EU/UK). Without consent, the session-level touch at conversion is still
recorded (strictly necessary for the lead), but no cross-session linking occurs.

## 2. Touches and models

- **First touch:** earliest touchpoint linked to the visitor/lead within the lookback
  window.
- **Last touch:** latest non-direct touchpoint before lead creation (and, separately,
  before booking).
- **Assisted touches:** all other touchpoints in the window.
- Lookback window default: **90 days** — owner decision OD-07.

MVP 1 stores first, last and assisted records (weights: first 100%, last 100%, assisted
listed without weight) and reports by first- and last-touch side by side. Linear /
position-based / data-driven models are MVP 3 and are computed from the same touchpoints.

## 3. Snapshots (immutability)

- At lead creation: the attribution module writes `lead_attribution` (status
  `ATTRIBUTED` / `UNATTRIBUTED` / `SOURCE_PENDING`, first and last touchpoint) and
  `attribution_record` rows; they are never recomputed silently. Touchpoints link to their
  `web_session` (UTMs, click IDs, landing page) whether or not a consented `visitor` exists.
- At booking creation: `booking.attribution_snapshot` stores the resolved first/last
  campaign, creative, channel, partner, market and persona. Later model changes create
  new computed views; they do not rewrite historical snapshots.

## 4. Spend

MVP 1: `spend_entry` by campaign × channel × date, entered manually or by CSV import with
validation and audit. MVP 3: API imports from ad platforms mapped to campaigns.

## 5. Metrics (definitions)

All money metrics in integer minor units per currency; multi-currency totals use a dated
FX snapshot and are labelled with it.

| Metric | Definition |
|---|---|
| CPL | spend ÷ leads |
| CPQL | spend ÷ qualified leads |
| CAC | spend ÷ new customers with ≥1 confirmed booking |
| ROAS | attributed Revenue (as defined below) ÷ spend; GBV-ROAS shown only as a secondary diagnostic |
| MER | total Revenue ÷ total marketing spend (all channels, unattributed) |
| Booking rate | confirmed bookings ÷ qualified leads |
| Revenue | FINANCE-MODEL §3 "Reported Revenue" (`gross_revenue` + `commission_receivable` entries, net of reversals, − customer concessions); commissionable GBV excluded. GBV reported separately |
| Gross margin | revenue − supplier cost (or commission earned) |
| Marketing contribution | gross margin − partner/affiliate payables (net of reversals) − attributed spend |
| LTV | cumulative gross margin per customer (realized; predictive LTV later) |
| Repeat rate | customers with ≥2 bookings ÷ customers with ≥1 booking, per period |

Executive dashboards lead with **qualified leads, bookings, revenue, gross margin, CAC,
ROAS, marketing contribution**. Vanity metrics are diagnostic only.

## 6. Data quality rules

- Unknown source is recorded as `lead_attribution.status = UNATTRIBUTED`, never guessed.
- A manual lead without touchpoint starts as `SOURCE_PENDING` and is flagged for source
  completion.
- Tracking-link and promo codes are **globally unique** (so public endpoints can resolve
  the business entity, ARCHITECTURE §5); reuse across campaigns is forbidden.
- Tracking-link target URLs must match an allow-listed domain (no open redirect).
- Bot/internal traffic filtered by IP-hash allow/deny lists and user-agent heuristics.
