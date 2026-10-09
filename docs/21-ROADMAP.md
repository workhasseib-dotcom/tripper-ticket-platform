# 21 — Phase Plan (Roadmap)

Status: phase **order** (transfer-first) approved by the owner (OD-21(h) / OD-14, 2026-10-01);
phase **scope** PROPOSED.

## 1. Challenge to the mission's draft order

The mission's order is reasonable for platform layers but delays the first **usable** result:
operations (Phase 5) comes before the transfer domain (Phase 6) it executes, communications
(Phase 10) come long after operations needs pickup confirmations, and finance (Phase 9) comes
after operations already creates costs and cash collections. AI intake (Phase 11) depends on
the canonical model and intake pipeline but can deliver value early in a review-only mode.

**Recommendation: build vertical slices around the job Tenant Zero does every day** — a
transfer booking arrives, becomes a job, is assigned to a driver, executed, communicated and
paid — then widen to tours, stays and packages.

## 2. Proposed phases and gates

Each phase ends with a gate: architecture/contract review for new modules, adversarial security
and money tests green, independent review, owner acceptance on the agreed demo.

| Phase | Name | Delivers | Depends on |
|---|---|---|---|
| **P0** | Architecture, contracts, repo foundation | This package → owner approval → contracts (OpenAPI, events, adapter, action registry) → monorepo skeleton, CI, local env, DB conventions, migration tooling | — |
| **P1** | Tenancy, identity, RBAC/scopes, audit, platform plumbing | Tenants/branches, users/memberships, sessions + MFA + magic links, roles/scopes policy engine, audit, outbox + worker, observability baseline, RLS framework + adversarial test harness | P0 |
| **P2** | Customer + canonical booking (transfer-first) + catalog-lite + supply master data | Human four-eyes approval requests (`23` §15a, needed by supplier rates and below-floor prices), file uploads, customers/travellers/contact points/consent, reference + tenant locations/zones/routes, transfer products and rates, **suppliers, drivers, vehicles** (master data), Booking/Item/Segment with transfer detail, manual booking entry, booking timeline, search (PostgreSQL) | P1 |
| **P3** | Integration Hub + intake (non-AI) | Connector framework, ExternalRecord, webhook inbox, structured import (CSV/XLSX), e-mail intake capture, dedup (exact + candidates), review queue, first real source connector after discovery | P2 |
| **P4** | Operations + field app (transfers) | Job generator (parts, runs), rules engine (readiness), Operations Control Center (today/tomorrow/arrivals/departures/unassigned), assignment (own drivers + supplier offers recorded by dispatcher), **minimal Reservations** (supplier confirmation for supplier-fulfilled transfers), manifests, driver PWA (incl. offline), issues, flight watch (provider OD-11) | P2 (P3 for real volume) |
| **P5** | Communication hub v1 + documents v1 + deterministic automation + **traveller "My Trip" v1** | Magic-link "My Trip" page (bookings, pickup info, vouchers, notifications) — moved forward because the owner wants travellers followed up and notified from the start; WhatsApp + e-mail connectors, templates (EN/AR/DE/RU), consent/opt-in, drafts + approval, delivery tracking; operational templates (pickup confirmation, room-number request, driver details, reminders); **transfer vouchers, name boards, manifests (PDF)**; **deterministic AutomationPolicies** (no AI) for operational messages | P4 |
| **P6** | Finance core + payments | Ledger, chart of accounts, receivables/payables, payments (manual + provider links), refunds (four-eyes), driver cash collection, supplier/driver cost accrual, FX rates, daily reconciliation | P2, P4 |
| **P7** | AI foundation + booking intake brain | AI gateway, context engine, AiRun/AiAction/approval inbox, knowledge base (pgvector), AI extraction in intake (review-first), command bar (read + propose), eval harness | P3, P5 |
| **P8** | CRM | Leads, inquiries, opportunities, tasks/follow-ups, customer timeline, segmentation, offers (manual) | P2, P5 |
| **P9** | Tours / activities / excursions | Products, departures/capacity, tour segments → jobs (guides), vouchers | P4, P6 |
| **P10** | Quotes, packages, stays/hotels | Quotation engine, package builder, pricing formulas, full reservations (hotel confirmations, amendments), supplier portal (read-only, then responses) | P6, P9 |
| **P11** | AI operations / CRM / sales intelligence + **AI assistants** (traveller concierge, driver assistant, staff copilot — `08` §14) | Ops brief, risk queue explanations, assignment suggestions, flight re-plan proposals, upsell recommender, message personalization (inside approved templates) | P7, P8, P10 |
| **P12** | Reporting + Management AI | Semantic metrics layer, dashboards, management Q&A with traceability, exports, Sheets export | P6, P8 |
| **P13** | Additional adapters (TripperTicket per OD-02, marketplaces per OD-17, B2B partner API) | Each after its discovery + contract | P3 (any time an API is confirmed) |
| **P14** | Travel Hub migration rehearsal | Discovery → mapping → dry runs → sign-off (`20`, `docs/migration/`). Discovery layer started 2026-10-02 in parallel with P1–P6 (WordPress read-only as a legacy source; passport numbers not migrated); dry runs need the P2–P6 tables | Dry runs: P2–P6 at minimum |
| **P15** | Full customer portal + tenant onboarding | Customer accounts, self-service package building and booking in the portal, support requests; self-service tenant provisioning, tenant admin, billing hooks | P1, P5, P6, P10 |

