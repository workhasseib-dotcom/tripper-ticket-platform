# 20 — Migration Strategy from Travel Hub

Status: PROPOSED; **discovery in progress since 2026-10-02** (`docs/migration/`, percentages PROVISIONAL).
**WordPress / WooCommerce is not a Travel OS target** — nothing is installed on, modified in or written to it,
and its database is never changed — **but it is inventoried read-only as a legacy historical source**
(`READ_ONLY_LEGACY_SOURCE`; counts, schema and redacted samples first, no personal-data export). Passport
numbers are not migrated (metadata only). **Travel Hub Production is not touched by this project.** Migration is a
separate, gated project (Phase "Migration rehearsal" in `21-ROADMAP.md`) with its own owner
approval.

## 1. What is known and unknown

- Known (from the mission): Travel Hub Egypt currently runs production systems (a WordPress
  website and other operational tools; Google Sheets is used in operations). Candidate sources named by
  the owner (2026-10-02) are listed in `docs/migration/source-inventory.md`; none is confirmed yet.
- **Unknown (discovery required, OD-16)**: the exact current stack, where bookings, customers,
  drivers, suppliers and payments are recorded today, data volumes, data quality, and which
  integrations already exist. No assumption is made; nothing is migrated before discovery.

## 2. Strategy: strangler, not big bang

1. **Parallel intake (no production change)**: Travel OS receives Tenant Zero bookings through
   channels that do not require modifying production — e-mail forwarding of booking
   notifications, provider exports and manual entry. The WordPress website is not connected to
   Travel OS; it is only read (read-only discovery) as a historical source.
2. **Shadow operations**: operations team uses Travel OS for a subset (e.g. transfers in one
   branch) while existing tools remain the system of record; daily reconciliation compares both.
3. **Module-by-module cutover**: when a module's reconciliation is clean for an agreed period,
   Travel OS becomes the system of record for that module; the old tool becomes read-only for it.
4. **Historical data import** (customers, past bookings for CRM history, suppliers, drivers,
   rates) via the same Intake/Import pipeline — never direct SQL into core tables — with dry
   runs in staging on anonymized copies, then a rehearsed production import.

## 3. Migration rehearsal (gated)

| Step | Output |
|---|---|
| Discovery (read-only) | Source inventory, data dictionary per source, volumes, quality report |
| Mapping specification | Source field → canonical field, ownership, transformation, rejects |
| Dry run #1 (staging, anonymized) | Import report: counts, rejects, duplicates, reconciliation |
| Fix + dry run #2 | Target: zero unexplained differences |
| Owner sign-off | Go/no-go per module |
| Production import window | Read-only freeze of the source module, import, reconciliation, sign-off |
| Rollback plan | Source remains authoritative until sign-off; Travel OS import is reversible (tagged batch) |

## 4. Reconciliation checks

Counts per entity and per period; per-booking key fields (dates, pax, service, price, currency);
financial totals per period and per currency (revenue, payments, outstanding); customer contact
dedup report; orphan detection (bookings without customers, jobs without bookings).

## 5. Rules

- No production write access is requested for migration; read-only exports only, approved by
  the owner per source.
- Data residency for migrated data: **Germany / EU** (OD-24 approved 2026-10-02); every external processor handling
  protected customer data is verified individually. Personal data moves only through encrypted channels into approved storage; staging
  uses anonymized copies.
- Financial history: imported as opening balances + historical documents for reference, unless
  the accountant requires full historical ledger reconstruction (OD-08).
