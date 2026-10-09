# Decision Log

Format: ID · date · status (PROPOSED / ACCEPTED / SUPERSEDED) · decision · reason.
Decisions become ACCEPTED only when the Architecture Gate passes or the owner accepts
them explicitly. Reviews are stored in `docs/decisions/reviews/`.

## Architecture & engineering decisions

| ID | Date | Status | Decision | Reason |
|---|---|---|---|---|
| DEC-001 | 2026-09-26 | ACCEPTED (owner mandate) | Tripper Ticket is standalone: no Travel Hub code, DB, credentials, customers, assets or hidden dependencies | Separate company; avoid cross-business leakage |
| DEC-002 | 2026-09-26 | ACCEPTED (owner mandate) | Brand lock: only supplied SVG logos, byte-identical, verified by checksum manifest | Protect approved identity |
| DEC-003 | 2026-09-26 | PROPOSED | External operators (incl. a future Travel Hub link) connect only via versioned, authenticated API | No shared DB; clean contracts |
| DEC-004 | 2026-09-26 | PROPOSED | Modular monolith: Next.js web + worker + PostgreSQL; strict package boundaries | Speed + integrity for MVP; extract later only with reason |
| DEC-005 | 2026-09-26 | ACCEPTED (owner mandate) | Money = bigint minor units + ISO 4217; rates in basis points; no floats | Financial correctness |
| DEC-006 | 2026-09-26 | PROPOSED | Markets, groups, personas, channels, hooks, angles, partner types, revenue models are data tables, not enums | Extensibility without migrations |
| DEC-007 | 2026-09-26 | PROPOSED | Tenant isolation by `business_entity_id` in app layer **and** PostgreSQL RLS; app DB role without BYPASSRLS | Defense in depth |
| DEC-008 | 2026-09-26 | PROPOSED | No separate warehouse in MVP 1; outbox events + daily snapshots prepare for it | Avoid premature infrastructure |
| DEC-009 | 2026-09-26 | PROPOSED | First-party auth (Argon2id, hashed DB sessions, TOTP) instead of a hosted identity provider | Full control of RBAC/entity scoping; revisit if SSO needed (OD-09) |
| DEC-010 | 2026-09-26 | PROPOSED (rev. 2) | `hotel_request.request_status` is stored only for `NEW … VERIFIED` plus terminals `NO_AVAILABILITY` / `EXPIRED` / `CANCELLED`; from `SENT_TO_CLIENT` onward the pipeline status is derived from quote and booking (STATE-MACHINES §4) and never stored | Single authority for quote/booking state (review R1 B8, R2 N10) |
| DEC-011 | 2026-09-26 | PROPOSED | pg-boss for background jobs | Transactional enqueue; no Redis in MVP |
| DEC-012 | 2026-09-26 | PROPOSED | Drizzle for typed queries; forward-only hand-written SQL migrations | Reviewable SQL incl. RLS/triggers |
| DEC-013 | 2026-09-26 | PROPOSED | `financial_entry` append-only; corrections by reversal | Auditability |
| DEC-014 | 2026-09-26 | PROPOSED | AI is an actor type that can never hold approve/verify/publish/price permissions | AI advisory-only, enforced in code |
| DEC-015 | 2026-09-26 | PROPOSED | Supplier offers (incl. contract-derived) must be human-VERIFIED before any quote line references them | No unverified commercial values reach clients |
| DEC-016 | 2026-09-26 | PROPOSED | Same-tenant composite FKs + `business_entity_id` on every tenant table incl. children; no runtime DB role has BYPASSRLS; public codes globally unique, resolved via SECURITY DEFINER lookup | Architecture review R1 B1/B2 |
| DEC-017 | 2026-09-26 | PROPOSED | Revenue recognised per booking-line `revenue_model_code`; commissionable bookings post commission only (GBV as memo) | Prevents revenue/margin double counting (R1 B4) |
| DEC-018 | 2026-09-26 | PROPOSED | Verified offers lock when quoted; quote lines snapshot cost; corrections supersede | Single cost authority (R1 B5) |
| DEC-019 | 2026-09-26 | PROPOSED | Four-eyes rules have no exceptions, including OWNER; commercial-authority role grants need OWNER approval | Separation of duties (R1 B7, N10) |
| DEC-020 | 2026-09-26 | PROPOSED | AI permissions by allow-list (`permission.ai_allowed`), not deny-list | Closes AI-authority leaks (R1 B15) |
| DEC-021 | 2026-09-26 | PROPOSED | `crm` owns all contacts; `attribution` owns lead source (`lead_attribution`); hotel status = derived + separate override | Remove duplicate authority (R1 B10, B11, B17) |

