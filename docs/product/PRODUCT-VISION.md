# Product Vision

## 1. What Tripper Ticket is

Tripper Ticket is a **B2B2C travel growth and distribution company**. The platform is its
operating system: it connects market intelligence and marketing to partners, hotel
contracting, sales and fulfilment, and finally to revenue, margin, commission and
learning.

It is **not** a booking website with a CRM attached. The website and booking flows are
channels within a larger system whose job is to answer, with evidence:

- Which markets, personas and products create **profitable** bookings?
- Which campaigns, creatives and partners create **contribution margin**, not just clicks?
- Where is revenue stuck (RFQs waiting, offers unverified, quotes unanswered, follow-ups overdue)?
- What should we do next, and who must approve it?

## 2. The core flow

```
MARKET INTELLIGENCE → STRATEGY → CAMPAIGN → CONTENT → DISTRIBUTION
→ LEAD → CRM → QUOTE → BOOKING → FULFILMENT
→ REVENUE → COMMISSION → ATTRIBUTION → LEARNING ↺
```

Every object in the platform sits somewhere on this chain and carries the identifiers that
let it be traced forward (to revenue) and backward (to the campaign, creative, partner and
market that produced it).

## 3. Users

| Group | Primary jobs |
|---|---|
| Owner / leadership | Decide markets, budgets, margin floors, partner strategy; read the Executive Control Center |
| Marketing | Strategy briefs, campaigns, content factory, creative learning, spend, attribution |
| Sales | Leads, opportunities, quotes, follow-ups, customer conversations |
| Contracting | Hotel master, contracts, rates, stop-sales, RFQ matching |
| Reservations / Operations | Send RFQs, verify offers, confirm bookings, vouchers, pre-arrival |
| Partner management | Agency/operator/affiliate lifecycle, agreements, performance |
| Finance | Revenue, supplier cost, margin, commissions, payables, settlements |
| Content | Scripts, assets, versions, language variants, brand compliance |

## 4. Product principles

1. **Operational truth over presentation.** A screen exists because a workflow needs it.
2. **Business outcomes over vanity metrics.** Executive KPIs are qualified leads, bookings,
   revenue, gross margin, CAC, ROAS, marketing contribution — not likes or impressions.
3. **Data, not hard-coding.** Markets, personas, segments, channels, hooks and angles are
   configurable records.
4. **Human commercial authority.** Prices, offers, budgets, contracts and payouts are
   approved by authorized people. AI drafts and advises; it never decides.
5. **Traceability.** Every lead, quote and booking keeps its attribution; every material
   change is audited.
6. **Multi-business ready.** All business data is scoped by `business_entity_id`; the
   platform is not hard-wired to a single operator.
7. **Security and privacy by default.** Least privilege, PII classification, redaction,
   private files, audit.
8. **Incremental delivery.** Working internal workflows first (MVP 1), then partner
   growth channels (MVP 2), then automation and intelligence (MVP 3). Future monetization
   (white-label, API, SaaS) waits until core workflows are stable.

## 5. What success looks like for MVP 1

The team runs its daily work in the platform instead of spreadsheets and chat threads:
partners and hotels are managed in one place, every hotel request is tracked from request
to voucher, no supplier offer reaches a client without human verification, every campaign
has an approved strategy brief, every lead carries its source, and leadership sees what
needs attention today.

## 6. Out of scope (for now)

- Consumer-facing online booking with instant payment (see MVP-SCOPE §4).
- Paid-media API integrations, advanced attribution models, AI Growth Assistant (MVP 3).
- White-label, public API, SaaS (future — after core stability).
- Any use of Travel Hub systems or data.