## Cross-cutting workstreams (not roadmap phases)

Workstreams run across phases and have their own progress metrics; they never change the phase table above
(owner, 2026-10-02/03: the approved phase table stays unchanged — no phase added, removed or renumbered; P15 remains
Full customer portal + tenant onboarding) and do not affect phase-weighted roadmap completion unless an approved
weighting model is introduced later.

| ID | Name | Delivers | Lands in / depends on |
|---|---|---|---|
| P14-J | Partner Connectivity / Integration Gateway | Capability matrix with evidence, canonical connector contract (draft, not frozen), capability ≠ policy model, credential binding + scope, read-only = no business-state mutation, reconciliation strategies, Travel Hub Partner API v1 (design only), connector lab; gates G0–G9 per connector (`docs/integrations/`) | P3/P13 for real connectors; live connectors after G7; Partner API after the Transfer go-live |
| UOI-1 | Universal Order Intake & AI Recognition | One canonical intake boundary for every channel (paste, WhatsApp, e-mail, PDF, CSV/XLSX, manual, partner API): deterministic recognition/extraction, validation, confidence, duplicate/conflict, review policy, provenance, tenant isolation — architecture + synthetic proofs (`docs/intake/`, `packages/intake`) | product build in **P3** (non-AI intake) and **P7** (AI); not part of P14 migration completion; P0 Transfer go-live keeps priority |

Adapters (P13) are pulled earlier as soon as a provider's official interface is confirmed —
the Integration Hub from P3 makes that a contained piece of work.

## 3. Phase 1 proposal (after P0 approval)

**Goal:** a secure, observable, multi-tenant foundation on which every later slice is built,
proven by tests before any business feature exists.

Scope:
1. Monorepo skeleton (`24-REPOSITORY-STRUCTURE.md`), CI pipeline with the gates of `19-TESTING.md` §3.
2. Database foundation: schemas, runtime roles, RLS framework (helpers + policy templates),
   composite-FK convention, migration tooling (SQL-first), data-classification registry.
3. Tenancy: tenant + branch + settings + provisioning command; platform admin (no tenant data).
4. Identity: users, memberships (kinds), invitations, password + TOTP/WebAuthn, server-side
   sessions per surface, magic-link primitive, rate limiting, account lifecycle.
5. Authorization: action registry, permission keys, roles from templates, scopes
   (GLOBAL/BRANCH/TEAM/ASSIGNED/OWN), policy engine, field-mask mechanism, route × role
   matrix generator.
6. Audit: append-only audit events in the same transaction; audit viewer (read-only).
7. Events: outbox, relay, consumer framework with inbox dedup, tracing propagation.
8. Observability baseline: logs, traces, metrics, error tracking, health endpoints, runbooks.
9. Staff console shell: login, tenant switcher, global search placeholder, navigation shell,
   settings for users/roles — no business modules yet.

Exit criteria: two-tenant adversarial suite green (isolation for every table × role), route ×
role matrix complete, session/MFA/magic-link security tests green, outbox atomicity and replay
tests green, independent security review PASS, owner demo accepted.

## 4. Build complexity (honest estimate)

This is a **large** product: roughly 22 bounded contexts, 4 front-end surfaces, a dozen
external connectors, double-entry finance, multi-tenant security and a governed AI layer.

| Scope | Team A: 3–4 senior engineers + product/ops input | Team B: owner + 1 engineer working with AI agents |
|---|---|---|
| P0 (contracts + skeleton after approval) | 3–5 weeks | 4–8 weeks |
| P1 foundation | 6–10 weeks (≈6 if WebAuthn and magic links move to P2) | 3–5 months |
| MVP for Tenant Zero transfers (P0–P6 + minimum of P7 intake), **total incl. P0/P1** | ≈ 9–12 months | ≈ 18–30 months |
| Full scope in this mission (P8–P15), additional | 9–15 months | not realistic without growing the team |

Assumptions: decisions answered on time (OD list), provider APIs available, Tenant Zero process
standardized. The real team is OD-15; the Team B range will be re-estimated from measured
P1 velocity rather than trusted up front.

These are ranges, not commitments: they move with team size, decisions (OD list), provider
API availability and how much of Tenant Zero's process is standardized. AI-assisted development
speeds up implementation, not decisions, discovery, testing or reviews.
