# 08 — AI Brain Architecture

Status: PROPOSED (ADR-0009, ADR-0010, ADR-0026). Governance, risk classes and approval are in
`09-AI-GOVERNANCE.md`.

## 1. What the AI Brain is

A layer that **reads** the operation through authorized queries, **reasons** over it with
models and deterministic analytics, and **proposes** typed actions — inside each tenant, on
behalf of a user or an approved policy. It is not a chatbot and not a source of truth.

```
                ┌───────────────────────── AI BRAIN ─────────────────────────┐
 user / event ─►│ Orchestrator (agent + task router)                          │
                │   ├─ Context Engine ── typed read tools ──► query services   │──► PostgreSQL (RLS)
                │   ├─ Knowledge retrieval (pgvector, tenant-scoped)           │
                │   ├─ Deterministic analytics (SQL metrics, rules results)    │
                │   ├─ AI Gateway ── provider adapters (model class, budget)   │──► model providers
                │   └─ Action composer ── typed action proposals ─► AiAction   │
                └──────────────────────────────┬──────────────────────────────┘
                                               ▼
                         Action/Approval Engine (09) ─► typed command ─► audit + events
```

## 2. Components

| Component | Responsibility |
|---|---|
| **Orchestrator** | Routes a request (command bar text, event, schedule) to an agent and task; enforces the agent's tool allow-list, budget and timeout; records an `AiRun` |
| **Context Engine** | Builds a typed **context bundle** (WHO/WHAT/WHEN/WHERE/WHY/STATUS) from real records via read tools; every fact carries a reference `(type, id, version)` |
| **Domain intelligences** | Booking, Operations, Customer, Sales, Revenue, Communication, Document, Risk/Exception — each a set of tools + prompts + deterministic helpers for its domain |
| **Knowledge** | Tenant knowledge base (SOPs, policies, product descriptions, FAQs, supplier terms) chunked and embedded in pgvector; retrieval filtered by tenant (RLS) and by classification |
| **AI Gateway** | Provider-agnostic interface: `complete`, `extract(schema)`, `embed`, `classify`; per-task model class, budget, latency target, data policy, retries, fallbacks, cost metering |
| **Action composer** | Turns the model's intent into a **typed action proposal** validated against the action's JSON Schema; never free-form writes |
| **Evaluation harness** | Golden datasets, regression evals per prompt/model version, grounding checks |

## 3. Context Engine

The context bundle is structured data, not a prompt dump:

| Dimension | Resolved from |
|---|---|
| WHO | Customer, travellers, staff member asking, driver, supplier, company (with permission masks applied) |
| WHAT | Booking, items, segments, jobs, payments, issues, offers |
| WHEN | Local times + zones of arrivals, departures, pickups, check-ins, tours, deadlines, cut-offs |
| WHERE | Locations (airport, hotel, city, route, zone) with time zone |
| WHY | Customer intent (inquiry text, conversation), operational requirements (rules) |
| STATUS | Current state machine values, payment status (derived), assignment/acknowledgement, communication state, open issues, rule violations |

Rules:
1. Facts come only from tool results. The model is instructed to cite references; the
   **grounding validator** checks that every entity id, date, time, amount and name in an answer
   or proposal exists in the context bundle (or in the referenced records). Ungrounded claims
   are removed or the answer is marked "cannot verify".
2. Context is minimal per task (data minimization); PII fields are included only when the task
   needs them and the requesting user may see them.
3. Untrusted content (inbound e-mail/WhatsApp text, provider notes, uploaded documents) is
   passed as **quoted data**, never merged into instructions (`09` §6).

## 4. AI booking intake (the first AI capability to build)

```
source (provider record · e-mail · WhatsApp · upload · paste · API)
  → IntakeItem (raw stored, encrypted)
  → Extraction
       1. deterministic parser if the source is structured (provider adapter, CSV, known e-mail template)
       2. otherwise AI extract(schema = CanonicalBookingDraft) with per-field confidence + evidence span
  → Normalization (locations via gazetteer, airports by IATA, flight number format, dates in local tz,
                   pax bands, phone E.164, currency)
  → Validation (rules engine: required fields per service type, impossible values)
  → Duplicate detection (exact external id; fuzzy: lead traveller + date overlap + flight/route + hotel)
  → IntakeProposal (fields, confidence, missing info, duplicates, questions to ask)
  → intent: NEW / AMEND / CANCEL (amendments and cancellations target an existing booking)
  → COMMIT automatically only when ALL auto-commit conditions in 23 §10 hold (single definition);
     amendments/cancellations follow 23 §10.1 (unauthenticated channels → always review)
     otherwise NEEDS_REVIEW (human edits/accepts; edits feed the eval dataset)
```

Intake idempotency: provider records by `(provider, external_id, version)`; e-mails by
`Message-ID` + body hash; WhatsApp by provider message id; uploads by file hash.

