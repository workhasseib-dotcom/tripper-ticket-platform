# MVP Scope

## 1. MVP 1 — functioning internal business system (not a mockup)

| # | Module | In scope | Acceptance (summary) |
|---|---|---|---|
| 1 | Auth / RBAC | Login, MFA, sessions, memberships, 13 roles, permission checks, RLS, user admin | Cross-entity access impossible (tested); every role's matrix row tested |
| 2 | Audit log | Append-only events for auth, permissions, transitions, commercial edits, exports | Audit viewer with filters; tamper attempts fail |
| 3 | CRM core + Partner CRM | Customers, contacts & consent, opportunities, conversations; partners, roles, lifecycle, meetings, agreements (propose/approve) | Partner can move through full lifecycle with history; terms hidden without permission; opportunities follow STATE-MACHINES §1 |
| 4 | Hotel master | Hotels, room types, boards, market restrictions, contacts, notes, documents, commercial status | Status derived + override with audit |
| 5 | Hotel contracting | Contract lifecycle, rates, allotments, stop-sales, expiry jobs | Overlapping rates rejected; expiry creates renewal task |
| 6 | Multi-hotel RFQ | Request capture, matching, contract check, send (manual email/WhatsApp log + generated request PDF/email text), line tracking, deadlines | Request to 5 hotels tracked independently; deadlines expire lines |
| 7 | Offer verification | Manual offer entry with source document, per-field verification, four-eyes threshold | Unverified offer cannot be quoted (DB + test) |
| 8 | Quote & booking (hotel) | Quote from verified offers with markup, margin floor check, send, accept, booking, confirmation, payment facts, voucher PDF | End-to-end RFQ → voucher in staging |
| 9 | Follow-up | Tasks & follow-ups on any subject, Today view, overdue alerts | Every waiting item has a next step or is flagged |
| 10 | Marketing strategy | Markets, groups, personas, segments, offers, strategy briefs with approval | Campaign activation blocked without approved brief |
| 11 | Campaigns | Lifecycle, channel mix, budgets, approvals, manual spend entry/CSV import | Spend feeds CPL/CAC/ROAS |
| 12 | Content / creative library | Content factory workflow, creative assets with full metadata, versions, brand check, calendar | Approved requires brand check pass |
| 13 | Lead capture | Public lead form endpoint (rate-limited, consent-aware), manual lead entry, dedupe suggestions, speed-to-lead follow-up | Lead carries attribution or is flagged UNATTRIBUTED |
| 14 | Attribution foundation | Tracking links (`/t/<code>`), promo/referral codes, sessions, touchpoints, first/last/assisted records, booking snapshots | Booking revenue traceable to campaign & creative |
| 15 | Executive dashboard | KPIs and sections below | Numbers reconcile with source tables (tested) |

### Executive Control Center (MVP 1)

KPIs: New Leads, Qualified Leads, Open Opportunities, Hotel RFQs Waiting, Offers Awaiting
Verification, Quotes Waiting Client, Bookings, Revenue, Gross Margin, Marketing Spend,
CAC, ROAS, Marketing Contribution, Commission Payable, Overdue Follow-ups.

Sections: Needs Attention, Today, Sales Pipeline, Marketing Performance, Market
Performance, Partner Performance, Hotel Requests, Finance, Risks (expiring contracts,
expiring offers, stop-sales on booked dates, unattributed leads, overdue payables, supplier
refund due).

Every KPI has a written definition (ATTRIBUTION-MODEL §5) and a drill-down to records.
"Commission Payable" = Σ outstanding `partner_payable` + `affiliate_payable` entries (net of
reversals and settlements; FINANCE-MODEL §3);
supplier settlement recording (four-eyes, via `finance_request`) is MVP 1; the partner/affiliate payout workflow is MVP 2.

## 2. MVP 2

Affiliates, influencers, referrals (programs, payouts), corporate accounts, MICE projects,
lifecycle marketing, landing pages, email/WhatsApp adapter layer (with consent and
approval), finance & commissions workflows (eligibility, partner/affiliate payouts,
accounting export).

## 3. MVP 3

Paid-media integrations (spend/impressions import), advanced attribution models,
competitor intelligence, AI Growth Assistant, AI offer parsing, advanced analytics
(cohorts, LTV), automation rules.

## 4. Explicitly out of MVP 1

Public consumer booking engine with online payment; transfers/activities/packages
inventory (MVP 1 supports them only as manual `service` quote lines); partner self-service
portal; public API keys for partners; white-label/API/SaaS monetization; any Travel Hub
integration.
