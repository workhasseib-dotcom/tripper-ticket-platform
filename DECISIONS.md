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

ADR-0001 … ADR-0030, listed in `docs/ADR/README.md`.

## Owner decisions — OPEN

OD-01 … OD-20 in `OPEN_QUESTIONS.md`.
