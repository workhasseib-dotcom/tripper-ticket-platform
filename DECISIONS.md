# Decisions Log

Format: date — decision — status — source. Architecture decisions are detailed in
`docs/ADR/`. Owner decisions are recorded here verbatim when given.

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
- **UOI-1 Universal Order Intake** (owner, 2026-10-02; renamed from "P15" on review, roadmap phase numbers stay immutable) is a separate cross-cutting workstream converging every channel on
  ONE canonical intake boundary (canonical intake → validation → duplicate/conflict → review policy → canonical
  booking draft → domain), reusing the approved IntakeItem and CanonicalBookingDraft contracts, P14 normalization and
  signals and P14-J connectivity — no provider- or channel-specific domain models; deterministic first, AI only where
  it adds value and never bypassing validation; structured API data mapped deterministically; Travel Hub prefers
  human confirmation; passport numbers SENSITIVE_EXCLUDED; tenants share code only. Implementation consolidated
  money/time parsing into `domain-kernel` and duplicate signals into `migration-kit` so connectors, migration and
  intake use one implementation each.
- **Roadmap: UOI-1 is a cross-cutting workstream** (owner, 2026-10-03): **UOI-1** Universal Order Intake & AI
  Recognition is listed with P14-J under cross-cutting workstreams (P15 remains Full customer portal + tenant
  onboarding); own progress metrics, no effect on phase-weighted roadmap completion.
