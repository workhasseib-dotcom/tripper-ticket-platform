# 03 — Bounded Context Map and Domain Model

Status: PROPOSED. This document defines **what the business objects are and who owns them**.
Tables are in `04-ERD.md`, lifecycles in `23-STATE-MACHINES.md`, events in `07-EVENTS.md`.

## 1. Design decision: service types are plug-ins, not separate booking systems

The mission lists Transfer, Tour, Hotel and Package as possible bounded contexts. If each owned
its own "booking", the platform would get four incompatible booking models, four payment
paths and four operations flows. Instead:

- **Booking** owns the commercial container (who bought what, from which source, for how
  much) and a generic **BookingItem** (one sold service).
- Each **service type** (transfer, tour/excursion/activity, stay, package, extra, guide,
  ticket/permit) is a **service-type module** that contributes: catalog definitions, the
  type-specific detail of an item, validation rules, operational job templates, document
  templates and AI knowledge. The core treats them through one `ServiceType` interface.
- **Operations** executes **ServiceSegments** (the dated, executable parts of an item, such as
  the arrival and departure legs of a transfer) as **OperationJobs**, regardless of type.

This keeps one booking, one money flow and one operations engine, while travel specifics stay
explicit (ADR-0024).

## 2. Context map

```mermaid
flowchart TB
  subgraph Foundation
    TEN[Tenancy]
    IAM[Identity & Access]
    AUD[Audit]
    RUL[Rules Engine]
    EVT[Events / Outbox]
  end
  subgraph Core[Travel core]
    CUS[Customer]
    CAT[Catalog & Pricing]
    SUPLY[Supply<br/>suppliers · drivers · guides · vehicles]
    SAL[Sales & CRM<br/>leads · inquiries · opportunities · tasks]
    QUO[Quotation & Packaging]
    BKG[Booking]
    OPS[Operations]
  end
  subgraph ServiceTypes[Service-type modules]
    TRF[Transfer]
    TOUR[Tour / Activity / Excursion]
    STAY[Stay / Hotel]
    PKG[Package]
  end
  subgraph Money
    COM[Commerce / Payments]
    FIN[Finance / Ledger]
    FX[FX rates]
  end
  subgraph Engagement
    CMM[Communication]
    DOC[Documents & Files]
  end
  subgraph Edges
    INT[Integration Hub]
    INK[Intake]
    SRCH[Search]
    REP[Reporting]
    AI[AI Brain]
    WF[Workflow / Automation]
  end

  INT -->|external records| INK
  INK -->|commit canonical| BKG
  INK --> CUS
  SAL --> QUO --> BKG
  BKG --> OPS
  CAT --> QUO
  CAT --> BKG
  SUPLY --> OPS
  TRF & TOUR & STAY & PKG -. plug into .-> CAT & BKG & OPS
  BKG --> COM --> FIN
  OPS --> FIN
  FX --> FIN
  BKG & OPS & SAL --> CMM
  BKG & OPS & FIN --> DOC
  AI -. reads via queries · proposes via actions .-> Core
  WF -. reacts to events · invokes actions .-> Core
  REP -. read models from events .-> Core
  SRCH -. projections .-> Core
```

Relationship types: **upstream → downstream** arrows. Integration Hub and Intake form an
**anti-corruption layer** in front of the core: no provider model crosses it.

