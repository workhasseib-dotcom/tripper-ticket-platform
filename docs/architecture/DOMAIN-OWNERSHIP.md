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
| `crm` | Customers (people & companies as buyers), contacts, leads, opportunities, inquiries, tasks, follow-ups, conversations | Partner agreements, attribution |
| `partners` | Partner organizations, partner roles, partner lifecycle, partner agreements (commercial terms) | Hotel physical data, bookings |
| `hotels` | Hotel master: property facts, destination, room types, boards, hotel contacts, hotel commercial status (CONTRACTED/ON_REQUEST/STOP_SALE/SUSPENDED) | Contract terms, rates |
| `contracting` | Hotel contracts, contract lifecycle, contracted rates, allotments, stop-sale periods, contract documents | RFQ offers |
| `rfq` | Hotel requests (RFQ), per-hotel request lines, supplier offers, offer verification, RFQ workflow | Selling price, bookings |
| `bookings` | Quotes (client-facing selling price), bookings, booking lines, vouchers, fulfilment status | Supplier offer validity |
| `marketing` | Markets, market groups, segments, personas, offers, strategy briefs, experiments | Campaign execution |
| `campaigns` | Campaigns, channel mix, budgets, spend entries, campaign approvals | Creative assets |
| `content` | Content items & workflow, creative assets, versions, language variants, content calendar, brand-compliance checks | Performance data |
| `attribution` | Visitors, sessions, touchpoints, tracking links, promo/referral codes, attribution records | Lead lifecycle |
| `affiliates` (MVP 2) | Affiliate programs, tracking assignments, payout calculation inputs | Payments |
| `corporate` (MVP 2) | Corporate accounts, travel policies, events/MICE projects | Hotel data |
| `finance` | Financial entries, commissions, payables, settlements, refunds, adjustments, FX snapshots | Selling price decisions |
| `documents` | File objects, storage keys, classifications, access grants | Business meaning of files |
| `analytics` | Read models, KPI definitions, snapshots | Any source truth (read-only) |
| `ai` | Prompts, AI runs, AI suggestions and their review state | Any commercial value |
| `integrations` | Connection configs, adapters, webhooks in/out, sync logs | Business records |
| `audit` (in `core`) | Append-only audit log | — |

## 3. Key authority rules

1. **Selling price** is owned by `bookings.quote_line`, set by an authorized human.
   Supplier cost is owned by `rfq.supplier_offer` (verified) or `contracting.contract_rate`.
   Neither AI output nor imported data sets a selling price.
2. **Hotel commercial status** is owned by `hotels`; it is *derived-with-override*:
   `contracting` publishes contract state changes; `hotels` computes status and allows an
   authorized manual override (e.g. `STOP_SALE`) with reason and audit.
3. **Lead source** is owned by `attribution`; `crm.lead` stores a reference to the
   attribution record created at capture, never a free-text copy as the authority.
4. **Commission** amounts are owned by `finance`, computed from agreement terms owned by
   `partners`/`affiliates` and booking facts owned by `bookings`.
5. **A person** may exist as a `crm.contact`, a `partners` contact, and an `auth.user`.
   These are different roles of different records linked by explicit relations, never merged
   by email matching.

## 4. Communication between modules

- Synchronous: public TypeScript service interfaces exported from each package's
  `index.ts` (`packages/<module>/src/public/`). Importing a module's internals is a lint error.
- Asynchronous: domain events written to the `outbox` table in the same transaction as the
  change; the worker relays them to subscribers. Events are versioned
  (`rfq.offer.verified.v1`).
