# Open Questions and Owner Decisions

Status as of 2026-10-01. **Nothing here is decided by the architect.** Each item lists a
recommendation where one exists; the owner decides.

## A. Owner decisions required (OD)

| ID | Decision | Why it matters | Recommendation (not a decision) | Blocks |
|---|---|---|---|---|
| OD-01 | Product name | Domains, branding, repo, legal | Working name "Travel OS"; candidates to check for trademark/domain conflicts: "Rihla OS", "Waypoint OS", "Caravan OS" | Branding only |
| OD-02 | Is the mission's "TripperTicket" the separate **Tripper Ticket** platform (per the owner's context as of 2026-10-01: own Phase 0, no API yet — to be confirmed) or a third-party product? If the same: which system is authoritative for CRM, contracting, distribution, revenue? | Avoids two CRMs and mixing two businesses; defines adapter feasibility/timing | Keep businesses separate; integrate only via a published, versioned contract; define a capability-ownership matrix before P13 | `11`, P13 |
| OD-03 | Legal entity that owns/operates Travel OS (Travel Hub Egypt, Hasseib, or a new company) | Contracts with tenants, DPAs, IP, billing | Separate operating entity if other companies will be tenants | Tenant onboarding, DPAs |
| OD-04 | Hosting cloud and region / data residency (incl. AI processing region) | GDPR exposure for EU travellers, latency, cost | **DECIDED 2026-10-01:** EU hosting, region-pinned services, provider-neutral design. The provider and exact EU region are proposed in P0 infra for owner confirmation before any account or cost is created. **Owner 2026-10-01/02: Hostinger in Germany, everything on VPS** ("ب، والسيرفر في ألمانيا", then "VPS زي ما احنا" — confirmed: the database on the VPS too). PostgreSQL 16 is self-run with the conditions in `DECISIONS.md` (off-server encrypted backups with point-in-time recovery, standby VPS in another EU location before real bookings, monthly restore drill, private tunnel, alerts). Still open: (a) where the off-server backups live (EU object storage provider, not the same server); (b) number and size of VPS — proposal: app VPS + database VPS in Germany, standby database VPS in Lithuania or France before go-live; (c) a Hostinger account separate from any Travel Hub hosting; pricing and plan confirmed by the owner before any account or cost is created | P0 infra |
| OD-05 | Approve stack ADRs (NestJS-on-Fastify, Drizzle + SQL migrations, BullMQ + outbox, Next.js, pgvector, PostgreSQL search) | Skeleton | **DECIDED 2026-10-01:** proposed stack approved — ADR-0002, 0003, 0004, 0005, 0006, 0007, 0010, 0012 and the Next.js choice in ADR-0011 accepted | P0 skeleton |
| OD-06 | Authentication: self-hosted library-based auth vs managed identity provider | Data residency, cost, SSO later | Self-hosted, server-side sessions in PostgreSQL; managed IdP only if enterprise SSO is needed early | P1 |
| OD-07 | Allowed AI providers and data policy (may personal data be sent? zero-retention required? pseudonymization?) | Legal + quality + cost | Allow ≥2 providers with zero-retention/no-training terms; pseudonymize where feasible; never passport data | P7 |
| OD-08 | **Partly decided 2026-10-01:** revenue recognized at service delivery; unpaid at delivery → receivable; advance payments → deposits. **Open:** Tenant Zero base currency; accounting policies ( VAT, Egyptian e-invoice/e-receipt obligations, invoice numbering, historical ledger import) — with the accountant. Contracts v1 adds for the accountant: rounding mode (proposed half away from zero), allowances account (contra-revenue proposed), commission recognition, company fee when the charge is zero, per-day driver cost accrual, FX revaluation policy (`contracts/finance/posting-rules.v1.md` §16) | Ledger posting rules | Decide with accountant before P6 | P6 |
| OD-09 | WhatsApp: Cloud API direct vs BSP; phone numbers; template ownership | Cost, reliability, template approvals | Decide after cost comparison | P5 |
| OD-10 | Payment providers (online cards, links) for Tenant Zero and generally | Commerce | Shortlist after market/fee review — no provider assumed | P6 |
| OD-11 | Flight data provider; maps/geocoding provider | Cost, coverage of HRG/SSH/CAI etc. | Shortlist after coverage/cost test | P4 |
| OD-12 | Driver privacy policy: which customer contact data drivers see (direct phone vs masked/relay), location sharing rules | Privacy + operations | Minimum necessary; masked contact where feasible; location only during active jobs | P4 |
| OD-13 | Retention periods (passport copies, messages, AI logs, customer data, financial records) | Compliance | Set with legal advice | P2/P5 |
| OD-14 | **DECIDED 2026-10-01 via OD-21(h): transfer-first phase order.** Phase order and first vertical slice | Time to value | Transfer-first slice (`21` §1–2) | Planning |
| OD-15 | Team, budget, timeline expectations; who reviews (independent reviewers) | Feasibility | Small senior team + independent security/money review per gate | Planning |
| OD-16 | Read-only discovery access to Travel Hub's current systems (stack, data, volumes) | Migration and intake design | Owner-approved read-only exports; no production changes. **Scope set 2026-10-02:** WordPress/WooCommerce read-only legacy source (not a target); passport numbers not migrated. Still needed (blockers B1–B7 in `docs/migration/progress.md`): which candidate sources S01–S12 exist, their owners and export methods; a person to run the SELECT-only WordPress script on a backup copy; the approved encrypted channel; approval of contract gaps G1 (passport/permit metadata fields) and G2 (external-id uniqueness) | P3, P14 |
| OD-17 | Partner access: TripperTicket, Intui, OnWayTransfers, FindTransfers, World Transfer — official API documentation, agreements, credentials | Adapters | Request documentation now; e-mail intake / import as fallback | P3, P13 |
| OD-18 | Commercial model for other tenants (who, when, pricing) and isolation tier (shared vs silo DB for large tenants) | Onboarding and infra | Shared by default; silo as premium/contractual option | P15 |
| OD-19 | UI languages vs communication languages (EN/AR/DE/RU for messages; which for staff UI and portal?) | i18n scope | Staff UI EN + AR; portal and messages EN/AR/DE/RU | P1/P5 |
| OD-20 | Private repository host/organization and the new platform's domain/subdomains | Separation from Travel Hub Production | **DECIDED 2026-10-01 (principle):** private GitHub repository under the owning entity, and a domain/subdomain separate from Travel Hub's. Repository given by the owner 2026-10-01: `hasseib/travel-os` (must be private and empty; not yet reachable from the Claude GitHub connection, so not yet pushed). Still to be supplied: the domain name (before any hosted environment) | P0 |
| OD-21 | Approve the architect's deviations from the mission: (a) inquiry/quote separated from booking statuses, derived booking payment status, `ISSUE` not a job state (`23` §0); (b) no separate `/apps/ai` deployable (`02` §1); (c) Transfer/Tour/Hotel/Package as service-type plug-ins, not separate contexts (`03` §1); (d) added CRITICAL risk class, never proposed by agents in v1 (`09` §2); (e) money movements and cancellations not automatable in v1 (`09` §4); (f) supplier portal read-only first (`12` §8); (g) customer portal in P15 (`21`); (h) phase order (`21` §1) | These change the mission's suggested design | Approve all, or reject individually | P0 contracts |
| OD-22 | **DECIDED 2026-10-01 (owner accepted the recommendation).** Traveller concierge autonomy: may it send **informational, grounded** replies inside customer-initiated conversations without per-message approval (`09` §4a, `08` §14)? Which topics are allowed (own trip, destination guide, published prices)? | Direct customer contact by AI | Yes, within the listed limits, with a draft-only switch per tenant | P11 |
| OD-23 | Hotel prepayment and fees: full prepayment or deposit? Same charge as the hotel or an extra company fee? — **DECIDED 2026-10-01:** B2C pays the full amount before confirmation; B2B per contract terms; the customer is charged the same as the hotel's cancellation/no-show charge, plus an optional company fee configurable in settings | Customer terms, refunds, postings | — | — |
| OD-24 | DATA_RESIDENCY_REGION | Legal exposure, customer trust, processor choice | **APPROVED 2026-10-02:** Travel OS v1 default data-residency architecture = **Germany / EU** (consistent with OD-04 hosting). This does **not** declare any third-party processor EU-resident: every external processor handling protected customer data is verified individually (processor register) | — |
| OD-25A | Partner account identity confirmation (Intui carrier account; OnWay, FindTransfers accounts; World Transfer: compare world-transfer.com / World Transfer TNC GmbH with Travel Hub's actual correspondence) | Gate G0/G1; avoids integrating with the wrong company | Owner checks accounts and correspondence | P14-J |
| OD-25B | Authorization to send partner integration inquiries (OnWay supplier API, FindTransfers, World Transfer) and the Intui documentation/sandbox request | Gates G1/G4 | **AUTHORIZED 2026-10-02 as non-binding technical inquiries** (docs, sandbox, test credentials, auth, webhooks/polling, historical orders, rate limits, commercial information). Not authorized: accepting new commercial terms, signing an agreement, enabling production integration, sending production credentials, live booking mutations. Drafts: `docs/integrations/inquiries/`; World Transfer only after the identity check (OD-25A) | — |
| OD-25C | Partner documentation / network access: allow the partner domains in the cloud environment (fleet.intui.travel, partner.intui.travel, onwaytransfers.com, findtransfers.com, world-transfer.com) or provide the documentation as files | Gate G1 is blocked in this environment without it | Allow the domains or upload the Intui API documentation | P14-J |
| OD-25D | Canonical connector contract approval / freeze | Prevents a partner-specific core contract | **DIRECTIONALLY APPROVED, NOT FROZEN (2026-10-02, reconfirmed)** — freeze only after (1) the documented Intui mapping, (2) one second materially different documented partner mapping, (3) the capability negotiation model, (4) capability/policy separation; (3)–(4) exist as drafts | — |
| OD-25E | Travel Hub Partner API implementation priority | Resources vs the Transfer go-live | **DECIDED 2026-10-02: P1 after the current Transfer go-live is stabilized**; design only until then | — |

**OD-21 status (2026-10-01):**
- (a) inquiry/quote separated from bookings, instant bookings `CONFIRMED` — **APPROVED**;
  derived booking payment status (`23` §7.4) and "`ISSUE` is not a job state" — **APPROVED**
  (owner: "موافق على النقطتين في OD-21(a)").
- (b) AI as a module inside api/worker, no separate `/apps/ai` deployable — **APPROVED**.
- (c) Transfer/Tour/Hotel/Package as service-type plug-ins — **APPROVED**.
- (d) CRITICAL risk class, never proposed by agents in v1 — **APPROVED**.
- (e) no automation of money or cancellations; follow-ups may be automated — **APPROVED**.
- (f) supplier portal read-only first — **APPROVED**.
- (g) superseded: "My Trip" v1 moved to P5.
- (h) phase order, transfer-first — **APPROVED**.

## B. Open technical/product questions (OQ)

| ID | Question | Resolve by |
|---|---|---|
| OQ-PRD-1 | MVP success criteria thresholds (`00` §8) | P0 approval |
| OQ-AI-2 | Confidence thresholds for **pre-filling** intake fields for review (unauthenticated sources never auto-commit, `23` §10); eval regression thresholds | P7 (after labelled sample) |
| OQ-AI-5 | Whether to offer RLS-bound text-to-SQL exploration over reporting views | P12 |
| OQ-SEC-1 | Legal review: GDPR, Egypt PDPL (Law 151/2020), lawful basis for operational vs marketing messages, processor register, cross-border transfers | Before first production tenant |
| OQ-SEC-3 | Retention of AI prompts/outputs and raw provider payloads | P7 |
| OQ-FIN-2 | Tax treatment and e-invoicing obligations per tenant jurisdiction | P6 |
| OQ-OPS-1 | SLOs and RPO/RTO targets (proposed: 99.9%, RPO ≤ 15 min, RTO ≤ 4 h) | P1 |
| OQ-OPS-2 | Cut-off times and readiness rules for Tenant Zero (room number deadline, permit routes, no-show wait time) | P4 |
| OQ-OPS-3 | Driver cost model (per job, per day, per km) and cash handover process | P6 |
| OQ-INT-1 | E-mail intake: per-tenant inbound domain/addresses and forwarding setup | P3 |
| OQ-CON-1 | Contracts v1: booking payment status function (`contracts/finance/posting-rules.v1.md` §13) and the confirmation guards (§14). Money is pooled per booking: a B2C stay is confirmed when the money held covers the stay; if a transfer paid on arrival is delivered first, the customer then owes the transfer (vector V14). Alternative: require the whole booking paid before a stay is confirmed — owner to choose | P6 / P10 |
| OQ-CON-2 | Contracts v1 proposes four-eyes also for: payment reversal, a cancellation/no-show charge that differs from the policy, settlement approval/reversal, execution-cost adjustment (`06` §3) | P6 |
| OQ-CON-3 | Each refund declares `DEPOSIT_RETURN` (returns unearned money; never P&L) or `ALLOWANCE` (goodwill/compensation; P&L) when requested — this makes the ledger order-independent (posting-rules §10, vectors V03a/V03b) | P6 |
| OQ-CON-4 | When one vehicle of a split group is cancelled late but the group was served, no automatic customer charge or price change; staff decide a price change (`booking.change_price`) (posting-rules §7) | P4 / P6 |
| OQ-CON-5 | Driver and subcontractor (execution) costs accrue from operations facts and are **not** reversed by later outcome corrections; adjustments are separate four-eyes commands (posting-rules §8) | P6 |
| OQ-CON-6 | Technical defaults set by the architect (change on request): idempotency retention 24 h / 30 days for money, one API host with surface paths, error code list, 200-item page limit, 1 MiB default webhook body limit | P1 |
| OQ-CON-8 | Should CRITICAL identity actions (invite with roles, role changes, member suspension) also need a second person's approval (four-eyes), in addition to step-up MFA and the no-escalation rule? | P1 |
| OQ-CON-9 | Value of `money.critical_threshold` per tenant: refunds, payment links and settlements above it become CRITICAL (human-only, step-up, never proposed by AI) | P6 |
| OQ-CON-7 | Hotel availability holds are never released automatically: when a quote ends the system opens a staff task to release the hold with the hotel (consistent with OD-21(e)) (`23` §8a) | P10 |

## M1-B authentication — open items raised by the implementation (owner/reviewer to decide)

| ID | Question | Notes |
|---|---|---|
| OQ-M1B-1 | Permission catalogue seeding: `iam.permission` is empty until a later slice syncs `docs/contracts/actions/permissions.v1.yaml` (and sets `requires_mfa` for `step_up: true` keys). Until then every real permission is denied (fail closed). | Needed before M1-C role templates |
| OQ-M1B-2 | Password reset by e-mailed single-use link (no mail infrastructure in M1-B) and a breached-password corpus check (`16` §1). Only administrative reset and self-service change exist. | |
| OQ-M1B-3 | CSRF: the corrective enforces SameSite=Strict plus an Origin/`Sec-Fetch-Site` allow-list on every mutating `/auth` route; `16` §4 also lists a CSRF token for cookie surfaces. Add a token or accept the browser-header approach? | |
| OQ-M1B-4 | Rate limiting at the HTTP edge (`rate_limited` problem code exists) is not implemented; only per-account database lockouts exist. | Lockout can be used to deny service to a known account |
| OQ-M1B-5 | First-time TOTP enrollment is trust-on-first-use for a privileged user whose password is known (the pending session is short-lived and audited). Require an out-of-band enrollment grant or invite? | |
| OQ-M1B-6 | Session surfaces: only console/STAFF sessions exist; field/portal/driver sessions (device enrolment, magic links) are later slices. | `app_field`/`app_portal` have no session grants |
| OQ-M1B-7 | Step-up freshness (`mfa_verified_at` is stored but "MFA within N minutes" for HIGH-risk actions is not enforced yet). | `06` §3 |
| OQ-M1B-8 | Email enumeration via account creation/invite flows and cross-tenant person identity (one password for one person across tenants) is inherent to the global `user_account`; confirm that is the intended identity model for tenants that want separate credentials. | |
| OQ-M1B-9 | Retention/archival of `iam.auth_session_secret` history and revoked sessions (never deleted by the application; no worker job yet). | |
| OQ-M1B-10 | `app_auth` credentials: one API process currently holds BOTH the `app_api` and `app_auth` pools and the TOTP key ring, so the database role separation defends against SQL compromise of `app_api` but not against arbitrary code execution in that process. **Mandatory pre-production hardening:** deploy `/auth` as a dedicated process with its own `AUTH_DATABASE_URL` and key ring, unless the owner explicitly accepts the API process as part of the authentication trust boundary. Where do the credentials and key ring live? | Open; not redesigned in M1-B |
| OQ-M1B-11 | The "password/TOTP verified" attestations remain a trust decision of `app_auth` (the database cannot run Argon2 or HMAC-SHA1). Accept, or move verification into a dedicated authentication service with its own audit key? | |
| OQ-LP-1 | Brand assets for the landing page: import the official logo SVGs and `brand/tokens.json` (G0/OD-12), then replace the temporary wordmark, tokens and favicon. | Blocks "approved design" status |
| OQ-LP-2 | Early-access form: which monitored mailbox receives requests, who is the data controller named in the privacy notice, and is the privacy text reviewed? Until answered the page stays in `pending` mode. | `apps/landing/site.config.json` |
| OQ-LP-3 | Hosting facts for `tripperticket.com`: Hostinger plan type, real document root, DNS provider, SSL state, and whether the server runs LiteSpeed (the `.htaccess` was tested on Apache 2.4 only). | `apps/landing/DEPLOY.md` step 1 |
| OQ-LP-4 | Live verification of the deployed page (`verify-live.ps1` or `.mjs`) has not been run against the real domain; the build environment has no network access to it. | |
