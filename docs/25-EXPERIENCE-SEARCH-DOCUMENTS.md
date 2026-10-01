# 25 — Experience, Search, Documents, Files, Customization

Status: PROPOSED. Covers mission sections 31–33 and 46–48.

## 1. Staff console shell

Operating software, not an admin template. Priorities: speed, clarity, keyboard efficiency,
real-time status, low cognitive load.

Primary navigation: **Global search · AI copilot · Operations · Bookings · Customers · Sales ·
Catalog · Suppliers · Finance · Reports · Integrations · Settings** (each section shown only if
the user has a permission in it — computed server-side).

Patterns: dense data grids with saved views; side-panel record detail (no page hops for quick
edits); per-record timelines; inline validation from the server; optimistic UI only for
reversible LOW-risk actions; every destructive or HIGH-risk action shows what will happen and
who it affects.

## 2. AI command bar

- Always available (keyboard shortcut); accepts natural language and commands.
- Examples: "Show arrivals tomorrow without drivers", "Find all TripperTicket bookings missing
  hotel", "Prepare tomorrow's driver manifest", "Draft pickup message for booking TH-…",
  "Create an offer for this family", "Show unpaid bookings this month".
- Behaviour: READ (runs authorized queries and shows result sets with links), REASON (explains
  with references), PROPOSE (creates AiAction proposals shown as reviewable cards). It writes
  only through typed actions, under the user's permissions (`09`).
- When a question maps to a saved view or metric, the bar opens that view/metric — results are
  reproducible without AI.

## 3. Universal search

- Command-palette search across customer, booking reference, provider booking id, phone,
  e-mail, flight number, hotel, driver, supplier, tour, payment reference, voucher number.
- Implementation: PostgreSQL full-text + trigram indexes on per-module search projections, all
  in RLS tables (tenant boundary automatic) and filtered by the caller's scopes and field masks
  (a user without `customer.pii.view` cannot find customers by phone number).
- Normalization: phone (E.164), e-mail (lower-case), flight number (carrier + number), booking
  refs (case-insensitive), transliteration for Arabic/Latin names where feasible.

## 4. Documents

- Kinds: quotation, booking confirmation, transfer voucher, tour voucher, hotel voucher, package
  itinerary, invoice, receipt, driver name board, supplier confirmation, manifest.
- Deterministic generation: template version (HTML/CSS) + input snapshot → PDF in `worker`;
  store template version id, input snapshot hash and output file hash; the same inputs give the
  same document. Invoices/receipts get numbers from a per-tenant series (gap-free if required by
  the accountant, OD-08).
- Tenant-brandable (logo, colors, footer, legal text) and multilingual (EN/AR/DE/RU, RTL for
  Arabic); regenerated documents are new versions — old versions remain retrievable.

## 5. Files and media

- Classes: passport copies, vouchers, supplier invoices, hotel confirmations, receipts, customer
  documents, generated documents.
- Private object storage, per-tenant key prefixes, upload via short-lived pre-signed URL after
  an authorization check, malware scan before availability, download via short-lived signed URL
  after an authorization check, access log for sensitive classes, retention class per file with
  scheduled deletion (OD-13).

## 6. Company customization (configuration, never forks)

Per tenant: brand, logo, colors, languages, currencies, branches, roles, workflow rules,
message templates, document templates, products, prices, suppliers, integrations, AI policies,
automation policies. All configuration is versioned and audited; risky configuration
(automation policies, AI policies, pricing rules) needs an approver.

## 7. Accessibility and localization

WCAG 2.2 AA target for console and portal; field app optimized for one-hand use and sunlight
contrast; full RTL support; local date/time formatting with explicit zone labels for travel
times.
