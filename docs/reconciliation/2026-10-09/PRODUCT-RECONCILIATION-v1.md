# TRIPPER TICKET / TRAVEL OS — PRODUCT RECONCILIATION (v1)

- **Prepared:** 2026-10-09 by the Travel OS session (Tripper Ticket product lead). READ-ONLY reconciliation: nothing was changed in any product repository.
- **Companion:** FEATURE-REGISTRY-v1.md (51 features).
- **Evidence key:** VERIFIED = checked in this session today; RECORDED = taken from the repository's own records; INFERRED = stated as inference.

## 0. Visibility limit (read first)

- This session runs in the cloud and **cannot read `D:\`**. The canonical repository named by the owner, `D:\tripper-ticket-platform`, has NOT been inspected.
- Everything below comes from the copies this session itself built and still holds:
  - `scratchpad/tripper-ticket-platform`;
  - `scratchpad/travel-os`, plus the worktrees `p14j` and `uoi1`;
  - `scratchpad/tripper-website-prototype`.
- These copies have **no Git remote**. They exist only in this ephemeral container and in the bundles the owner imported earlier.
- A read-only inventory of the owner's machine (integrity-inventory-20261009T190659Z) saw `D:/tripper-ticket-platform` with **branch main only**.

**Run on the owner's machine to establish the canonical HEAD (read-only):**

```
cd D:\tripper-ticket-platform
git status --porcelain | Measure-Object -Line
git branch -a ; git log --oneline -12 ; git rev-parse HEAD
git merge-base --is-ancestor 97654d0412ff47e1d713717f62bdac5f715556aa HEAD; echo $LASTEXITCODE   # 0 = money gate commit present
git merge-base --is-ancestor 0817f85 HEAD; echo $LASTEXITCODE                                        # 0 = latest Phase 0 tip present
dir brand\logo ; type brand\MANIFEST.sha256
```

## 1. Canonical repo / HEAD

There are **two codebases, not one**. Both were built in this session and both are owned by the owner.

| | A. tripper-ticket-platform (Phase 0) | B. travel-os (P0 skeleton + labs) |
|---|---|---|
| Latest commit | **phase0/money-fix-15 @ 0817f85 (2026-10-01)**. phase0/closeout @ 06b8f75 is 17 commits behind. Money gate PASS on **97654d0** | main @ 1f8a568 (2026-10-02). **p14j-baseline @ c5a69bd** (2026-10-03), 1 commit ahead |
| Uncommitted | none (19 worktrees clean) | main: 49 files. **uoi1 worktree: 15 files** = the UOI-1 Text Intake candidate (621 tests), **NOT COMMITTED** |
| Product definition | Growth, distribution, hotel contracting, CRM, marketing OS; one business entity; MVP 1 internal | Multi-tenant "Travel OS + AI Brain" SaaS; Tenant Zero = Travel Hub Egypt |
| Stack | Next.js App Router API + pg-boss + Drizzle + PG16, EU / Frankfurt | NestJS 12 / Fastify 5 API + Next.js 16 apps + BullMQ / Redis + Drizzle + PG16 (owner-approved, OD-05); Hostinger VPS, Germany |
| Tenancy key | `business_entity_id` + RLS FORCE, SQL-proven | `tenant_id` + RLS FORCE, conformance-checked |
| Code | none (docs + SQL proofs) | real foundation, connectors lab, intake, migration-kit |

The owner's new product definition (a multi-tenant travel operating platform: transfers / tours / hotels / packages / ops / comms) matches **B's architecture** and **A's money / security rigour**. Making them one product is the first decision (§12).

## 2. What exists today

**A — tripper-ticket-platform:**
- 23 Phase 0 documents: vision, MVP scope, roadmap G0–G13, ERD of about 117 entities, about 30 state machines, finance model, attribution, RBAC with 13 roles, security model, AI governance, security test plan, recovery.
- DEC-001..021; OD-01..16 accepted; OD-17 / OD-18 open.
- 32 review records.
- `proofs/phase0`: adversarial PostgreSQL proofs of money, concurrency, RLS, privileges, four-eyes and fault injection.
- Brand: README only; logos not in the repository (G0 open).

**B — travel-os:**
- 26 docs + 30 ADRs; contracts v1 approved (state machines, actions, permissions, events, posting vectors).
- Packages:
  - domain-kernel (408 LOC / 40 tests);
  - contracts (generated);
  - database (2 migrations: 23 schemas + RLS helpers; no business tables);
  - observability;
  - connectors (1,789 LOC / 47 tests, mocks);
  - intake (4,856 LOC / 621 tests);
  - migration-kit (965 LOC / 26 tests).
- Apps: api (health only), worker (lifecycle only), web / field / portal (empty Next.js shells).
- `modules/` is empty.

**Website prototype:** a static `index.html`. EN only, sample data, 68 Playwright checks recorded (2026-10-01). Not production.

## 3. What is actually working (VERIFIED today on uoi1)

- `pnpm turbo run test`: **761 tests pass**. One intake test was flaky under load: 620/621 at first, then 621/621 on re-run.
- typecheck, lint, format and the dependency-boundary check all PASS. p14j: 140 / 140 PASS.
- NOT RUN here (need a PostgreSQL server):
  - B's DB suite;
  - A's 892-check SQL proofs (RECORDED PASS on 97654d0, twice per reviewer).
- **There is no running product:** no tenant, user, customer, quote, booking, ops job or payment can be created by any app today.

## 4. What is incomplete

- **Every business domain** is SPEC or MISSING in code: tenancy and IAM tables, auth, CRM, suppliers, catalog / service types, pricing, quotes, bookings, ops, payments / ledger tables, comms, reporting, operator UI.
- The connectors contract is not frozen.
- UOI-1 is an uncommitted candidate awaiting its review.
- A's G0 is open (brand assets, local verify script).
- A's API carry-over is open (rejection of non-integer minor units).
- **Product-level open questions** (B):
  - OD-06 auth model;
  - OD-19 languages;
  - OD-08 currency / VAT;
  - OD-10 payment providers;
  - OD-09 WhatsApp route;
  - OD-18 commercial / tenancy tier;
  - OD-01 / OD-02 naming, now answered by the owner: "TRIPPER TICKET / TRAVEL OS".

## 5. Reusable Travel Hub capabilities

These are patterns, not code. All WordPress / WooCommerce code is REBUILD CLEANLY.

| Capability | Class | Scope |
|---|---|---|
| Explicit 0 ≠ unknown; fail-closed missing input; server-generated provenance; reason-coded REQUEST_ONLY holds | REUSE DIRECTLY | Generic |
| Preview == final sealing (quote seal bound to order / booking / line) | GENERALIZE | Generic |
| Vehicle categories + two capacity guards (headcount, positions: lap infant 0, seat 1) + luggage guard; over-capacity → REQUEST_ONLY | GENERALIZE (engine) + TENANT CONFIG (limits) | Generic / Tenant |
| Zone / region pricing with stable location codes; unmapped / unpriced → REQUEST_ONLY; pricing import with source cell, overrides, SHA | GENERALIZE | Generic |
| Markup / rounding rules | TENANT CONFIG | Tenant |
| Typed seat add-ons; driver job sheet without price / contact / passport | GENERALIZE | Generic |
| Customer status separate from ops status, from day 1 | GENERALIZE | Generic |
| Channel normalization into one booking / ops / CRM model; accounting separation (sell / cost / channel / lead / margin) | GENERALIZE / REUSE | Generic |
| Ops job projection, readiness, held job → append-only audited correction → capacity re-check → release | GENERALIZE | Generic |
| COD driver collection audit (one narrow role, linked corrections, PENDING_RECONCILIATION) | GENERALIZE | Generic (enablement Tenant) |
| Supplier / fleet / personnel registers as additive modules | GENERALIZE | Generic |
| Sensitive-document policy (verify, delete, never in CRM / notes) | GENERALIZE | Generic (retention Tenant) |
| Release safety: frozen SHA, independent review, evidence SUMS, full-hash upstream pinning, concurrency-1 test slots | REUSE DIRECTLY (process) | Generic |
| RTL / Arabic string tables as a release gate | GENERALIZE | Generic |
| AI may parse / suggest; never price, discount or publish | REUSE DIRECTLY | Generic |

## 6. Travel Hub-specific items to EXCLUDE from the core (tenant data at most)

- THE_AllPrices_v2 prices, EUR base, +5% / ceil values, Comfort ×1.15.
- Red Sea / Hurghada / Makadi / Marsa North–South zones, the post-74 rule, legacy deactivations.
- Egypt permits, checkpoints, the security-approval trigger and permit sheets.
- Passport collection specifics and timing.
- **The Wave-1 infant rule (≥ 1 infant = REQUEST_ONLY)**, INFANT-RESTRAINT research, the vehicle matrix (Sedan 2A+1C / 3 bags …), the EUR 2 seat price and max 8, the 4-hour cutoff, the 0–4 / 5–11 / 12+ age bands, the upgrade discount set.
- COD-only launch and the Finance chain.
- Channel terms (the OnWay 2 USD lead cost; private-only channels).
- WordPress / WooCommerce / LiteSpeed behaviour.
- Hajj / Umrah.
- Lane topology, local runtime layout, the MariaDB pin.

**Product rule:** each of these becomes a **versioned tenant policy or tenant dataset**. A product build is bound to policy versions, so a policy change can never silently flip frozen behaviour (Travel Hub's infant rule changed 5 times in ~48 h and left 6 candidates in POLICY_CONFLICT).

## 7. Target architecture

**Modular monolith, multi-tenant, PostgreSQL as the system of record.**

```
apps/      api (REST /v1, RFC 9457, idempotency keys, webhooks)
           worker (outbox → jobs, notifications, imports, reconciliation)
           web (operator back-office) · field (driver / rep) · portal (customer / partner) · site (public, later)