| Context | Owns (aggregates) | Depends on | Publishes |
|---|---|---|---|
| Tenancy | Tenant, Branch, TenantSettings, FeatureFlag, TenantBranding | — | tenant.* |
| Identity & Access | User, Membership, Role, RoleAssignment, Team, Session, Credential, MfaFactor, ApiClient, MagicLink | Tenancy | user.*, membership.*, session.* |
| Audit | AuditEvent (append-only) | — (written by all) | — |
| Rules Engine | RuleSet, Rule, RuleEvaluation | Tenancy | rule.violated |
| Customer | Customer, Traveller, ContactPoint, Organization (B2B partner/company), Consent, CustomerPreference | Tenancy | customer.*, consent.* |
| Catalog & Pricing | Product, ProductVariant, ServiceType registry, Route, Location, PriceList, Rate, Markup rules, Commission rules | Supply (supplier refs) | catalog.*, rate.* |
| Supply | Supplier, SupplierContract, SupplierRate, Driver, Representative, Guide, Vehicle, Availability/Blackout | Tenancy | supplier.*, driver.* |
| Sales & CRM | Lead, Inquiry, Opportunity, FollowUp, Task, Offer (upsell) | Customer, Catalog | lead.*, inquiry.*, offer.* |
| Quotation & Packaging | Quote, QuoteVersion, QuoteLine, PackageTemplate, PricingFormula | Catalog, Customer, FX | quote.* |
| Booking | Booking, BookingItem, ServiceSegment, BookingTraveller, Reservation (supplier confirmation), BookingChange | Customer, Catalog, Quote | booking.*, booking_item.*, segment.* |
| Operations | OperationJob, Assignment, Manifest, Issue, Incident, FlightWatch | Booking, Supply | job.*, assignment.*, issue.*, flight.* |
| Commerce / Payments | PaymentIntent, Payment, Refund, PaymentLink, ProviderTransaction, CashCollection | Booking, Customer | payment.*, refund.* |
| Finance / Ledger | LedgerAccount, JournalEntry, JournalLine, Receivable, Payable, Settlement, Commission, FinancialPeriod | Commerce, Booking, Operations, FX | ledger.*, settlement.* |
| FX | Currency, ExchangeRate | — | fx.rate_published |
| Communication | Conversation, Message, MessageTemplate, TemplateVersion, ChannelAccount, Notification, DeliveryReceipt | Customer, Booking, Operations | message.*, conversation.* |
| Documents & Files | File, DocumentTemplate, DocumentTemplateVersion, GeneratedDocument (voucher, invoice, receipt, itinerary, name board, quote PDF) | Booking, Finance | document.* |
| Integration Hub | Integration (connector instance), ExternalRecord, ExternalMapping, SyncRun, WebhookInbox, FieldOwnershipPolicy | Tenancy | integration.*, external_record.* |
| Intake | IntakeItem, ExtractionResult, IntakeProposal, DuplicateCandidate | Integration, Customer, Booking, AI | intake.* |
| Workflow / Automation | AutomationPolicy, WorkflowRun, ScheduledTrigger | Events, Actions | automation.* |
| AI Brain | AiRun, AiAction (proposal), AiApproval, KnowledgeSource, KnowledgeChunk, AiMemory (customer/conversation), AgentDefinition, AiPolicy | everything via queries/actions | ai.* |
| Reporting | Read models, metric definitions, snapshots | events | — |
| Search | Search projections | events | — |

## 3. Core entities (by context)

Notation: **(A)** aggregate root · **(E)** entity inside an aggregate · **(V)** value object.
Every tenant-owned entity has `tenant_id`. Only the attributes that define the model are
listed; full columns are in `04-ERD.md`.

### 3.1 Tenancy, identity, access
- **Tenant (A)**: legal name, display name, base currency, default locale(s), time zone,
  status (`23` §1), data-region tag, plan/features.
- **Branch (E)**: office/region within a tenant (e.g. Hurghada, Sharm El Sheikh); used by
  scoped authorization.
- **User (A)**: global identity (e-mail, name, status). A user can belong to several tenants
  through **Membership (A)** (status, branch, teams). Internal staff, drivers, supplier users and
  portal customers are users with different **membership kinds** (`staff`, `field`,
  `supplier`, `customer`) and different surfaces.
- **Role (A)** with **Permission (V)** set; **RoleAssignment (E)** binds a role to a membership
  with a **scope** (`GLOBAL`, `BRANCH`, `TEAM`, `ASSIGNED`, `OWN`) (`06-AUTHORIZATION.md`).
- **Session (A)**, **Credential**, **MfaFactor** (TOTP/WebAuthn), **MagicLink** (one-time,
  purpose-bound, short-lived), **ApiClient** (integration credentials, scoped).

### 3.2 Customer
- **Customer (A)**: the paying party — a person or an **Organization** (B2B partner, agency,
  corporate). Holds contact points, consents, preferences, tags, language.
- **Traveller (A)**: a person who travels (may or may not be the customer). Travellers are
  linked to bookings; minimal PII by default; passport data only where a rule requires it.
- **ContactPoint (E)**: phone / e-mail / WhatsApp, verified flag, preferred flag.
- **Consent (E)**: purpose (operational messages, marketing), channel, source, timestamp,
  withdrawal.
