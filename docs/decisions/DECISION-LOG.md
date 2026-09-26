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
| DEC-010 | 2026-09-26 | PROPOSED | RFQ header status after `CLIENT_ACCEPTED` is a projection of the booking status | Single authority for booking state |
| DEC-011 | 2026-09-26 | PROPOSED | pg-boss for background jobs | Transactional enqueue; no Redis in MVP |
| DEC-012 | 2026-09-26 | PROPOSED | Drizzle for typed queries; forward-only hand-written SQL migrations | Reviewable SQL incl. RLS/triggers |
| DEC-013 | 2026-09-26 | PROPOSED | `financial_entry` append-only; corrections by reversal | Auditability |
| DEC-014 | 2026-09-26 | PROPOSED | AI is an actor type that can never hold approve/verify/publish/price permissions | AI advisory-only, enforced in code |
| DEC-015 | 2026-09-26 | PROPOSED | Supplier offers (incl. contract-derived) must be human-VERIFIED before any quote line references them | No unverified commercial values reach clients |

## Owner decisions required

| ID | Question | Needed by | Safe default if deferred |
|---|---|---|---|
| OD-01 | Hosting provider, region, data residency (EU/UK/GCC customers) | G2 | None — must answer |
| OD-02 | Online payment provider (later) | MVP 2 | Manual payment facts only |
| OD-03 | Accounting system for export | MVP 2 | CSV export |
| OD-04 | Final RBAC matrix; may SALES see supplier cost? | G1 | SALES sees sell price + margin % only, not cost |
| OD-05 | Approval thresholds: offer four-eyes amount, margin floor exceptions, payout/refund limits, commission eligibility rule | G1 | Four-eyes on all offers; commission eligible after travel completion + payment |
| OD-06 | Lead qualification criteria | G1 | Criteria in CRM-SALES §2 |
| OD-07 | Attribution lookback window | G1 | 90 days |
| OD-08 | UI languages at MVP 1 | G1 | English + Arabic (RTL) |
| OD-09 | MFA for all users at MVP 1? SSO needed? | G2 | MFA mandatory for privileged roles; optional others |
| OD-10 | Contract expiry notice (days) | G6 | 45 days |
| OD-11 | Follow-up cadences; partner dormancy days | G5 | 2 / 5 / 10 days; dormant after 90 days |
| OD-12 | Logo clear-space and minimum sizes | G3 (UI) | Use supplied files only, no layout rules invented |
| OD-13 | Data retention periods (leads, financial records, files) | G2 | Keep financial records; ask before purging anything |
| OD-14 | AI provider, region and data-processing terms | MVP 3 | No AI in MVP 1 |
| OD-15 | Business entities to create (legal names, countries, base currencies) | G4 | One entity "Tripper Ticket" pending legal details |
| OD-16 | Where the canonical Git remote lives (private GitHub repo name/org) | G0 | Local only at `D:\tripper-ticket-platform` |

## Log of events

- 2026-09-26 — Phase 0 documentation drafted on branch `docs/phase-0-foundation`. Created
  outside the owner workstation (cloud session without access to `D:\` or the brand
  folder); must be imported to `D:\tripper-ticket-platform`. Brand assets not yet
  imported. Architecture and Security gates NOT passed (no independent review yet;
  owner decisions open).