## Owner decisions (answered by the owner on 2026-09-26)

| ID | Question | Owner decision | Status |
|---|---|---|---|
| OD-01 | Hosting, region, data residency | EU hosting and data residency, **Frankfurt** region. Architecture stays provider-neutral. **No production personal data outside the approved EU region** without a future owner decision (applies to hosting, backups, logs, error tracking, email/messaging and any processor). | ACCEPTED |
| OD-02 | Online payment provider | Manual payment recording for MVP 1. | ACCEPTED |
| OD-03 | Accounting export | CSV accounting export. | ACCEPTED |
| OD-04 | RBAC; may SALES see supplier cost? | SALES may see sell price and margin percentage; SALES may **not** see supplier cost by default. | ACCEPTED |
| OD-05 | Approval thresholds, commission eligibility | Four-eyes approval for verified commercial offers. Partner/affiliate commission eligible only after (1) travel/service completed **and** (2) required customer payment confirmed. | ACCEPTED |
| OD-06 | Lead qualification criteria | CRM-SALES §2 criteria accepted. | ACCEPTED |
| OD-07 | Attribution lookback | 90 days. | ACCEPTED |
| OD-08 | MVP 1 UI languages | English + Arabic (RTL). | ACCEPTED |
| OD-09 | MFA / SSO | MFA mandatory for privileged roles; SSO not required for MVP 1. | ACCEPTED |
| OD-10 | Contract expiry notice | 45 days. | ACCEPTED |
| OD-11 | Follow-up cadence; dormancy | 2 / 5 / 10 days; partner dormant after 90 days. | ACCEPTED |
| OD-12 | Logo usage | Supplied official logo assets only; no invented geometry, no redraw. | ACCEPTED |
| OD-13 | Retention | Retain legally/financially required records; never purge blindly. Personal data must support erasure/redaction where permitted while preserving required financial/audit facts. Detailed retention periods are policy-controlled configuration, not invented in code. | ACCEPTED |
| OD-14 | AI provider | No external AI provider in MVP 1. | ACCEPTED |
| OD-15 | Business entities | One initial business entity: Tripper Ticket; architecture stays multi-business ready. | ACCEPTED |
| OD-16 | Git remote | Private GitHub repository + canonical local working copy `D:\tripper-ticket-platform`. | ACCEPTED |
| OD-17 | Pre-arrival lead time | Not yet answered — default 3 days; needed by G7. | OPEN (non-blocking for Batch 1) |
| OD-18 | Partial deposits | Not yet answered — not in MVP 1 (full payment or approved credit). | OPEN (MVP 2) |

Refunds (OD-05 scope): no refund threshold policy is configured, so the fail-closed default
applies — every refund requires OWNER four-eyes approval.

**Advisory for OD-04 (raised by the G2 security review, owner to reconfirm):** showing SALES
both the sell price and the margin percentage lets SALES derive supplier cost to within
one basis point. OD-04 stands as accepted; if cost must stay truly hidden, SALES would see
a margin band (e.g. "below floor / on target / above target") instead of an exact percentage.

**Advisory for OD-09 (raised by the G2 security re-review, owner to reconfirm):** MFA is
mandatory for privileged roles, and "privileged" is derived from permissions. Because
SALES can view restricted PII on its own records (`pii.restricted.view`, own scope), SALES
is privileged under that rule and therefore needs MFA. Alternatives: accept MFA for SALES
(recommended — it handles passport-level data), or remove restricted-PII access from SALES.

