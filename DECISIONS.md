# Decisions Log

Format: date — decision — status — source. Architecture decisions are detailed in
`docs/ADR/`. Owner decisions are recorded here verbatim when given.

## Engineering decisions — M1-B authentication and IAM enforcement (candidate, awaiting independent review)

Implemented on `feat/m1b-auth-iam-enforcement` on top of the accepted M1-A foundation; no owner decision is assumed.

- **Sessions:** server-side in PostgreSQL (`iam.auth_session`, tenant table, FORCE RLS). Opaque token `tt1.<tenant>.<session>.<256-bit secret>`; only `SHA-256` of the secret is stored, with a rotating secret history (`iam.auth_session_secret`) so reuse of a retired secret is detected. Cookie `__Host-tt_session` (Secure, HttpOnly, SameSite=Strict). Idle 30 min, absolute 12 h (database cap 7 days), rotation every 15 min, 10 s benign-race leeway for a retired secret, then the session is revoked.
- **Passwords:** Argon2id (`@node-rs/argon2`, m=19 MiB, t=2, p=1), PHC strings with per-hash salt, transparent re-hash on parameter change, per-account lockout (5 failures / 15 min), uniform failure and uniform hashing work for unknown account, unknown tenant, non-member, disabled user, suspended tenant and locked account.
- **TOTP:** RFC 6238 over HMAC-SHA1 with `node:crypto` (vector-tested), 6 digits, 30 s, explicit ±1 step window, replay blocked by a strictly increasing accepted step stored per factor, secrets sealed with AES-256-GCM (identity and factor bound as AAD, key ring from environment, no fallback key), 10 recovery codes (80-bit, stored as SHA-256, single use), MFA lockout (5 failures / 5 min).
- **Privileged = MFA:** `iam.permission.requires_mfa` (platform-authoritative) and `iam.role.requires_mfa` (tenant-editable, only strengthens). A user holding any such assignment, or any user with an active factor, owes MFA; until verified every permission is denied, evaluated live at each decision.
- **Global credential data** (`user_credential`, `mfa_totp_factor`, `mfa_recovery_code`, `audit.platform_event`) has no runtime grants and is reachable only through pinned `SECURITY DEFINER` functions owned by `tos_resolver` (05 §2a). Post-login functions require the tenant context and tenant membership. Administrative password/MFA reset is refused for identities that belong to more than one tenant (`resolver_membership_scan`, the one added permissive policy, read-only, resolver only).
- **IAM:** deny by default; unknown permission, missing context or tenant-context mismatch = deny; BRANCH/TEAM never grant; GLOBAL/OWN/ASSIGNED evaluated against caller-supplied resource attributes; entity-bound sessions cannot reach other entities.
- Forward-only migration `0005_m1b_auth_iam`; `0001`–`0004` unchanged.

## Engineering decisions — M1-B security corrective (candidate, awaiting second independent review)

Answers the CHANGES_REQUIRED review of `647c266`; forward-only migration `0006_m1b_security_corrective`.