Critical fields (never committed on low confidence): service date, local time, pickup/drop-off
location, flight number/date, pax counts, lead traveller name, hotel, price/currency (when
present). Detected items: source, legs (arrival/departure), adults/children/infants, flight,
hotel, service, special requirements, missing information.

## 5. Operations Brain

Deterministic first, AI second:
- **Rules engine** computes readiness per job (missing room number, missing flight, permit
  required, pax exceeds vehicle capacity, driver conflict = overlapping assignments with travel
  time between locations, supplier unconfirmed, pickup inside cut-off).
- **Risk scoring** combines rule results, time to service, flight status, acknowledgement
  status (deterministic formula, configurable weights).
- **AI layer** explains, prioritizes and proposes: assignment suggestions (constraint-based
  candidate list from SQL, AI ranks with reasons), re-plans after flight changes, message
  drafts, and the **Daily Operations Brief** (generated from a fixed query set; every line links
  to records).
- Outputs: Operations Inbox, Risk Queue, Missing Information Queue, Assignment Suggestions,
  Daily Brief — all backed by queries, so they work even if the AI provider is down.

## 6. CRM, Sales and Revenue intelligence

- **Customer timeline** is a read model of events (bookings, messages, payments, complaints,
  offers) — deterministic, not AI-generated.
- **Segmentation features** computed in SQL: repeat, value tier, party type (family/couple/
  group from pax mix), destinations, services bought, recency. AI adds *interests* only from
  explicit signals (services bought, stated preferences, inquiry text) with provenance.
- **Upsell recommender**: candidate generation is deterministic (products available at the
  customer's location, inside their stay dates, compatible with party size, not already
  bought, operationally feasible given capacity/cut-offs, margin above floor); the model ranks
  and writes the offer draft in the customer's language. Output = `Offer` draft → human
  approval → send → outcome tracked (conversion, rejection reason, revenue, margin).
- **Revenue intelligence**: margin by source/service/route/period computed from ledger; AI
  explains variance with references to the underlying numbers.

## 7. Sensitive attributes

The AI Brain does not infer or store sensitive personal attributes (health, religion,
ethnicity, political views, sexual orientation, financial hardship) unless a customer states a
need that is operationally required (e.g. wheelchair access), in which case it is stored as a
structured, purpose-bound requirement with restricted visibility — never as a profiling tag.

## 8. Communication intelligence

- Drafts from **templates + personalization**: the template version fixes the legal/operational
  content; the model fills variables and adjusts tone/language within limits.
- Languages: EN, AR, DE, RU initially; locale-aware formatting of dates/times/amounts; RTL for
  Arabic. Translations of template bodies are human-approved template versions; free-form AI
  replies in a language the approver cannot read are flagged for review.
- Inbound classification: intent (booking request, change, question, complaint), linked
  booking/customer, urgency, language → routes to intake, support or operations.

## 9. Management AI (ask the business)

Questions are answered from a **semantic metrics layer**, not free-form SQL on raw tables:
- Metrics are defined once (`bookings_count`, `gross_revenue`, `net_revenue`, `margin`,
  `receivables_outstanding`, `payables_outstanding`, `conversion_rate`, `jobs_at_risk`, …) with
  dimensions (date, source, service type, branch, salesperson, route, supplier).
- The model maps the question to metric + filters + dimensions (validated against the
  catalogue); the system runs the query under the user's authorization; the answer shows the
  numbers, the definition and a link to the underlying rows (**traceability**).
- Questions outside the catalogue get "not available yet" + a request to add the metric —
  rather than an invented number. A restricted, read-only, RLS-bound text-to-SQL "explore"
  mode over curated reporting views is a later, opt-in feature (OQ-AI-5).

## 10. Agents

Specialized agents share the context engine but have **explicit tool allow-lists**:

| Agent | Can read | Can propose (risk ≤) | Cannot |
|---|---|---|---|
| Booking Agent | intake items, bookings, customers, catalog | create booking from intake (MEDIUM), amend/cancel booking (HIGH), questions to customer (HIGH: send) | refunds, prices outside rate rules |
| Operations Agent | jobs, segments, drivers, vehicles, flights, rules | assignment proposals (MEDIUM), pickup changes (HIGH), driver/customer messages (HIGH) | finance |
| CRM Agent | customer timeline, preferences, consents | tasks, follow-ups (MEDIUM), memory items (LOW) | messages without consent |
| Sales Agent | catalog, availability, booking context, margins (if permitted) | offers, quotes (MEDIUM; send = HIGH) | price below floor, refunds |
| Revenue Agent | ledger read models, metrics | analyses (LOW) | any write except notes/tasks |
| Customer Support Agent | conversation, own booking context | reply drafts (HIGH: send), issue creation (MEDIUM) | cancellations, refunds (proposal → finance) |
| Content Agent | catalog, knowledge | product description drafts (MEDIUM) | publishing |
| Traveller concierge | the verified customer's own booking(s) via the portal pool, published catalog/prices, tenant destination knowledge | reply in the same conversation, or hand the conversation over to staff with a structured note (`09` §4a) | anything with side effects, other customers' data, internal notes/costs |
| Driver assistant | the driver's own assigned jobs/run, flight status of those jobs, SOPs | issue reports (MEDIUM, as the driver) | other jobs, customer data beyond the assignment, job changes |
| Management Analyst | metrics layer | reports (LOW) | operational writes |

