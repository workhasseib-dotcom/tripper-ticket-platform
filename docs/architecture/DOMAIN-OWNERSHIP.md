# Domain Ownership

Each fact has exactly **one owning module**. Other modules read it through the owner's
public service interface or subscribe to its events. No module writes another module's
tables. This prevents duplicate authority — the most expensive class of defect in travel
systems (two places that both "own" a price, a status or a customer).

## 1. External boundary

| System | Relationship |
|---|---|
| Travel Hub Egypt | **None.** No shared code, DB, credentials, customers or assets. A future link is an `integration_connection` to an external operator via a versioned API (DEC-003). |
| Suppliers (hotels, DMCs) | Tripper Ticket stores contracts, rates and offers it has received; the supplier remains the source of availability until confirmed in writing. |
| Payment providers (future) | Own payment execution. Platform records payment facts and references only. No card data (PCI scope avoided). |
| Ad platforms (MVP 3) | Own delivery and spend truth; platform imports spend and stores campaign mappings. |
| Email / WhatsApp providers (MVP 2) | Own delivery; platform owns content, consent and approval. |

## 2. Internal ownership

| Module (package) | Owns (authoritative) | Does NOT own |
|---|---|---|
| `core` | Money type, IDs, clock, errors, outbox, idempotency keys, reference-data framework | Any business record |
| `auth` | Users, credentials, sessions, MFA, business-entity memberships, roles, permissions | People as customers/contacts |
| `crm` | Customers (people & companies as buyers), **all contacts** (for customers, partners and hotels) and their consent, leads, opportunities, inquiries, tasks, follow-ups, conversations | Partner agreements, lead source/attribution |
| `partners` | Partner organizations, partner roles, partner lifecycle, partner agreements (commercial terms) | Hotel physical data, bookings |
| `hotels` | Hotel master: property facts, destination, room types, boards, market restrictions, notes, derived + override commercial status | Contract terms, rates, stop-sale periods, contacts (via `crm`) |
| `contracting` | Hotel contracts, contract lifecycle, contracted rates, allotments, stop-sale periods, contract documents | RFQ offers |
| `rfq` | Hotel requests (RFQ) incl. per-room occupancy, per-hotel request lines, supplier offers, offer verification & locking, stored pre-quote request status | Selling price, quote/booking status (display status is derived, STATE-MACHINES §4) |
| `bookings` | Quotes (client-facing selling price), bookings, booking lines, vouchers, fulfilment status | Supplier offer validity |
| `marketing` | Markets, market groups, segments, personas, marketing offers (`marketing_offer`, never priced), strategy briefs & revisions, experiments | Campaign execution |
| `campaigns` | Campaigns, channel mix, budgets, spend entries, campaign approvals | Creative assets |
| `content` | Content items & workflow, creative assets, versions, language variants, content calendar, brand-compliance checks | Performance data |
| `attribution` | Visitors, sessions, touchpoints, tracking links, promo/referral codes, `lead_attribution` (lead source + UNATTRIBUTED status), attribution records | Lead lifecycle |
| `affiliates` (MVP 2) | Affiliate programs, tracking assignments, payout calculation inputs | Payments |
| `corporate` (MVP 2) | Corporate accounts, travel policies, events/MICE projects | Hotel data |
| `finance` | Financial entries, commissions, payables, settlements, refunds, adjustments, FX snapshots, credit terms, financial periods, finance requests (pending approvals) | Selling price decisions |
| `documents` | File objects, storage keys, classifications, access grants | Business meaning of files |
| `analytics` | Read models, KPI definitions, snapshots | Any source truth (read-only) |
| `ai` | Prompts, AI runs, AI suggestions and their review state | Any commercial value |
| `integrations` | Connection configs, adapters, webhooks in/out, sync logs | Business records |
| `audit` (in `core`) | Append-only audit log | — |

## 3. Key authority rules

1. **Selling price** is owned by `bookings.quote_line`, set by an authorized human and
   approved via `bookings.quote.approve`. **Supplier cost** is owned by the VERIFIED
   `rfq.supplier_offer` (which may itself be derived from `contracting.contract_rate`,
   source `contract`). `quote_line.cost_*` is an immutable **snapshot** copied from the
   offer at quote approval, not a second authority. Once a non-DRAFT quote references an
   offer, the offer is locked; corrections create a superseding offer and a new quote.
   Neither AI output nor imported data sets a selling price.
2. **Hotel commercial status**: `hotels` computes `derived_status` from contract and
   stop-sale events published by `contracting`; an authorized user may set a separate
   `override_status` (SUSPENDED / ON_REQUEST) with reason and optional expiry. The
   recompute never touches the override. Date-bounded stop-sales are owned solely by
   `contracting.stop_sale`.
3. **Lead source** is owned by `attribution` (`lead_attribution`, `attribution_record`).
   `crm.lead` stores no source columns; CRM reads the source through the attribution public
   service. A lead with no touchpoint is `UNATTRIBUTED` or `SOURCE_PENDING` there.
4. **Commission** amounts are owned by `finance`, computed from agreement terms owned by
   `partners`/`affiliates` and booking-line facts (incl. `revenue_model_code`) owned by
   `bookings`.
5. **Contacts**: `crm` owns every contact record (for customers, partners and hotels).
   `partners` and `hotels` create and read contacts only through the `crm` public service.
   A person may also be an `auth.user`; the two are linked explicitly, never merged by
   email matching.
6. **Booking state** is owned by `bookings`; the RFQ pipeline status after a quote exists
   is a derived projection (STATE-MACHINES §4), never stored in `rfq`.

## 4. Communication between modules

- Synchronous: public TypeScript service interfaces exported from each package's
  `index.ts` (`packages/<module>/src/public/`). Importing a module's internals is a lint error.
- Asynchronous: domain events written to the `outbox` table in the same transaction as the
  change; the worker relays them to subscribers. Events are versioned
  (`rfq.offer.verified.v1`).