- **Separation of duties:** new runtime role `app_auth` (EXECUTE on `iam.auth_*` only, no table grants). `app_api` has no grant on sessions/secrets and no EXECUTE on any auth function; the two irreducible attestations ("password verified", "TOTP code verified") can only be made by `app_auth`. **Trust boundary, stated precisely:** today ONE API process holds both the `app_api` and the `app_auth` pools, so the role separation protects against SQL compromise of the `app_api` connection only; it does not protect against arbitrary code execution inside the API process, which is therefore part of the authentication trust boundary. Running `/auth` as a dedicated process with its own credential and key ring is MANDATORY pre-production hardening (OQ-M1B-10) unless the owner explicitly accepts the API process as inside the authentication trust boundary.
- **Proof binding:** every post-login function takes the raw session secret (the database hashes it), re-validates the session (status, expiry, rotation, user, tenant, membership) and derives the acting user from it. No function accepts "act as user X". Administrative reset (password, MFA, others' sessions) re-checks the actor's `GLOBAL` permission and MFA assurance in SQL and refuses identities that belong to more than one tenant. Secrets are generated in the database; audit rows are written by the functions in the same transaction.
- **Consequences:** changing the password or removing the TOTP factor ends every session of the user (log in again); the recovery-code path is verified entirely in the database.
- **API deny by default:** a guarded route must declare exactly one of `@RequirePermission(key)` or `@AuthenticatedOnly()`, otherwise it is refused before authentication. Browser mutation policy: `Sec-Fetch-Site` must be `same-origin` and/or `Origin` must be a configured origin, one of them present; applied to login and every session-changing route.
- **Resource trust:** `OWN`/`ASSIGNED` are decided only from attributes read server-side by a registered `ResourceAttributeResolver` in the caller's tenant transaction; request-facing references carry no ownership or assignment data. With no resolver registered they never grant.

## Owner decisions — M1-A core tenancy foundation, 2026-10-17 — ACCEPTED

- Canonical promotion and the PostgreSQL 16 database gate are accepted at `aa2b32882ccc25efb85e39781767dfdf1819b184`.
- M1 engineering may begin with M1-A only: tenant and business-entity foundations, identity memberships and RBAC relationships, versioned policy registry, append-only audit, and transactional outbox database/domain foundations.
- `tenant_id` remains the mandatory SaaS isolation boundary; `business_entity_id` is always subordinate to it.
- Authentication sessions, TOTP, pg-boss runtime integration, HCI, pricing, CRM, bookings and operations are outside M1-A.

## Owner decisions — repository unification, 2026-10-16 — ACCEPTED

- **TT-CANON-1:** the product is one multi-tenant Tripper Ticket / Travel OS platform. Canonical implementation baseline is `main` at `cc5e20882c280a327ea3f7412db5cd2ec9a47cbe` in the existing private repository `workhasseib-dotcom/tripper-ticket-platform`.
- `tenant_id` is the SaaS isolation boundary. `business_entity_id` identifies a legal/operational entity inside a tenant.
- The local unborn tree at `D:\tripper-ticket-platform` is legacy/source evidence only and must never receive a fabricated root commit.
- The unrelated `claude/nice-hawking-0er2ht` history stays separate; no wholesale merge, rebase, force-push, or rewrite.
- UOI-1 at `fdd3ac1ab0ecd5bd89f9fcd64b2279a4e5b1d91e` stays isolated until it passes independent review.
- First-party sessions plus TOTP are the authentication direction.
- pg-boss supersedes BullMQ/Redis for job queueing; PostgreSQL remains the system of record.
- Germany/EU is the hosting target; Hostinger VPS is acceptable for Alpha.
- HCI remains on hold until repository unification is accepted.


## Owner directives (given in the mission, 2026-10-01) — ACCEPTED

- Travel OS is a new standalone, multi-tenant SaaS; not a WordPress rewrite, not a Travel Hub
  theme project.
- Travel Hub Egypt is Tenant Zero; other independent travel companies later.
- Systems such as TripperTicket are external sources/integrations; Travel OS is the operational
  and intelligence layer.
- PostgreSQL is the source of truth; Google Sheets is not.
- Tenant isolation is architectural (RLS or equivalent).
- AI never invents facts; writes only through authorized typed actions; high-risk actions need
  human approval unless a tenant approves a deterministic automation policy.
- No scraping or undocumented provider behaviour without separate approval.
- Existing Travel Hub Production remains untouched; separate repository, database, environment
  and domain; migration is its own gated project.
- Architecture first, contracts second, skeleton third, vertical slices after that.
- First mission: architecture package only — no product code; wait for owner approval.

## Architecture decisions — PROPOSED (awaiting owner review)

ADR-0001 … ADR-0030, listed in `docs/ADR/README.md` — except ADR-0009, ADR-0026 and the
service-type part of ADR-0024, ACCEPTED by the owner (OD-21, 2026-10-01), and ADR-0002, 0003,
0004, 0005, 0006, 0007, 0010, 0012 and the Next.js technology in ADR-0011, ACCEPTED (OD-05,
2026-10-01).

## Owner decisions — OPEN

Open: OD-01…OD-03, OD-06…OD-07, OD-09…OD-13, OD-15…OD-19 in `OPEN_QUESTIONS.md`; partly decided: OD-08 (recognition
principle decided); decided: OD-04, OD-05, OD-20 (principle; names pending), OD-14 (via OD-21(h)), OD-21 (all items), OD-22, OD-23.

## Owner decisions — given 2026-10-01

- **OD-21(a), inquiry/quote part, APPROVED:** inquiry and quote are separate from booking statuses. Reason given by
  the owner: customers compare prices across many companies (foreign or Egyptian), groups ask for
  discounts, and hotel prices/availability are still being prepared — that is not a booking.
  Published-price services booked with instant confirmation or payment are confirmed bookings.
- **OD-08 (partial) DECIDED:** revenue is recognized when the service is delivered; if unpaid at
  that moment it is a receivable on the customer; money received before delivery is a deposit.
- **OD-21(e) APPROVED with clarification:** no automation of money movements or cancellations;
  follow-ups (reminders, confirmations, notifications) may be automated (using owner-approved
  templates is the architect's proposed safeguard).
- **AI scope (owner direction):** AI assistants for travellers (package building, quotes,
  follow-up and confirmation notifications, destination guide: city, civilization, entertainment,
  shopping), for drivers and for staff (`08` §14). Concierge autonomy limits proposed as OD-22.
- **Hotel stays (owner clarification):** direct customers (B2C) pay the full amount before the
  booking is confirmed to them; companies/B2B partners follow their contract terms. Cancellation
  and no-show follow each hotel's own cancellation policy (`13` §4b).
- **OD-23 DECIDED:** the customer is charged the same as the hotel's cancellation/no-show charge,
  with an optional additional company fee configurable in settings.
- **OD-21 (b), (c), (d), (f), (h) APPROVED** ("أيوه كلهم"): AI as a module (no separate AI
  service), service types as plug-ins, CRITICAL risk class, supplier portal read-only first,
  transfer-first phase order. ADR-0009, ADR-0026 and the service-type part of ADR-0024 accepted.
- **OD-22 APPROVED:** the traveller concierge may send informational, grounded replies inside
  customer-initiated conversations without per-message approval, under the controls of
  `09` §4a; commitments go to staff; per-tenant draft-only switch.
- **Hotel proposals APPROVED** (owner's words: "اقتراحتك كلها صح و ممتاز"): hold availability with the hotel while the
  quote is open and finalize the hotel confirmation after payment; B2B agreement terms =
  prepayment %, credit limit, due days.
- **OD-21(a) remaining points APPROVED** (owner: "موافق على النقطتين في OD-21(a)"): the booking
  payment status is derived from ledger postings, never entered by hand (`23` §7.4); an Issue is a
  separate record linked to the job, not a job state (`23` §0, §13). OD-21 is fully decided.
- **OD-04 and OD-05 APPROVED** (owner: "موافق على الاستضافة في أوروبا والتقنيات المقترحة"):
  hosting in the EU with region-pinned services and a provider-neutral design (the provider and
  exact EU region are proposed in P0 infra for owner confirmation before any account or cost is
  created); the proposed stack of `02` §4 is approved — ADR-0002, 0003, 0004, 0005, 0006, 0007,
  0010, 0012 and the Next.js technology in ADR-0011 accepted. The remaining ADRs stay proposed
  with the architecture package.
- **OD-20 APPROVED** (owner: "موافق على المستودع الخاص والدومين المنفصل"): the code lives in a
  private GitHub repository under the owning entity, never in the public `travelhub` repository;
  the platform gets its own domain/subdomain, separate from Travel Hub's. The account/organization,
  repository name and domain name are still to be supplied by the owner.
- **P0 contracts go-ahead** (owner: "موافق، ابدأ P0 Contracts", 2026-10-01): contracts v1 drafted in
  `docs/contracts/` (conventions, registry, queries, generated OpenAPI 3.1, events, adapter
  interface, posting rules with vectors, database conventions). The contracts are a DRAFT for
  owner review; the architect proposals inside them are listed as OQ-CON-1 … OQ-CON-9.

- **Contracts v1 APPROVED** (owner: "موافق على العقود، ابدأ الهيكل", 2026-10-01): contracts v1
  (revision 4.1, `docs/contracts/`) are approved and the P0 monorepo skeleton starts. The open
  questions inside the contracts (OQ-CON-1 … OQ-CON-9) and the accountant points under OD-08 stay
  open until answered; changes to approved contracts go by PR with a note here
  (`contracts/CONVENTIONS.md` §14).

## Architect revisions after independent reviews (no owner decision needed; recorded for visibility)

- 2026-10-01 — contracts v1 revisions 2 and 3 after three independent reviews (money, security,
  consistency). Tightened rules that follow from already-approved governance (`09` §2, §6): booking
  intake from unauthenticated channels (e-mail, WhatsApp, paste, upload) never auto-commits (`23`
  §10); AI proposals of MEDIUM/HIGH actions always wait for a human and are never executed by an
  automation policy (`23` §11); money actions become CRITICAL above a tenant threshold (value:
  OQ-CON-9). Revenue recognition is per segment or charge; foreign-currency balances are relieved
  at their recorded base (`contracts/finance/posting-rules.v1.md`).
- 2026-10-01 — P0 skeleton technical choices within the approved stack (OD-05), no owner decision
  needed: TypeScript pinned to 6.0.3 (typescript-eslint does not support 7 yet); exact version pins
  (`save-exact`) with a frozen lockfile in CI; migrations are plain SQL run by a small in-repo runner
  (forward-only, checksummed, one transaction per file as `tos_owner`; Drizzle stays the query layer
  from P1); a technical `sys` schema holds the migration ledger, table classification and the
  context/UUIDv7 helpers; every table is classified (`sys.table_class`) and checked by catalog
  conformance after each migration; request ids are always generated by the server; local
  development uses a private PostgreSQL cluster on port 5544 created by `scripts/db-local.sh`, never a
  database shared with another project.
- 2026-10-01 — skeleton independent review (verdict FAIL: 2 major, 17 minor; nothing exploitable yet
  because no tenant table exists). Both majors were false negatives of the catalog conformance gate
  (partitions were not checked; policies were matched by substring). Fixed with regression tests
  replaying each finding, together with the minors in scope. Database contract v1 tightened
  accordingly (no owner decision needed, change recorded here per `contracts/CONVENTIONS.md` §14):
  exact tenant-policy expression or an explicit reviewed allow-list; partitions checked like their
  parent; `tenant_id` ⇒ class `tenant`; no materialized views, foreign tables or large objects;
  views `security_invoker`; definer functions owned by `tos_resolver` only; `tos_migrator` added to
  the role table; conformance runs inside every migration's transaction.
- **OD-04 hosting detail** (owner, 2026-10-01: "هوستجر", then "ب، والسيرفر في ألمانيا"): the applications run
  on Hostinger VPS in **Germany**; PostgreSQL runs on a **managed** EU PostgreSQL service in Germany (the
  provider operates backups, point-in-time recovery and the standby) rather than self-run on the VPS, because
  the ledger and bookings are the most valuable data. The managed database provider is still to be confirmed
  (OD-04 row in `OPEN_QUESTIONS.md`). Consequence for `18`: the application servers reach the database across
  providers, so the connection is TLS with server verification and restricted to the VPS addresses; Redis runs
  on the VPS (queues are rebuilt from the outbox, never the source of truth). *Correction:* commit `6e5859b`
  recorded France/Paris from an earlier version of the owner's message; the owner's message is Germany.
- **OD-04 database operating model changed to self-run** (owner, 2026-10-02: "VPS زي ما احنا", confirmed
  "أيوه، الداتابيز على الـ VPS"): PostgreSQL 16 runs on Hostinger VPS in Germany, operated by us (option A),
  replacing the managed-database choice recorded above; no Aiven/IONOS. Conditions attached (architect,
  from the option as presented to the owner; risk R19): continuous WAL archiving with point-in-time recovery
  to encrypted backups stored **off the server** in EU storage; a streaming standby on a second VPS in
  another EU location before real bookings are stored; a restore drill every month and before go-live;
  the database never listens on a public address (application ↔ database over a private tunnel); alerts on
  failed backups, replication lag and disk. Go-live gate: backup, restore and failover rehearsed and
  measured against the RPO/RTO of OQ-OPS-1.
- **Migration rehearsal scope** (owner, 2026-10-02: "بروفة النقل من Travel Hub — بدون wordpress"): the
  Travel Hub migration rehearsal (P14) starts with discovery and mapping now, in parallel with P1–P6;
  **WordPress is excluded** — nothing exported from, installed on or changed in it, and its content is not
  migrated. Dry runs wait for the P2–P6 tables. Kit: `docs/migration/`.
- **P14 migration discovery corrections** (owner, 2026-10-02, "P14 MIGRATION DISCOVERY — OWNER DECISIONS"),
  superseding the previous entry's "WordPress excluded": (1) WordPress/WooCommerce is **not a Travel OS
  target** — no install, modification, write or database change — but is inventoried **read-only** as
  `READ_ONLY_LEGACY_SOURCE` (counts/schema/redacted samples first, no personal-data export); (2) initial
  candidate sources S01–S12 with the Google Sheets domains, each classified AUTHORITATIVE / DERIVED /
  REPORTING_ONLY / DUPLICATE / LEGACY / UNKNOWN; (3) **passport numbers are not migrated by default** —
  metadata only (passport_required, passport_received, permit_required, permit_status); actual numbers need a
  separate security/data-retention decision first; (4) time is read in each source's own zone
  (SOURCE_TIMEZONE / ORIGINAL_TIMESTAMP / NORMALIZED_TIMESTAMP), never assumed to be Cairo; (5) booking identity
  = source system/channel + external booking id; no dedup by name, phone, route or amount; round trips only
  when linked explicitly; (6) the full discovery layer is produced before dry runs; (7) progress is reported in
  seven measures and marked PROVISIONAL until the inventory is confirmed; (8) the missing remote does not block
  local work (REMOTE_SYNC_PENDING).
- **P14 discovery baseline and corrections** (owner, 2026-10-02, "P14 MIGRATION DISCOVERY — OWNER DECISIONS + NEXT
  EXECUTION"): commit `fa21523` accepted as the discovery baseline. Corrections: (1) **DATA_RESIDENCY = TBD** for
  migration (open decision OD-24 DATA_RESIDENCY_REGION; safeguards: encrypted transfer, approved storage, no PII in
  Git, redacted samples, least privilege, provenance); (2) **G2 approved**: `UNIQUE (tenant_id,
  source_system_or_channel, external_booking_id)`, never global; name/phone/e-mail/route/date/amount only review
  signals; (3) **round trip = one canonical booking** with separate outbound/return legs, source leg refs kept;
  (4) **G1 business need approved** as an extensible requirement structure (PASSPORT, PERMIT, ROOM_NUMBER;
  NOT_REQUIRED…NOT_AVAILABLE), schema in the P2–P6 contract phase, passport numbers never stored; (5) WordPress
  stays READ_ONLY_LEGACY_SOURCE, stage 1 limited to structure/counts/vocabulary; (6) eight source families
  BUSINESS_KNOWN, none technically confirmed or AUTHORITATIVE; payment/accounting UNKNOWN; (7) Google Sheets first,
  classified per domain; (8)–(10) time, currency and status rules approved (SOURCE_STATUS_RAW kept); (11)
  provenance fields; (12) synthetic migration harness = pipeline proof, not a real dry run; (13) progress tracks
  A–I, framework status separate from data readiness; (15) REMOTE_SYNC_PENDING is non-blocking.
- **P14-J partner API & connectivity discovery** (owner, 2026-10-02): a separate track of P14, not migration
  completion. Binding architecture: partner → adapter → integration gateway → canonical contract → domain; no
  partner types in core modules. Inbound and outbound directions tracked separately (plus resale). Travel Hub
  Partner API v1 is **design only** (future work until the current Transfer flow is stable live). Canonical
  connector contract and `DistributionAdapter` are **drafts** for owner review (`docs/integrations/`).
  Connector gates G0–G9; capabilities never CONFIRMED without evidence (E1–E4); read-only first; migration and
  live connectors share the adapter library but never credentials or modes; no scraping, no live partner
  mutation, no change to Travel Hub Production, Step15, WordPress or the current Transfer Engine. Mock connector
  lab in `packages/connectors` (hypothetical payloads, synthetic fixtures).
- **P14-J owner review** (2026-10-02, base `eb21029` accepted): Intui supplier/carrier API, Test Mode/sandbox and
  reseller/travel-trade API CONFIRMED from owner-verified official sources (evidence register EV-01…EV-05; not
  re-read here, partner domains blocked); **Intui = pilot connector #1** (G1 capture → G2 mapping → G3 documented
  mock → G4 sandbox → G5 e2e; no live API, no production credentials); separate profiles
  INTUI_MIGRATION_READONLY / INTUI_LIVE_SUPPLIER / INTUI_RESELLER with independent credentials and permissions;
  OnWay agency XML API CONFIRMED, supplier API UNCONFIRMED; FindTransfers supplier relationship CONFIRMED from
  official terms, API UNCONFIRMED; World Transfer provider relationship CONFIRMED, identity provisionally World
  Transfer TNC GmbH, provider API REQUIRES_PARTNER_CONTACT; canonical connector contract DIRECTIONALLY_APPROVED,
  NOT_FROZEN; hypothetical Intui mock renamed `mock-intui-hypothetical`, documented fixtures kept separate;
  commercial policy as configuration, never connector code; Partner API = P1 after Transfer go-live stabilization;
  **OD-24 APPROVED**: default data residency Germany/EU, processors verified individually; OD-25 split into A–E.
- **P14-J corrections** (owner, 2026-10-02, base `1f8a568`): (J.1) **technical capability
  ≠ commercial permission** — two layers, PARTNER_CAPABILITY and PARTNER_POLICY/COMPLIANCE, no commercial rules in
  Booking Core; (J.2) every adapter advertises every capability as SUPPORTED/UNSUPPORTED/UNKNOWN, no silent
  emulation; (J.3) policy rules carry partner, source document, clause, effective date and verification status and
  change as configuration only; (J.4) the blanket "no shared credential" rule is **replaced** by credential binding
  + scope (tenant, partner, SANDBOX/PRODUCTION, account scope, allowed capabilities, secret reference, rotation
  version, status), separate credentials per purpose preferred, sharing only when the partner allows it, the scope
  is compatible and the audit records it; (J.5) MIGRATION_READONLY = no external business-state mutation, not
  "HTTP GET"; (J.6) reconciliation strategy selected by capability, no production readiness without a safe one;
  (J.7–J.13) Intui stays pilot #1 with gates G1–G9 and a stop before live mutation, evidence classes
  (LOCAL_AUTHORITATIVE_CAPTURE, EXTERNALLY_VERIFIED_OFFICIAL_SOURCE, PARTNER_PROVIDED_DOCUMENT,
  OWNER_PROVIDED_DOCUMENT), documentation capture never COMPLETE without the documents in the environment,
  INTUI-CONTRACT-MAPPING split into publicly verified capabilities (A) and documented field mapping (B, empty),
  mock-intui-hypothetical = ARCHITECTURE TEST ONLY, IDEMPOTENT REPLAY added, the three Intui profiles never silently
  share permissions, environment, mutation rights or audit scope; (J.14) OnWay supplier API UNKNOWN (inquiry),
  FindTransfers public API UNCONFIRMED (inquiry, no scraping/automation), World Transfer TNC GmbH probable identity,
  CrewMobility not the supplier API; (J.15) non-binding technical inquiries AUTHORIZED; (J.16) connector contract NOT
  FROZEN until the documented Intui mapping, a second different partner mapping, capability negotiation and
  capability/policy separation. Connectors parse partner money and service times with the shared
  `domain-kernel` primitive (`source-values`: original text kept, a missing currency never filled in, nothing
  rounded). Workspace dependency direction is enforced in `scripts/verify.sh` (`scripts/check-deps.mjs` + ESLint):
  `domain-kernel` imports no workspace package; `connectors` and `migration-kit` depend on `domain-kernel` only.
- **Roadmap structure confirmed** (owner, 2026-10-03): the approved roadmap phase table stays unchanged (no phase
  added, removed or renumbered). Cross-cutting workstreams are listed separately — **P14-J** Partner Connectivity /
  Integration Gateway — with their own progress metrics; they do not affect phase-weighted roadmap completion unless
  an approved weighting model is introduced later. P14-J is not placed back into the phase table.
- **P14-J baselined on its own** (owner, 2026-10-03, decision on independent review #17, option A): the earlier
  rule that P14-J is committed together with another workstream is superseded. P14-J establishes its own baseline
  from base `1f8a568` after its own gates and one independent review of the split; work of other workstreams is not
  part of this baseline and no readiness of other workstreams is implied by it.
- **M1-A independent-review corrections** (owner, 2026-10-17): new policy versions must enter as an
  unapproved `DRAFT`; a `USER` audit actor must identify a user account and any supplied membership must belong
  to that same user and tenant; membership-role assignments currently support only `GLOBAL`, `ASSIGNED` and
  `OWN`. `BRANCH` and `TEAM` remain reserved vocabulary and are rejected until those target models exist. These
  invariants are database-enforced by forward migration `0004`; accepted migration `0003` remains immutable.
- **Public landing page** (owner directive, 2026-10-22): `apps/landing` is a dependency-free static site, isolated from
  the platform runtime (no tenancy, IAM, authentication or database code). It ships in early-access mode `pending`
  (no form, no data collection) and describes every capability as in development or planned. Until the approved brand
  files are imported (`phase0/brand/README.md`, G0, OD-12) it uses a plain text wordmark, temporary design tokens
  (`src/assets/css/tokens.css`) and a plain placeholder favicon, all marked as temporary. Landing work lands on a
  feature branch through a pull request. Deployment to the live domain is a separate, owner-confirmed step.