## 11. Memory model

| Memory | Store | Lifetime |
|---|---|---|
| Operational state | PostgreSQL domain tables (authoritative) | business retention |
| Booking context | Built per request from records | not stored (references logged in AiRun) |
| Customer memory | `ai.memory_item` (structured, typed, provenance, editable/deletable, consent-aware) | until customer erasure / expiry |
| Conversation memory | Conversation messages + rolling summary item | per retention class |
| Tenant knowledge | `ai.knowledge_source` + chunks (pgvector) | versioned |

Vector retrieval is supplementary: it finds relevant text; it never decides a fact that exists
in a domain table.

## 12. Provider abstraction

`AIProvider` interface implemented per provider (e.g. Anthropic, OpenAI, Google; local models
later). Each **task** declares: model class (`fast`, `balanced`, `reasoning`, `embedding`,
`vision`), max cost per run, latency target, required capabilities (tool use, structured
output, vision), and **data policy** (allowed providers/regions, PII allowed or redacted,
zero-retention required). Routing picks a provider/model meeting the policy; fallbacks only to
providers that satisfy the same policy. Model and prompt versions are recorded per run, and a
change of either triggers the eval suite before rollout. (Which providers are allowed is
owner decision OD-07.)

## 13. Evaluation and quality

- Golden datasets per capability (Tenant Zero samples, anonymized): intake extraction,
  duplicate detection, classification, upsell relevance, brief accuracy.
- Metrics: field-level precision/recall for critical fields, grounding violations (must be 0),
  approval rate, edit distance between draft and sent, override reasons, latency, cost.
- Release gate: a new model/prompt version ships only if it does not regress the golden set
  beyond agreed thresholds (OQ-AI-2).

## 14. AI assistants for every party (owner direction, 2026-10-01)

The owner wants the AI to help **travellers, drivers and staff**, not only the back office. All
three are front-ends of the same AI Brain (same context engine, governance and tenant
boundary); no separate AI service is needed to deliver them.

| Assistant | Where | What it does | What it never does on its own |
|---|---|---|---|
| **Traveller concierge** | "My Trip" portal, WhatsApp (customer-initiated conversations) | Answers about the traveller's **own** trip from real records (pickup time, driver details when released, vouchers, what is included); follow-up and confirmation notifications; helps build a **package** and request a **quote** from catalog products with prices from the pricing engine; **destination guide**: the city, history and civilization, sights, entertainment, shopping — from the tenant's approved knowledge base | Commit a price outside the price list, give discounts, change or cancel bookings, promise refunds, invent facts — each becomes a request/proposal to staff |
| **Driver assistant** | Field PWA | Today's run in order, navigation hand-off, flight status for their pickups, customer language phrases, what to do on delay/no-show (from SOPs), quick issue reporting by voice/text | See other drivers' jobs or customer data beyond the assignment; change jobs |
| **Staff copilot** | Console command bar | Everything in §2–§10 for sales, reservations, operations, finance and management | Act beyond the user's permissions (`06` §6) |

Rules specific to the traveller concierge (approved by the owner as OD-22, 2026-10-01):
1. Replies to a **customer-initiated** question may be sent directly when the answer is
   (a) a fact about that customer's own trip taken from records, (b) content from the tenant's
   approved destination knowledge, or (c) a price produced by the pricing engine for a
   published product — all with grounding checks (§3) and in the customer's language.
2. Anything that creates an obligation (custom price, discount, group rate, hotel availability
   not in inventory, amendment, cancellation, refund, complaint resolution) is handed to staff
   as an inquiry, quote request or Issue, and the customer is told a person will confirm.
3. Proactive (business-initiated) messages remain template-based (`15` §4); follow-ups may be
   automated by policy (owner decision 2026-10-01; templates are the architect's safeguard).
4. Destination content is curated per tenant and versioned; the concierge never presents
   unverified opening hours, prices of third-party venues or safety advice as fact — it labels
   such content with its source and date, or says it cannot confirm.
5. The concierge only knows the identity that opened the conversation: a magic-link session, or
   a WhatsApp number that is a **verified contact point** of the booking's customer. A number
   linked to several bookings or shared (agency, group leader) must disambiguate by booking
   reference before any trip detail is shown; sensitive details (room number, driver phone,
   documents) are shown only behind the magic link, never in WhatsApp replies.

