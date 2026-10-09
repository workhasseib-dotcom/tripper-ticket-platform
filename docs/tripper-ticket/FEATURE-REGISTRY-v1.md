# TRIPPER TICKET / TRAVEL OS — FEATURE REGISTRY (v1)

- **Authoritative registry:** the single registry for the product. Prepared 2026-10-09 by the Travel OS product lead.
- **States:** WORKING (tested code), PARTIAL (some tested code), SPEC (designed / contracted, no code), MISSING.
- **Sources:**
  - **TO:** the travel-os monorepo (the uoi1 worktree on c5a69bd).
  - **TT:** the tripper-ticket-platform Phase 0 repo (phase0/money-fix-15 0817f85).
  - **TH:** Travel Hub Egypt, the reference implementation.
- **Scope:** G = generic product capability; T = configurable tenant policy; X = Travel Hub only (not ported).
- **Priority:** A0 = alpha foundation; A1 = alpha; B = beta; L = later.

| # | Feature | Domain | Current state | Dependencies | Travel Hub reference | Scope | Priority |
|---|---|---|---|---|---|---|---|
| 1 | Monorepo, module boundaries, CI, verify | Platform | WORKING (TO: lint / type / format / deps PASS) | — | lane discipline, SUMS | G | A0 |
| 2 | Domain kernel (Money minor units, UUIDv7, time / DST, state-machine guard, Result) | Core | WORKING (TO: 40 tests) | 1 | silent-zero lessons | G | A0 |
| 3 | Generated contracts (state machines, actions, permissions, events) | Core | WORKING (TO: generated, 4 tests); not frozen as an API | 1 | — | G | A0 |
| 4 | DB foundation: 23 schemas, RLS helpers, migration runner, conformance | Core | PARTIAL (TO: 2 migrations, no business tables; DB suite NOT_RUN here) | 1 | — | G | A0 |
| 5 | Tenancy: tenant + business entity (legal entity) model | Core | SPEC (TO tenant_id RLS; TT business_entity_id RLS proven in SQL) | 4 | single tenant | G | A0 |
| 6 | Identity / auth (sessions, MFA / TOTP, Argon2id) | Core | SPEC (TT security docs; TO OD-06 open) | 5 | role-assignment review, 2FA precondition | G | A0 |
| 7 | RBAC + field-level filtering + separation of duties | Core | SPEC (TT 13 roles; TO permissions contract) | 6 | least privilege, COD single role | G + T | A0 |
| 8 | Append-only audit + status history | Core | SPEC (TT ERD; TO audit schema) | 4 | evidence discipline | G | A0 |
| 9 | Policy / settings registry, versioned; builds bound to a policy version | Core | MISSING | 4, 8 | infant-policy flip-flops (POLICY-CONFLICT) | G | A0 |
| 10 | Customers / CRM (identity, dedup, contact points) | CRM | SPEC (TO schema docs; TT CRM-SALES) | 5, 8 | one CRM model across channels | G | A1 |
| 11 | Leads / opportunities / follow-ups | CRM | SPEC (TT) | 10 | — | G | B |
| 12 | Suppliers (registry, contracts, cost) | Supply | SPEC | 5 | D-REG suppliers (additive, CREATE-only) | G | A1 |
| 13 | Catalog: service types as plug-ins (typed contracts) | Services | SPEC (TO OD-21c) | 3 | — | G | A0 |
| 14 | Locations / zones / regions (stable codes, aliases, unmapped → owner pack) | Services | MISSING | 13 | location → region mapping | G (data = T) | A1 |
| 15 | Transfer service: vehicle categories, two capacity guards, lap infant 0 / seat 1, luggage | Services | MISSING | 13, 14, 9 | capacity guards, luggage rule | G (limits = T) | A1 |
| 16 | Typed add-ons (infant / child / booster seats) | Services | MISSING | 15 | typed seats | G (prices = T) | B |
| 17 | Tours / activities service type | Services | MISSING | 13 | — | G | B |
| 18 | Hotels: master, contracting, RFQ, offer verification | Services | SPEC (TT HOTEL-CONTRACTING, ERD) | 12, 13 | — | G | B |
| 19 | Packages (composite service lines) | Services | MISSING | 13, 17, 18 | — | G | L |
| 20 | Rate tables + pricing engine (rule-based, server-side) | Commerce | MISSING | 14, 15, 9 | pricing workbook import, REQUEST_ONLY fallback | G (rates / markup = T) | A1 |
| 21 | Pricing import pipeline (source cell, overrides, SHA, request-only list) | Commerce | MISSING | 20 | R3 import | G | B |
| 22 | Quotations (options, lines, validity, approval) | Commerce | SPEC (TT quote machine; TO quote schema) | 10, 20 | preview == final sealing | G | A1 |
| 23 | Booking core: normalized booking + service lines + lifecycle | Booking | SPEC (TO ~30 state machines; TT booking machine) | 22, 9 | split customer status / ops status from day 1 | G | A1 |
| 24 | REQUEST_ONLY / manual-review states with reason codes | Booking | SPEC | 23 | reason-coded holds | G (triggers = T) | A1 |
| 25 | Fail-closed input validation (explicit 0 ≠ unknown) | Booking | PARTIAL (TO intake numeric safety) | 2, 23 | ENTRY-ZERO, `?? 0` | G | A0 |
| 26 | Amendments / cancellation / cancellation charges | Booking | SPEC (TT) | 23, 30 | — | G | B |
| 27 | Universal intake (text) → booking draft | Intake | PARTIAL (TO UOI-1: 621 tests, UNCOMMITTED candidate) | 23 | channel email extraction | G | A1 |
| 28 | Intake: CSV / XLSX / PDF / OCR / AI | Intake | MISSING (on HOLD; OD-28 / OD-29) | 27 | — | G | L |
| 29 | Channel connectors (gateway, capability / policy, credentials, reconciliation) | Channels | PARTIAL (TO 47 tests, mocks only, contract not frozen) | 23 | OnWay / Intui / Kiwitaxi normalization | G (accounts = T) | B |
| 30 | Ledger (double-entry, append-only, reversal-only) | Finance | SPEC + SQL-proven (TT 892/892 on 97654d0; TO posting vectors) | 5, 8 | accounting separation | G | A1 |
| 31 | Payments / refunds / four-eyes finance requests | Finance | SPEC + SQL-proven (TT) | 30, 7 | COD audited collection | G (methods = T) | A1 |
| 32 | Cash-on-delivery driver collection audit | Finance / Ops | MISSING | 31, 35 | COD workflow | G (enablement = T) | A1 |
| 33 | Payables / supplier settlement / commissions | Finance | SPEC (TT) | 30, 12 | — | G | B |
| 34 | Invoices / receipts, FX, VAT | Finance | SPEC (TO / TT partial; OD-08 open) | 30 | — | G (tax = T) | L |
| 35 | Operations jobs: projection from booking lines, readiness, assignment | Operations | MISSING (TO schema `ops` only) | 23 | M13 job projection, held job → audited correction | G | A1 |
| 36 | Drivers / vehicles / representatives registers | Operations | MISSING | 5, 12 | D-REG registers | G | A1 |
| 37 | Dispatch + driver / supplier job sheet (no price, contact or passport) | Operations | MISSING | 35, 36 | driver seat projection | G | A1 |
| 38 | Execution / completion / issue management | Operations | MISSING | 35 | — | G | B |
| 39 | Communications: templates, localization, notification state, idempotent send | Comms | MISSING | 23, 9 | duplicate payment message, SMTP defaults | G (copy = T) | A1 (email) / B (WhatsApp) |
| 40 | Multi-language / RTL string tables | Platform | MISSING | 39 | AR / RTL release gate | G | B |
| 41 | Operator web app (back-office) | Apps | PLACEHOLDER (TO web shell) | 6, 23, 35 | no live Ops screen was a TH gap | G | A1 |
| 42 | Field / driver app | Apps | PLACEHOLDER (TO field shell) | 37 | — | G | B |
| 43 | Customer / partner portal | Apps | PLACEHOLDER (TO portal shell) | 23 | — | G | L |
| 44 | Public website / booking front (TT prototype) | Apps | PROTOTYPE (TT static, 68 checks) | 22, 23 | preview == final | G | L |
| 45 | API (REST, RFC 9457, idempotency) + webhooks | Platform | PARTIAL (TO api skeleton: health only) | 3 | — | G | A1 |
| 46 | Worker + outbox + jobs | Platform | PARTIAL (TO lifecycle only) | 4 | — | G | A1 |
| 47 | Reporting / dashboards | Platform | MISSING | 30, 35 | dual boards (completion vs readiness) | G | B |
| 48 | AI assist (parse / classify / suggest; typed actions; human approval) | AI | SPEC (TO port off; TT AI-GOVERNANCE) | 27, 9 | AI never sets price | G | L |
| 49 | Marketing OS / campaigns / attribution | Growth | SPEC (TT MVP 1 scope) | 10 | — | G | L |
| 50 | Privacy: redaction, crypto-shred erasure, sensitive-document policy | Security | PARTIAL (TO intake redaction; TT erasure design) | 8 | passport same-day delete | G (retention = T) | A1 |
| 51 | Release safety: frozen SHA, independent review, evidence SUMS, upstream full-hash pinning | Delivery | PRACTICE (TH); not tooled in product | 1 | review workflow, §130 hash lesson | G | A0 |
