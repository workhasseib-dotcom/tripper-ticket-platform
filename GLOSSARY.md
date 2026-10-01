# Glossary

| Term | Meaning in Travel OS |
|---|---|
| Tenant | One travel company using Travel OS; the hard isolation boundary |
| Tenant Zero | Travel Hub Egypt, the first tenant, used to validate the generic product |
| Branch | An office/region inside a tenant; an authorization scope, not an isolation boundary |
| Membership | A user's relationship to a tenant (kind: staff, field, supplier, customer) |
| Scope | Which records a role assignment covers: GLOBAL, BRANCH, TEAM, ASSIGNED, OWN |
| Customer | The paying party (person or organization) |
| Traveller | A person who travels; may differ from the customer |
| Organization | A company: B2B partner, agency, corporate client |
| Booking | Commercial order of one customer for one trip; container of items |
| BookingItem | One sold service (transfer, tour, stay, …) with its price snapshot |
| ServiceSegment / Leg | A dated, executable part of an item (arrival leg, departure leg, tour day) |
| Reservation | A supplier-side confirmation for an item (hotel booking, boat seat) |
| OperationJob | The execution unit for one segment in operations |
| Assignment | Link of a job to a driver, rep, guide, vehicle or supplier, with acknowledgement |
| Manifest | Versioned list of jobs for a driver/supplier/day |
| Issue / Incident | Operational problem / safety-security event |
| Readiness | Result of deterministic rules saying whether a job can be dispatched |
| Selling price / Net cost | Price to the customer / cost from the supplier or internal cost |
| Markup / Discount / Commission / Margin | See `13-COMMERCE.md` §2 |
| Ledger / Journal entry | Double-entry financial truth; append-only postings |
| Receivable / Payable | Money owed to / by the tenant |
| Settlement | Payment that closes one or more open items |
| Base currency | Tenant's reporting currency; every ledger line also stored in it |
| Minor units | Integer amount in the currency's smallest unit (e.g. cents, piastres) |
| ExternalRecord | A provider's copy of an object (raw + normalized), keyed by provider and external id |
| ProviderAdapter | Code that translates one provider's data to the canonical model |
| Canonical model | Travel OS's provider-independent model (Booking, Customer, …) |
| Field ownership | Rule saying whether the provider or Travel OS owns a field on sync |
| Intake | Pipeline turning any input (provider, e-mail, WhatsApp, upload) into a reviewed booking |
| Typed action | A registered write operation with schema, permission, risk class, audit |
| AiRun / AiAction | One AI invocation / one AI-proposed typed action awaiting validation/approval |
| Risk class | LOW, MEDIUM, HIGH, CRITICAL — determines approval needs |
| Automation policy | Tenant-approved deterministic trigger → action rule |
| Outbox | Table where events are written in the same transaction as the change |
| RLS | PostgreSQL row-level security, used for tenant isolation |
| Magic link | One-time, short-lived, purpose-bound link for passwordless access |
| PWA | Progressive web app (installable web app) used by field staff |