- **Sensitive numeric data — security and data integrity** (owner, 2026-10-03, review #10 gate): card leakage and
  over-redaction are separate risks; silent irreversible removal of phone numbers or dates is unacceptable, above all
  for copy/paste where no original is retained. No more separator patching: the group-linking scanner is kept and
  every possible card chain is classified CONFIRMED_SENSITIVE (redacted) / SAFE_NON_SENSITIVE (kept) /
  AMBIGUOUS_NUMERIC_CHAIN (never persisted as such, never silently destroyed). Ambiguous chains: copy/paste and
  uploads → INTAKE_NOT_PERSISTED (`SENSITIVE_NUMERIC_AMBIGUITY`, lines/rows named without the digits, corrected
  resubmission); e-mail / WhatsApp (original available) → persisted with the number withheld, QUARANTINED
  `SENSITIVE_REVIEW_REQUIRED`. Warnings and errors never repeat a suspected card number, code or expiry. Details and
  measured rates: `docs/intake/PROVENANCE.md` §Numeric chains.
- **Numeric-safety closure** (owner, 2026-10-03): **OD-32** — WhatsApp uses the external-source ambiguity path only
  with a stable message reference and a configured retention that keeps the message retrievable, otherwise the
  copy/paste rule; **OD-33** — Luhn validity alone never confirms a card, unlabelled 13–19-digit values are
  AMBIGUOUS unless corroborated (card label, CVV/CVC/CID, expiry, card-specific field, bounded card context). No more
  separator patching: a documented **supported card grammar** (digits incl. Unicode decimal digits, spaces, tabs,
  wrapping, hyphens, direction/format marks, list markers, grouping parentheses, card labels, CVV/CVC/CID incl.
  spaced digits, expiry) is the termination rule — outside it a suspicious chain is AMBIGUOUS and never persisted
  raw (a chain with evidence of other data — a phone / reference line, a list separator — is kept as that data;
  `PROVENANCE.md` lists the outside-grammar forms and their measured rates). Generated property tests and a 20k/50k-character performance budget guard the policy. **Superseded for card detection by the
  fail-closed decision below (OD-32 and OD-33 stay in force).**
- **Fail-closed card detection — UOI-1 numeric safety redesign** (owner, 2026-10-03, after review #16 BLOCK; owner
  choice "OPTION 1 — FAIL-CLOSED CARD DETECTION"). Reason: weak "safe" hints (headers, count words, list numbering or
  separators, a leading zero, neighbouring operational numbers) let card digits survive or destroyed legitimate data
  in reviews #10–#16. They are removed, not patched. The classifier core is replaced; one implementation cycle, then ONE
  fresh independent review — if it fails, the owner decides the baseline structure (no review #17/#18 patch loop).
  (The joint P14-J + UOI-1 baseline rule of this decision is superseded by the review #17 decision below.)
  - **FC-1 Card invariant — absolute** (owner amendment, policy review 2026-10-03). ANY normalized chain of 13–19
    digits that passes Luhn MUST NEVER BE PERSISTED RAW — in whole or in part (no surviving prefix or suffix). No safe
    grammar overrides this rule; there is no issuer-prefix exemption (not restricted to numbers beginning 2–6). A
    *card candidate* is any run of linked digit groups (link grammar FC-2) whose digits number 13–19 and pass Luhn.
  - **FC-2 Link grammar (how digits join; structure only, never evidence of safety).** Digits: every Unicode decimal
    digit read as ASCII. Inside a line, groups link across whitespace / invisible format characters with at most three
    punctuation characters (in-grammar link) or across up to six non-letter characters (outside-grammar link — the
    candidate can then be AMBIGUOUS at most, never CONFIRMED). a `+` that starts a number never links ("… +20 100 …"); a `+` glued to the digits before it ("4111+1111") is an outside-grammar link. Across
    lines a number may continue over at most four lines with at most two blank lines between pieces. A line-leading
    list marker (`1)`, `2.`, `3-`, `(4)`) is read both as a marker and as card digits, each marker on its own. A
    digit group in parentheses reads as the group.
  - **FC-3 Strong grammars (token boundaries — never an exemption from FC-1).** Tested grammars recognise operational
    tokens: (a) international phone number — `+`, country code, 8–15 digits, phone grouping; (b) written date and
    date-time — DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY, 2-digit years, YYYY-MM-DD, valid calendar values, one separator per
    date, times hh:mm(:ss); (c) airline e-ticket — 3-digit airline code `-` 10 digits (optional `-` coupon); (d) IBAN —
    country letters, check digits and BBAN of the country's length, mod-97 valid. They serve only to set token
    boundaries, keep unrelated numbers from being joined, classify non-card operational data positively and preserve
    surrounding legitimate data: complete tokens of one grammar next to each other (a list or range of dates /
    date-times, several e-tickets) are separate numbers and are not joined into one chain; an IBAN's components are
    never joined with digits outside it. But every token stays subject to FC-1: if the digit payload of a token itself
    satisfies FC-1 (a `+` number of 13–15 digits or an e-ticket whose 13 digits pass Luhn; for an IBAN a linked run of
    its digit groups — review #17 IBAN policy below), the token is AMBIGUOUS_NUMERIC_CHAIN — routed whole, never
    partly removed. A strong grammar is never a formatting bypass for card data. NOT evidence of anything, alone or
    combined: a leading zero, a header or label text (booking, phone, reference, room, price …), list numbering,
    count words (adults, nights, rooms …), list separators, amounts or price layouts, neighbouring numbers, a local
    phone format.
  - **FC-4 Classification of a card candidate.** CONFIRMED_SENSITIVE only with explicit card evidence: a card /
    payment-card label on its lines or on a label-only line just before; a CVV/CVC/CID association; an expiry
    association (OD-33: a plausible MM/YY right after the digits or alone at the start of the next line); a
    card-specific structured field. Linked outside the grammar → AMBIGUOUS_NUMERIC_CHAIN at most. Everything else →
    AMBIGUOUS_NUMERIC_CHAIN. There is no SAFE outcome for a card candidate. A CONFIRMED candidate always quarantines the item (`PII_POLICY_VIOLATION`) — a card
    redaction is never silent. (Corrected after review #18: CONFIRMED redactions are not listed in `sensitiveReview`,
    which names ambiguous / withheld lines only.) A reference label no longer downgrades an expiry
    association ("Booking 3241572959384000 06/26" is CONFIRMED and flagged, OD-33). Pieces of a written date are never
    an expiry and never part of a card record: "… 17/08/2026" does not make "08/2026" the expiry of a reading that
    ends in "17" (FC-3 — the date token keeps its data; such a chain is MIXED and withheld, not CONFIRMED).
  - **FC-5 Clean or mixed (whole field / line rule).** A *chain* is a maximal run of linked digit groups (FC-3
    boundaries applied). When the card candidates of a chain cover every digit group of the chain — list-marker digits excepted, and an
    unlabelled expiry (MM/YY) with an optional 3–4-digit code directly after the card counted as part of the card
    record — the chain is CLEAN: it is removed as one unit (`[CARD REDACTED]` / `[NUMBER WITHHELD]`, expiry and code
    with it). Otherwise the chain is MIXED: card digits cannot be separated cleanly from other digits, and **the whole
    of every line the chain touches** is routed — nothing is partially redacted and persisted, no prefix or suffix of
    the candidate survives, no neighbouring operational value is silently removed.
  - **FC-6 Routing.** AMBIGUOUS (clean) and every MIXED chain: copy/paste, manual entry, uploaded PDF / CSV / XLSX →
    INTAKE_NOT_PERSISTED, `SENSITIVE_NUMERIC_AMBIGUITY`, `sensitiveReview` names line/row, field label and kind
    (`AMBIGUOUS_NUMERIC_CHAIN` or `MIXED_NUMERIC_LINE`) — never the digits; a CSV/XLSX booking group is not persisted on
    its own. Retrievable external source (e-mail body/forward/PDF attachment; WhatsApp per OD-32) → raw digits
    withheld (a MIXED chain: the whole lines withheld as `[LINE WITHHELD]`), item QUARANTINED
    `SENSITIVE_REVIEW_REQUIRED` (sticky), only the source reference, hash and safe metadata retained. CONFIRMED clean
    chains keep today's path (redacted, quarantined `PII_POLICY_VIOLATION`). Operator input (edit values, edit and
    reject reasons) containing any card candidate is refused without echo. No secret echo anywhere.
  - **FC-7 Pax extraction is deterministic or absent.** A line (split into segments at `,` `;` `|` parentheses and at
    each `Label:`) is read in one notation per segment: count-before-unit ("2 adults 1 child", "2 ADT 1 CHD") or
    label-before-count ("Adults: 3", "ADT 2 CHD 1", "Adults-2"). A segment is extracted only if exactly one notation
    assigns every pax number in it; a number with an age after it ("5 years") or an equipment word ("child seat") is
    not a pax number. If both or neither notation fit, or one role gets two different values in the item, no count is
    extracted for those roles and the operator gets a safe warning (`pax_ambiguous`) — never a guess.
    Implementation (`packages/intake/src/pax.ts`; each point only narrows extraction): a *pax number* is a stand-alone
    number of ≤ 3 digits next to a pax unit (only whitespace, or one of `:` `=` `-` between unit and count), not part
    of a range, time, date, decimal or sum and not an age; numbers next to no pax unit are other data and are not read.
    A role read twice on one line ("2 adults; 2 adults") and every role on a line that breaks the party down by group
    ("Room 1: …", "2 rooms", "… each", "per room") are ambiguous — per-group counts are never the booking's. The same
    value stated again on another line is a repetition and is kept; a different value makes the role ambiguous. An
    ambiguous role is an error (`EXTRACTION_LOW_CONFIDENCE`, field `pax`) until the operator states that count.
  - **FC-8 Performance.** One linear pass: digit groups and links computed once; candidates bounded (≤ 19 digits,
    ≤ 4 lines, ≤ 64 readings per start group when line-leading list markers are read both ways); strong tokens recognised once per text by anchored, bounded patterns;
    clean/mixed decided per chain from coverage; no catastrophic / backtracking behaviour on unbounded input. Unicode
    spaces, tabs, form feeds and invisible format characters are trimmed at line ends when the text is normalized
    (a blank line that carried a form feed keeps it as the PDF page-break signal). HARD ACCEPTANCE GATE: every save path < 1.5 s on
    100 000-character input. ENGINEERING TARGET: ≤ 0.75 s worst case (fresh process) — desirable, not a release blocker
    when the gate passes comfortably and growth is demonstrably linear. 20 k / 50 k / 100 k adversarial budgets stay
    in the tests.
  - **FC-9 Expected cost (accepted).** More input is routed for correction: unlabelled 13–19-digit references and
    IDs; chains that join several numbers through in-grammar separators (two local phones joined by `/`, numbered ID
    lists, multi-line price lists, numeric tables); every line next to a card that cannot be separated; and — because
    FC-1 is absolute — values that look like international phone numbers, e-tickets or other strong tokens whose
    13–19-digit payload passes Luhn by coincidence. This false-positive cost is ACCEPTED: safety takes priority over
    automatic acceptance. Routing is never loss: copy/paste asks for a corrected resubmission, external sources keep
    the original for review. No rate is published until measured on the new implementation.
  - **FC-10 Retired.** Every SAFE exemption of a card candidate, and the weak-hint evidence rules (header / label / reference / phone-line / price / room context,
    list rules, list separators, phone trunk, `+`-led chain, amount and day.month rules, anchors, count-word guard,
    alphanumeric glue) and every measured figure produced under them. `PROVENANCE.md` §Numeric chains carries the new
    model; measurements are taken again after implementation.
- **Review #17 decision — baseline split, IBAN policy, one bounded fix** (owner, 2026-10-03; review #17 BLOCK on
  the first fail-closed implementation: card digits kept when a card span shared a line with a separately withheld
  chain, a quadratic IBAN path, pax totals fabricated by a legacy pattern, contradicted measurements). Option A:
  P14-J is baselined on its own (`c5a69bd`); UOI-1 stays uncommitted and blocked until its numeric-safety
  implementation passes its own fresh review. The fail-closed MODEL stays accepted; one bounded implementation fix:
  (B1) when any card span shares a line with a held-back / mixed block, every line of every span in that group is
  withheld — never skipped, no raw digits survive because another block is already held; (B2–B4) the review #16
  wrapped-card and numbered-neighbour classes stay covered, and a legitimate value is never CONFIRMED as a card with
  its data destroyed: a written date with mixed separators ("13-03/2026") is a date token, and an expiry glued to the
  number by `-` `/` `.` ("… 790-05-45", a phone tail) is not card evidence — such a reading stays AMBIGUOUS (withheld,
  routed); (B5) the IBAN path is linear (100 000 characters
  < 1.5 s); (B6) every pax count, the total included, goes through the FC-7 parser — ranges, decimals, sums before a
  role, capacity / limits and per-vehicle or per-room breakdowns are never a count (no extraction, `pax_ambiguous`);
  (B7) contradicted claims retracted ("REVIEW #17 INVALIDATED — NOT YET MEASURED") until re-measured. **IBAN
  policy:** a valid IBAN does not override FC-1 — when a linked run of its digit groups (13–19 digits) passes Luhn the
  entire IBAN token is AMBIGUOUS_NUMERIC_CHAIN (copy/paste: not persisted; retrievable external source: the whole
  token withheld, item quarantined for review); never a partial redaction, never the suspected card digits kept, never
  SAFE because mod-97 passes. Option C (a joint commit with a known card-storage defect) rejected. If the fresh review
  of the fix still finds raw card persistence, silent legitimate-data loss, pax fabrication or a performance-gate
  failure: stop and return to the owner — no automatic review #19 cycle.
- **Review #18 decision — Text Intake baseline** (owner, 2026-10-03; review #18 BLOCK: pax totals fabricated from
  ranges / limits / per-vehicle wording, card digits stored raw from comma-grouped CSV cells and in metadata (file
  names, WhatsApp ids), CSV cells beyond the header dropped, legitimate values after a card expiry CONFIRMED and
  destroyed). Option A — narrow scope, one final bounded cycle. **Supported scope: text only** — copy/paste, manual
  text, e-mail body (and forward), WhatsApp body under OD-32 — and only where every persisted string crosses one
  persistence boundary. **HOLD** (not ingested, `UNSUPPORTED_INPUT_TYPE`, metadata only: tenant, channel, reason,
  hash, time): CSV, XLSX, PDF / file uploads, e-mail attachments (no name, type or content kept), partner-API events
  into intake (the P14-J connector package is unchanged; structured strings need the structured-import boundary
  first — agent reading of "text only", flagged to the owner). **Central persistence boundary:** no externally
  supplied string is persisted because it came from another field or path; every value is (A) typed and validated by
  its own contract, (B) passed through the same sensitive-numeric boundary as the text, or (C) withheld / represented
  by a safe derived reference. Metadata: WhatsApp message ids, chat reference and business number and e-mail
  Message-ID / thread id become digit-free derived references (per tenant, never card-shaped); mailbox and folder are
  the tenant's configured values; sender and forwarded original sender must be valid addresses; timestamps must be
  ISO-8601 (else null); an identifier or sender carrying a possible card number means the message is not persisted
  (`SENSITIVE_NUMERIC_AMBIGUITY`, the field named by path, never the value). A final guard scans every string leaf of
  an item before it is kept, other than the stored sanitized text (the boundary's own output) and values proven to be
  pieces of it (system hashes, the artifact reference and the intake id exempt only while they match their own
  contracts; the draft idempotency and content keys are digit-free); a hit → not persisted. **Pax: closed grammar** — a count only from a whole
  line in the documented forms ("Adults: 3", "3 adults", "2 adults, 1 child", "Pax: 4", "4 pax", Arabic
  equivalents); ranges, minimum / maximum, per car, several vehicles, conflicting labels, decimals, sums, prose → no
  count, `pax_ambiguous`. **Card redaction boundary:** a confirmed redaction covers one exact proven span (every
  reading the same extent, evidence tied to that candidate — a card label right before it, a label-only line right
  above it, a security code / expiry right after it); otherwise every line the chain touches is withheld whole and
  named; an unconfirmed chain over several lines withholds each line. **IBAN (final):** a valid IBAN plus adjacent /
  continued digits forming a linked 13–19-digit Luhn candidate → the composite is AMBIGUOUS_NUMERIC_CHAIN, withheld
  whole, never cut through the IBAN; mod-97 is never a card-safety bypass. **Visa (final):** "visa" alone is not card
  evidence — only as the label of the number right after it or with expiry / CVV / CVC / CID / card wording tied to
  the candidate; capitalization never counts. Claims invalidated by review #18 stay "NOT YET MEASURED" until
  re-measured. **Stop rule:** if the one fresh review finds raw card persistence, partial PAN persistence, silent
  legitimate-data destruction, fabricated pax totals, an unsupported path persisting data, or > 1.5 s at 100 000
  characters — stop, park UOI-1, redesign the persistence architecture separately. P14-J stays at `c5a69bd`.
