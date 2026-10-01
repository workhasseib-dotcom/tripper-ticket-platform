# 00 — Product Vision and Definition

Status: **PROPOSED — awaiting owner architecture review.** Nothing in this repository is
implemented. Working name: **Travel OS** (final product name is owner decision OD-01).

## 1. One sentence

Travel OS is a multi-tenant, API-first operating system for travel companies: it ingests
bookings from every source, turns them into one canonical model, runs the operation
(drivers, suppliers, guides, hotels), the customer relationship, the communication, the
money and the reporting — with an **AI Brain** that reads, reasons and proposes, while a
deterministic core decides and executes.

## 2. What it is not

- Not a WordPress rewrite, theme or plugin. WordPress (and any CMS) is at most a sales /
  content channel that talks to Travel OS over API and webhooks.
- Not a replacement for booking systems such as TripperTicket, OTAs or transfer marketplaces.
  Those remain **external systems**; Travel OS is the operational and intelligence layer that
  sits behind them.
- Not a generic CRM with travel fields bolted on. Travel concepts (legs, pickups, flights, pax
  mix, rooms, routes, permits, supplier confirmations, vouchers) are first-class.
- Not a chatbot. The AI Brain is a governed layer of context, reasoning and typed actions.
- Not a fork per company. Every tenant runs the same codebase; differences are configuration.

## 3. Who uses it

| Actor | Surface | Sees |
|---|---|---|
| Owner / management | Staff console, Management AI | Everything in their tenant, per role and scope |
| Sales / reservations | Staff console, AI command bar | Customers, inquiries, quotes, bookings in scope |
| Operations / dispatch | Operations Control Center | Jobs, assignments, issues, manifests in scope |
| Finance | Finance workspace | Receivables, payables, ledger, settlements |
| Driver / representative / guide | Field PWA | **Only** their assigned jobs, minimum necessary customer data |
| Supplier | Supplier portal | **Only** the services and records assigned to them |
| Traveller / customer | Customer travel portal (magic link) | **Only** their own trip |
| Platform operator (vendor) | Platform admin | Tenant lifecycle, health, billing — never tenant data by default (break-glass only, audited) |
| External systems | Integration Hub (API / webhooks / import) | Only what their connector contract allows |

## 4. Core value, in operational terms

1. **One inbox for every booking source** — TripperTicket, the Travel Hub website, forms,
   WhatsApp, e-mail, B2B partners, transfer marketplaces, manual entry — deduplicated and
   normalized, with the original source facts preserved.
2. **Nothing operational falls through** — every executable service becomes an operation job
   with a state machine, a deadline and a risk status; missing data (room number, flight,
   passport/permit) is detected by deterministic rules, not by memory.
3. **Field execution is closed-loop** — driver acknowledges, starts, arrives, picks up,
   completes, reports issues and cash; operations sees it live.
4. **Customer relationship is continuous** — one timeline per customer across bookings,
   messages, payments, complaints and offers.
5. **Revenue is visible and auditable** — selling price, net cost, markup, commission, margin,
   receivables, payables and cash are posted as financial transactions, multi-currency, never
   re-derived from a booking price.
6. **AI multiplies the team without taking control** — the AI Brain drafts, detects, explains,
   recommends and prepares; humans approve every high-risk action until a tenant explicitly
   approves a deterministic automation policy.
7. **Every party gets an assistant** — travellers (my trip, packages, quotes, destination
   guide), drivers (today's run, what to do when things change) and staff (copilot) (`08` §14).

## 5. Product principles (binding on every later document)

1. **PostgreSQL is the source of truth.** Sheets, vector stores, caches, search indexes and LLM
   memory are derived and disposable.
2. **Tenant isolation is architectural** (database-enforced), not a coding convention.
3. **Backend authorization is authoritative.** UI hiding is cosmetic.
4. **Provider data never shapes the core schema.** Adapters translate to the canonical model.
5. **Deterministic rules enforce; AI explains and recommends.**
6. **AI never invents facts and never writes directly.** It reads through authorized tools and
   writes only by proposing typed actions that the system validates and executes.
7. **Every external input is replayable** (idempotent) and every meaningful mutation is audited.
8. **Money is integer minor units + ISO currency, never floats**; history is never rewritten.
9. **Architecture → contracts → skeleton → vertical slices.** No database-by-screen.
10. **Existing Travel Hub Production is untouched** until a separately gated migration project.

## 6. Scope map (target product)

```
                         ┌──────────── AI BRAIN (read · reason · propose) ────────────┐
                         │ context engine · knowledge · agents · action/approval     │
                         └──────────────────────────┬────────────────────────────────┘
 BOOKING SOURCES ─► INTEGRATION HUB ─► INTAKE ─► CANONICAL CORE ─► OPERATIONS ─► FIELD / SUPPLIERS
 (TripperTicket,    (adapters, webhooks,  (normalize,  (customers,     (jobs, assignment,  (driver PWA,
  website, forms,    sync jobs, mapping,   dedupe,      bookings,       issues, manifests,  supplier portal)
  WhatsApp, e-mail,  health)               review)      catalog,        flights)
  B2B, marketplaces)                                    quotes)
                                                              │
                                   CRM · COMMUNICATIONS · DOCUMENTS · COMMERCE · FINANCE
                                                              │
                                              REPORTING · MANAGEMENT AI · AUDIT
```

## 7. Tenant Zero

Travel Hub Egypt is Tenant Zero: its real operations (tours, transfers, activities, hotels,
packages, drivers, suppliers, payments) validate the generic product. It is onboarded like any
other tenant — no Travel-Hub-specific code paths, tables or branches. Its production systems
remain untouched (see `20-MIGRATION.md`).

## 8. Success criteria for MVP (proposed, owner to confirm — OQ-PRD-1)

- 100% of Tenant Zero transfer bookings from at least two sources arrive in Travel OS without
  manual re-typing, deduplicated, with source facts preserved.
- Every next-day arrival/departure has a job, an assignment and a pickup confirmation state
  visible on one screen; missing room numbers and permits are flagged before cut-off.
- Drivers execute jobs from the PWA; operations sees state changes within seconds.
- Every payment, refund, supplier cost and driver cost is a ledger posting; daily cash and
  outstanding receivables/payables reconcile.
- AI booking intake reaches an agreed precision on critical fields (dates, times, flight,
  pax, hotel) on a labelled Tenant Zero sample before it is allowed to pre-fill without
  review (thresholds: OQ-AI-2).
- Zero cross-tenant data access in the adversarial test suite (hard gate, every release).