modules/   framework-free bounded contexts, public entry only:
  core:       tenancy (tenant → business_entity), iam (users / roles / MFA), audit, policy-registry (versioned)
  crm:        customer, contact, lead, opportunity
  supply:     supplier, contract, cost, vehicle, driver, representative
  catalog:    location / zone, service-type registry (transfer, tour, activity, hotel, package = plug-ins)
  commerce:   rate tables, pricing engine, quote (options / lines / seal), discounts, commissions
  booking:    booking + service lines, customer-status and ops-status machines, amendments, cancellation, holds
  ops:        job projection, readiness, assignment, dispatch, execution, issues, corrections
  finance:    double-entry ledger, payments / refunds / reversals, four-eyes, payables, COD collection, FX
  comms:      templates, localization, channels (email / WhatsApp), notification state, idempotent send
  intake:     universal intake → booking draft (UOI-1), sensitive redaction
  channels:   connector gateway, capability / policy, credentials, reconciliation
  reporting · ai (typed actions, human approval, never commercial truth)
packages/  domain-kernel · contracts · database · observability (shared, framework-free)
```

**Principles:**
- CORE CONTRACT + TENANT CONFIGURATION + ADAPTER.
- `tenant_id` on every tenant row; `business_entity_id` within a tenant for legal entities; RLS FORCE fail-closed; no BYPASSRLS runtime role.
- Append-only ledger, audit and status history.
- Money in minor units.
- The outbox is the only path to side effects.
- Spreadsheets are import / export only.
- AI is advisory.

**Recommended stack:** keep B's owner-approved stack (OD-05) and B's code; port A's money model and SQL proofs into the `finance` module, re-keyed to `tenant_id` + `business_entity_id`. Two choices need the owner (see §12):
1. pg-boss vs BullMQ / Redis: recommendation pg-boss, PostgreSQL-only, consistent with "PG is the source of truth".
2. Hosting: A says EU / Frankfurt; B says Hostinger VPS Germany. Both are EU; confirm one.

## 8. Feature registry summary

51 features in FEATURE-REGISTRY-v1.md:
- **WORKING:** 3 (repo / CI, kernel, contracts).
- **PARTIAL:** 7 (DB foundation, fail-closed validation, intake, connectors, privacy redaction, API skeleton, worker skeleton).
- **SPEC:** 19 (A / B designs, including the SQL-proven ledger and payments).
- **MISSING:** 17.
- **PLACEHOLDER:** 3 (web / field / portal shells).
- **PROTOTYPE:** 1 (website).
- **PRACTICE:** 1 (release safety, not yet tooled).
- **Alpha-critical (A0 / A1):** 32 features.

## 9. Top 10 product gaps

1. **Two divergent codebases / definitions.** No single canonical repo yet, and the canonical `D:\` HEAD is unverified.
2. **No remote:** the only copies are in an ephemeral container + bundles. The **uncommitted UOI-1 candidate is at risk**.
3. **No tenancy / IAM tables, auth or sessions** (OD-06 open).
4. **No versioned policy / settings registry** (the root cause of Travel Hub's POLICY_CONFLICT).
5. **No booking core:** booking + service lines + split customer / ops status machines.
6. **No catalog / service-type plug-in + transfer engine** (locations / zones, categories, capacity, luggage).
7. **No rate tables / pricing engine / quote with seal.**
8. **No ops:** job projection, drivers / vehicles, assignment, dispatch, job sheet.
9. **No finance tables:** A's proven model is not yet implemented in B; no payment / COD flow.
10. **No operator UI or comms** (an empty web shell; no templates / notification state).

## 10. Shortest path to alpha

**Alpha** = one tenant operator, on a multi-tenant RLS-proven database, can:
- create a customer;
- quote a transfer from tenant rate / zone / vehicle data (REQUEST_ONLY when unpriced or over capacity);
- convert it to a booking (preview == final);
- see the ops job, assign a driver and vehicle, and send the driver job sheet;
- record a payment or a COD collection in the ledger;
- send a templated email.

Every step is audited, under versioned tenant policies.

| Step | Content | Exit test |
|---|---|---|
| A0.1 | Unify: one repo at `D:\tripper-ticket-platform` (B code + A docs / proofs, history preserved) + private remote | clean verify on the owner's machine; Codex PASS |
| A0.2 | Freeze / review / commit the UOI-1 candidate (or park it on a branch) | committed SHA |
| A0.3 | Core tables: tenant, business_entity, user, membership, role, audit_event, status_history, policy_version; auth + MFA | RLS cross-tenant adversarial tests |
| A1.1 | Catalog: location / zone, service-type registry, transfer type (categories, guards, luggage) with tenant policy | capacity / luggage / explicit-zero matrix |
| A1.2 | Commerce: rate tables + pricing engine + quote / seal | preview == final; unpriced → REQUEST_ONLY |
| A1.3 | Booking: booking + lines + customer / ops machines + holds with reason codes | state-machine guard tests |
| A1.4 | Finance: port A's ledger / payment / refund model + proofs; COD collection | A's proof suite re-run on the new schema |
| A1.5 | Ops: job projection, drivers / vehicles, assignment, job sheet | projection + permission tests |
| A1.6 | Comms (email templates, idempotent send) + operator web screens for the flow | Playwright end-to-end on synthetic data |

Each step: PLAN → WRITE → TEST → FREEZE → CODEX REVIEW → ACCEPT.

## 11. First engineering milestone

**M1 = "Repository unification + Core Tenancy / IAM / Policy Registry" (A0.1–A0.3).**
- **Deliverables:**
  - one repository and remote;
  - migrations for the core tables;
  - auth (per OD-06) with MFA for privileged roles;
  - the versioned policy registry, with policy_version bound into quotes and bookings by design;
  - append-only audit;
  - adversarial RLS / privilege tests (porting A's `20_security` / `27_cross_entity` approach).
- **Exit:** full verify green; DB suite green on PostgreSQL 16; frozen SHA; Codex review PASS.

## 12. Exact next action

**Owner decisions needed before any code is written.** No implementation starts until 1–3 are answered.
1. **TT-CANON-1 (baseline).** Recommended: canonical = B's monorepo code + A's Phase 0 docs / SQL proofs, unified into `D:\tripper-ticket-platform` with both histories preserved. Product definition = the owner's 2026-10-09 multi-tenant Travel OS. A's growth / contracting / marketing scope becomes later modules (B / L).
2. **TT-REMOTE-1.** Create the private GitHub repository (A's OD-16 accepted text: "Private GitHub repository + canonical local working copy") and attach it to this session. Then this cloud session can push, and the work stops depending on an ephemeral container.
3. **Confirm the D: HEAD.** Run the read-only commands in §0 on the owner's machine and send the output.
4. **Stack points, with defaults if unanswered:**
   - OD-06 auth: recommended first-party sessions + TOTP (A's design);
   - job queue: pg-boss recommended;
   - hosting: EU Germany confirmed by both, provider to confirm.

**Controller next step (after 1–3):**
- import / unify the repositories on a branch;
- run the full verify;
- freeze;
- Codex review of the unified baseline;
- then start M1.

The Travel Hub release session is unaffected: no Travel Hub repository, worktree, runtime or Production is touched.