## Log of events

- 2026-09-26 — Phase 0 documentation drafted on branch `docs/phase-0-foundation`. Created
  outside the owner workstation (cloud session without access to `D:\` or the brand
  folder); must be imported to `D:\tripper-ticket-platform`. Brand assets not yet
  imported. Architecture and Security gates NOT passed (no independent review yet;
  owner decisions open).
- 2026-09-26 — Architecture review round 1 on `9564c17`: **BLOCK** (18 BLOCK, 10 NOTE) —
  record in `reviews/G1-round1-9564c17.md`. All 18 BLOCKs fixed plus NOTEs 1–10 (partly);
  added `docs/architecture/STATE-MACHINES.md`. Awaiting round 2 by a different reviewer.
- 2026-09-26 — Review round 2 on `ef3ea6b` (different reviewer): **BLOCK** — B1 and B3
  residual, 10 new BLOCK (N1–N10), 8 NOTE. Record: `reviews/G1-round2-ef3ea6b.md`. All
  fixed; awaiting round 3 by a third reviewer.
- 2026-09-26 — Review round 3 on `2a94af2` (third reviewer): **BLOCK** — 5 new BLOCK,
  8 NOTE. Record: `reviews/G1-round3-2a94af2.md`. All fixed; awaiting round 4.
- 2026-09-26 — Review round 4 on `b5b4050` (fourth reviewer): **BLOCK** — 4 new BLOCK,
  8 NOTE. Record: `reviews/G1-round4-b5b4050.md`. Fixed by simplification (no deposits in
  MVP 1, `quote_option` table, collection mode at offer level, scope-aware fail-closed).
- 2026-09-26 — Review round 5 on `5923b88` (fifth reviewer): **BLOCK** — 2 new BLOCK
  (cancellation charges, credit utilization), 8 NOTE. Record:
  `reviews/G1-round5-5923b88.md`. All fixed; awaiting round 6.
- 2026-09-26 — Review round 6 on `a07ee61` (sixth reviewer): **BLOCK** — 2 new BLOCK
  (commissionable cancellation payable, booking-cancel cascade), 8 NOTE. Record:
  `reviews/G1-round6-a07ee61.md`. All fixed; awaiting round 7.
- 2026-09-26 — Review round 7 on `2acbba0` (seventh reviewer): **BLOCK** — 1 new BLOCK
  (refund approval authority contradiction), 8 NOTE. Record: `reviews/G1-round7-2acbba0.md`.
  Fixed (refund approval OWNER-only when four-eyes applies); awaiting round 8.
- 2026-09-26 — Review round 8 on `c0a7346` (eighth reviewer): **BLOCK** — 1 new BLOCK
  (goodwill adjustments not identifiable), 8 NOTE. Record: `reviews/G1-round8-c0a7346.md`.
  Fixed (`adjustment_reason`, "customer concessions" definition); awaiting round 9.
- 2026-09-26 — Review round 9 on `bd82fd2` (ninth reviewer): **BLOCK** — 1 new BLOCK
  (adjustment four-eyes contradiction), 8 NOTE. Record: `reviews/G1-round9-bd82fd2.md`.
  Fixed: manual adjustments always four-eyes; `finance_request` holds pending items;
  awaiting round 10.
- 2026-09-26 — Review round 10 on `2190db7` (tenth reviewer): **PASS** — no BLOCK, 8 NOTE.
  Record: `reviews/G1-round10-2190db7.md`. NOTEs applied as a follow-up (layout
  regressions in ERD, `finance_request` state machine, manual-entry definition,
  payouts/settlements always four-eyes); confirmation review of that diff required before
  the gate is recorded as closed.
- 2026-09-26 — Scoped confirmation review of `2190db7..af6bc99`: **PASS**, 5 NOTE —
  applied (MVP-SCOPE settlement wording, payout policy leftovers, payouts never create
  payment_records, refund/concession cap wording, enforceable system-reversal rule).
  G1 technical review complete; formal close awaits owner acceptance of OD-02…OD-08.
- 2026-09-26 — Final scoped check of `af6bc99..16dd077`: **PASS**, 3 NOTE. Record:
  `reviews/G1-confirm-16dd077.md`. NOTE 1 applied (revenue-model row list; partner/affiliate
  payables reversed on line cancellation) — to be re-read in the G2 Security Gate review.
  NOTE 3 (restructure finance_request guard text) deferred as wording only.
- 2026-09-26 — Phase 0 closeout: scoped review of `0d42cbf` **BLOCK** (reversed payables
  still payable; no payout cap). Record: `reviews/G1-scoped-0d42cbf.md`. Fix prepared on
  `fix/g1-payable-reversal`; requires independent re-review before merge.
- 2026-09-26 — Fix branch re-reviews: `e2e7f1c` BLOCK → `f34a524` BLOCK → `d844f44`
  **PASS** (four different reviewers). Four NOTEs carried to G2 (see review record).
- 2026-09-26 — Owner decisions OD-01…OD-16 recorded (`16e76f4`). Money-integrity gate:
  authoritative payment/refund reversal model + PostgreSQL proofs (`06b8f75`).
- 2026-09-26 — Independent money review of `06b8f75`: **BLOCK** (four-eyes spoof via
  request insert, request reuse / payout amount not bound, isolation-level double refund,
  doc contradictions). Independent Security Gate review of `06b8f75`: **BLOCK** — 2
  critical (C-1 one-person money movement; C-2 backup/bucket replication outside the EU
  region), 4 block (session/membership grants, erasure vs append-only/restore, missing
  binding tests, MFA scope). Records: `reviews/G2-money-06b8f75.md`,
  `reviews/G2-security-06b8f75.md`. All fixed on `phase0/money-fix`; proofs 119/119;
  awaiting independent re-review.
- 2026-09-26 — Re-reviews of `7403f63`: money **BLOCK** (1: forgeable `executed_at`),
  security **BLOCK** (0 critical; 1: pre-login path). Record: `reviews/G2-rereview-7403f63.md`.
  Fixed on `phase0/money-fix-2`; proofs 149/149; 7/7 new-control mutants caught.
- 2026-09-26 — Final security review of `6a80a18`: **BLOCK** (0 critical; 1: fail-open MFA
  flag in `create_session`). Record: `reviews/G2-final-6a80a18.md`. Fixed on
  `phase0/money-fix-3`; proofs 168/168; confirmation review pending.
- 2026-09-26 — Final money review of `6a80a18`: **BLOCK** (1: ON CONFLICT DO NOTHING could
  forge execution). Record: `reviews/G2-money-final-6a80a18.md`. Fixed on
  `phase0/money-fix-4` (claim in AFTER triggers); proofs 173/173; confirmation pending.
- 2026-09-26 — Confirmation reviews: money `216af47` **BLOCK** (N1 receipt could cite and
  "execute" a request; N2 execution reconciliation fail-open without entity), security
  `f66e62c` **BLOCK** (B-2 session cap bypass via mixed intervals; E6–E8 untested
  controls). Record: `reviews/G2-confirm-216af47-f66e62c.md`. Fixed on
  `phase0/money-fix-4`; proofs 215/215; 9 mutants (7 caught, 2 masked by the other
  independent kind layer, both-removed caught). Fresh confirmation reviews pending.
- 2026-09-26 — Confirmation reviews of `899b81b`: security **PASS** (0 critical, 0 block;
  6 notes), money **BLOCK** (B1 job role could not run execution reconciliation; B2
  four-eyes/serialization controls not pinned by tests). Record:
  `reviews/G2-confirm-899b81b.md`. All findings and notes fixed on `phase0/money-fix-5`;
  proofs 255/255; 21 mutants all caught. Final confirmation of both gates pending.
- 2026-09-26 — Confirmation reviews of `f15211d`: security **PASS** (0 critical, 0 block;
  6 notes), money **BLOCK** (NB-1 eight documented bindings without a test; NB-2 ledger
  postings ignored actor status). Record: `reviews/G2-confirm-f15211d.md`. All fixed on
  `phase0/money-fix-6`; proofs 285/285; 17 of 18 mutants caught, 1 masked by the new
  row-level reconciliation layer. Final confirmation of both gates pending.
- 2026-09-26 — Batch 1 carry-over (accepted): dedicated reconciliation owner role and CI
  body-hash pinning for every SECURITY DEFINER function.
- 2026-09-26 — Confirmation reviews of `4ecd4dc`: security **PASS** (0 critical, 0 block),
  money **BLOCK** (NB-3: reversal-copy fields other than amount untested). Record:
  `reviews/G2-confirm-4ecd4dc.md`. Fixed on `phase0/money-fix-7`, plus two systematic
  coverage sweeps (every RAISE, CHECK, UNIQUE, FK, FORCE RLS and policy disabled one at a
  time): all survivors now tested or recorded as equivalent with the reason; proofs 358/358.
- 2026-09-26 — Confirmation reviews of `bda6c2f`: money **BLOCK** (B-1 system-posting
  reversal four-eyes untested; B-2 collected amount grant untested), security **BLOCK** (B1
  per-entity session check, B2 LOCKED status, B3 privileged inviter — all untested). No code
  defect found by either reviewer. Record: `reviews/G2-confirm-bda6c2f.md` (includes a
  correction to the previous equivalence reason). Fixed on `phase0/money-fix-8`; every
  reviewer survivor with an effect now caught; proofs 384/384.
- 2026-09-26 — Account locking: failed logins never lock an account (delay + challenge
  only); LOCKED is a deliberate security action by the system or an admin. Reconciles
  STATE-MACHINES with SECURITY-TEST-PLAN (owner may revisit).
- 2026-09-26 — Confirmation reviews of `c57d282`: money **BLOCK** (4 single-condition test
  gaps), security **BLOCK** (LOCKED session path, write surface, no-context coverage). No code
  defect. Record: `reviews/G2-confirm-c57d282.md`. Fixed on `phase0/money-fix-9` plus a
  condition-level sweep of 497 mutants (every AND/OR operand, row-comparison element and
  operator direction); remaining survivors are classified equivalent with the reason; the
  complete privilege map of every role is pinned; proofs 477/477.
- 2026-09-26 — Confirmation reviews of `c2861c0`: money **BLOCK** (reversal-target binding
  untested with both layers removed; creation guard per kind; owner append-only per operation),
  security **BLOCK** (role memberships outside the privilege map). No code defect. Record:
  `reviews/G2-confirm-c2861c0.md`. Fixed on `phase0/money-fix-10`; every reviewer mutant with an
  effect now caught; proofs 508/508.
- 2026-09-26 — Confirmation reviews of `dfaad40`: money **BLOCK** (rules proven per kind only),
  security **BLOCK** (parameter / catalog-function / other-schema privilege paths). No code
  defect. Record: `reviews/G2-confirm-dfaad40.md`. Fixed on `phase0/money-fix-11`: an execution
  matrix runs every rule for every executable kind; execution-time four-eyes proven on its own;
  catalog-wide privilege and ownership checks; proofs 722/722.
- 2026-09-26 — Confirmation reviews of `df23740`: money **BLOCK** (shape / target / cross-kind /
  status rules not yet in the matrix), security **BLOCK** (catalog-relation grants, admin-only
  holder, database ACL). No code defect. Record: `reviews/G2-confirm-df23740.md`. Fixed on
  `phase0/money-fix-12`; the matrix runs 25–30 rules for every executable kind; proofs 843/843.
- 2026-09-26 — Confirmation reviews of `49743f5`: money **PASS** (0 critical, 0 block; 104 of
  114 mutants caught, survivors masked / no effect / Batch 1), security **BLOCK** (BLOCK-S1: RLS
  policy set not pinned; no cross-entity read test on the money tables for `tt_app` in another
  entity or for `tt_worker`). No code defect. Record: `reviews/G2-confirm-49743f5.md`. Fixed on
  `phase0/money-fix-13` (policy set pinned by equality, entity-B money fixtures through the real
  write path, invisibility tests) together with every reviewer note; proofs 878/878.
- 2026-09-26 — Batch 1 carry-over (accepted, from the `49743f5` reviews): refuse at request
  creation a reversal target that is not on the request's booking (today refused at execution,
  X rows); migration CI allows no `tt_test` schema; body-hash pinning also covers
  `session_guard` and `membership_guard`; payout cap and ledger booking write (F08) unchanged.
- 2026-09-26 — Confirmation reviews of `d8554fe`: money **PASS** (0 critical, 0 block; 179 of 209
  mutants caught, every survivor masked by a tested layer, without effect, or Batch 1), security
  **BLOCK** (BLOCK-S2: the non-null audit actor was untested with an entity context but no user).
  No code defect. Record: `reviews/G2-confirm-d8554fe.md`. Fixed on `phase0/money-fix-14` (S5b),
  plus the money note (F24: reconciliation tells payout from adjustment) and the cheap security
  notes (schema ACL pinned; sequence USAGE outside `tt` checked); proofs 882/882.
- 2026-09-26 — Carry-over (accepted, from the `d8554fe` security review): how system jobs name
  their audit actor (Batch 1 decision; today no actor-less row can be written); production
  monitor also covers `pg_default_acl` rows and large objects (or `lo_*` EXECUTE revoked from
  PUBLIC where the platform allows); G4 RBAC row names explicit negative tests for colleague
  membership changes and session revocation.
- 2026-09-26 — Confirmation reviews of `6538f5b`: money **BLOCK** (BLOCK-1: execution
  reconciliation's amount / currency / refund-vs-reversal awareness untested for payout,
  adjustment and refund; detection-only), security **BLOCK** (BLOCK-S3: the composite same-tenant
  FK on `financial_entry.booking_id` — the only layer for system postings — untested). No code
  defect. Record: `reviews/G2-confirm-6538f5b.md`. Fixed on `phase0/money-fix-15`: F25–F27 and F6b
  pin every reconciliation branch that has an effect; S2c and S6f (every tenant FK same-tenant,
  FK map pinned); owner / definer attributes pinned; proofs 892/892.
- 2026-09-26 — Carry-over (accepted, from the `6538f5b` security review): session revocation
  has no actor rule at the database layer (membership changes do) — Batch 1 adds an
  active-member actor check or G4 proves it at the API; the audit actor is bound to the asserted
  session user, not to an active membership (actor provenance, G3/G4); same-pool connections can
  read each other's query text (parameterised SQL; production revokes visibility where possible).
- 2026-10-01 — **G2 money and security confirmation PASS on the same frozen SHA `97654d0`**
  (branch `phase0/money-fix-15`): money PASS (0 critical, 0 block; 241 valid mutants, every
  survivor unreachable or masked by a tested layer), security PASS (0 critical, 0 block; 186
  valid mutants, 180 killed, survivors masked or without effect; managed-platform-like setup
  passes). Record: `reviews/G2-confirm-97654d0.md`. Commits after `97654d0` change documentation
  only. Phase 0 closes when the owner's local evidence (`scripts/verify-phase0.ps1
  -ExpectedPhase0Commit 97654d0412ff47e1d713717f62bdac5f715556aa`) also passes.
- 2026-10-01 — Batch 1 carry-over (accepted, from the `97654d0` reviews):
  **mandatory** — the API rejects non-integer minor units before they reach the database
  (PostgreSQL's assignment cast silently rounds 1.5 to 2 in a `bigint` column); add a payment-side
  reversal-of-a-reversal reconciliation fault; F27's fixture cites requests that do not exist
  (replace with real ones); pin view `reloptions` (`security_invoker`); behavioural tests for the six
  composite FKs that guards mask today (pinned by S6f); id-existence oracles (booking primary key,
  `invite_member` FK error) stay low impact with random ids and invitee resolution by e-mail;
  `tt.business_entity` codes and status are readable by every pool (review before a second
  business is onboarded, OD-15).