- **CustomerPreference (E)**: structured preferences (language, child seat, dietary) — never
  free-text inference of sensitive attributes (`08-AI-BRAIN.md` §7).

### 3.3 Catalog, pricing, supply
- **Location (A)**: airports (IATA), hotels, ports, cities, points of interest; geo point,
  zone, time zone.
- **Route (A)** (transfer): origin zone → destination zone, distance/duration estimate,
  permit/passport requirement flags (rules input).
- **Product (A)** with **ProductVariant (E)**: a sellable service definition (e.g. "Private
  Luxor day trip", "Hurghada airport → hotel private transfer, minivan"), service type,
  duration, inclusions, policies, languages, capacity rules.
- **PriceList / Rate (A)**: selling rates per product variant, date range, pax band, vehicle,
  currency; **Markup rule**, **Commission rule**, **Discount rule**.
- **Supplier (A)**: hotels, transport companies, boat operators, guides' agencies; contracts,
  **SupplierRate** (net cost), payment terms, contacts, portal users.
- **Driver / Representative / Guide (A)**: field staff (own or supplier-employed), licences,
  languages, vehicle link, availability.
- **Vehicle (A)**: type, capacity (pax/luggage), plate, owner (own/supplier).

### 3.4 Sales & CRM, quotation
- **Lead (A)**: an unqualified contact or request; source, channel, owner.
- **Inquiry (A)**: a qualified travel request with dates, party, destinations, services wanted.
- **Opportunity (A)**: a pipeline object with expected value, stage, owner (B2B and
  high-value).
- **FollowUp / Task (A)**: due-dated actions linked to any record.
- **Offer (A)**: a proposed additional service (upsell) for an existing booking/customer, with
  outcome tracking (sent, accepted, rejected + reason, revenue, margin).
- **Quote (A)** → **QuoteVersion (E)** → **QuoteLine (E)**: multi-service quotation with selling
  price, net cost, markup, discount, commission, tax (where applicable), margin; validity;
  approval; acceptance converts it into a booking without re-entry.
- **PackageTemplate (A)**: component recipe (transfer + stay + tours + extras) with pricing
  formula and date rules.

### 3.5 Booking (canonical)
- **Booking (A)**: the commercial order of one customer for one trip. Fields: reference,
  customer, source (`source_channel`, `integration_id`, `external_record_id` refs), status,
  currency, totals (selling, cost, margin — derived snapshot, finance is authoritative),
  payment status (derived from Finance), lead traveller, notes, tags.
- **BookingItem (E)**: one sold service. Service type, product/variant ref (nullable for
  ad-hoc), supplier, quantities (adults/children/infants), price snapshot (selling, net cost,
  markup, commission, discount — each `amount_minor` + currency), status, type-specific
  detail (transfer detail, tour detail, stay detail), required-data checklist results.
- **ServiceSegment (E)**: a dated executable part of an item — e.g. *arrival transfer
  2026-11-03 14:20 HRG → Hotel X*, *departure transfer 2026-11-10*, *Luxor tour day*. Holds
  local date/time + zone, origin/destination location refs, flight ref, pax count, special
  requirements. Operations creates **one OperationJob per executable segment**.
- **BookingTraveller (E)**: traveller ↔ booking (+ optional ↔ item/segment), lead flag,
  age band.
- **Reservation (E)**: a supplier-side confirmation (hotel booking, boat seat, guide) with
  supplier reference, status, confirmation document.
- **BookingChange (E)**: append-only record of amendments (who, what, before/after, source:
  provider, staff, AI-approved action).

Identity/dedup: `(tenant_id, provider, external_booking_id)` is unique in the Integration Hub;
Intake adds fuzzy duplicate detection (same lead traveller + overlapping dates + same
flight/route) producing **DuplicateCandidate** records for human resolution (`10` §6).

### 3.6 Operations
- **OperationJob (A)**: execution unit for one segment — scheduled local time + zone, pickup
  and drop-off, pax, flight, required resources (vehicle type, driver language, guide), status
  (`23` §6), risk level, readiness checklist (rules engine output), dispatch cut-off.
- **Assignment (E)**: job ↔ driver/rep/guide/vehicle/supplier with its own acknowledgement
  state; reassignment is a new assignment (history preserved).
- **Manifest (A)**: a generated, versioned list of jobs for a driver/supplier/date.
- **Issue (A)**: an operational problem (missing data, flight change, no-show, complaint,
  vehicle breakdown) with severity, owner, SLA, resolution.
- **Incident (A)**: a safety or security event (accident, injury, theft) — separate, restricted
  access.
- **FlightWatch (E)**: flight number + date being monitored; status changes raise events.

### 3.7 Money
- **PaymentIntent (A)**: an expectation to collect (link, deposit schedule).
- **Payment (A)**: money actually received (card, bank, cash collected by driver, B2B
  transfer) — immutable once settled; corrections by reversal.
- **Refund (A)**: money returned; four-eyes approval; references the payment.
- **CashCollection (E)**: cash recorded by a driver on a job; remains *unreconciled* until
  handed over and confirmed by finance.
- **LedgerAccount (A)**, **JournalEntry (A)** with balanced **JournalLine (E)**s: the financial
  truth (double-entry, append-only).
- **Receivable / Payable (A)**: open items per customer / supplier / driver, settled by
  **Settlement (A)**.
- **Commission (E)**: agent/partner/staff commission accruals.
- **ExchangeRate (A)**: pair, rate, source, timestamp, type (reference / booking / settlement).

### 3.8 Communication and documents
- **Conversation (A)**: a thread with a party on one channel, linked to customer/booking.
- **Message (A)**: direction, channel, template + version, language, author (user / AI draft
  approved by user / system automation), delivery state (`23` §9), provider message id.
- **MessageTemplate (A)** → **TemplateVersion (E)**: per tenant, per language, channel-specific
  (WhatsApp template approval status tracked).
- **Notification (A)**: internal alert to users.
- **File (A)**: private object with classification (e.g. `passport`, `voucher`,
  `supplier_invoice`), retention class, access log.
- **GeneratedDocument (A)**: rendered from a template version with input snapshot + hash.

### 3.9 Integration, intake, automation, AI
- **Integration (A)**: one configured connector instance per tenant (provider, credentials ref,
  mapping config, field-ownership policy, health, rate limit).
- **ExternalRecord (A)**: one provider object (provider + external id + type), last payload
  hash, raw payload (encrypted), normalized snapshot, sync state, errors, last synced at, link
  to canonical entity.
- **SyncRun (A)**, **WebhookInbox (E)** (raw receipt, signature result, idempotency key).
- **IntakeItem (A)**: anything that may become a booking (provider record, e-mail, WhatsApp
  message, upload, paste, form) → **ExtractionResult** (fields + per-field confidence +
  evidence spans) → **IntakeProposal** (proposed canonical changes) → committed or rejected.
- **AutomationPolicy (A)**: tenant-approved deterministic automation (e.g. "send pickup
  confirmation template X 24 h before arrival for confirmed jobs with driver assigned").
- **AiRun (A)**: one AI invocation (agent, task, model, prompt version, context references,
  tokens, cost, latency, outcome).
- **AiAction (A)**: a proposed typed action with risk class, payload, rationale, evidence
  references, approval state (`23` §11).
- **KnowledgeSource / KnowledgeChunk**: tenant knowledge documents and their embeddings.
- **AiMemory**: structured, typed memory items (customer memory, conversation summary) with
  provenance — never the source of truth for business facts.

## 4. Cross-context invariants (non-negotiable)

1. A BookingItem's price snapshot never changes silently: amendments create a BookingChange
   and, if money is affected, financial postings.
2. An OperationJob cannot be dispatched while any **blocking** readiness rule fails (e.g.
   departure without room number, permit-required route without passport data).
3. A Payment, Refund, JournalEntry, AuditEvent, BookingChange, Message (sent) and
   ExternalRecord payload version are **append-only**; corrections are new records.
4. Provider-owned fields of a canonical booking change only through the Integration Hub's
   field-ownership policy; Travel-OS-owned fields are never overwritten by a sync
   (`11-TRIPPERTICKET.md` §4).
5. No entity references an entity of another tenant (composite foreign keys).
6. AI output becomes data only through an approved typed action; AiAction records keep the
   proposal, evidence, approver and result.
