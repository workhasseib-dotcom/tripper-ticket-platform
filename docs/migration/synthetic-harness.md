# Synthetic migration harness — MIGRATION PIPELINE PROOF

Owner, 2026-10-02: real dry runs need the P2–P6 tables, but the pipeline is proven now on **fabricated,
non-personal fixtures**. This is a **pipeline proof, not a real-data dry run**: no Travel Hub personal data, no
WordPress access or writes, no production access.

Code: `packages/migration-kit` (framework-free TypeScript, uses `domain-kernel` for money and time).
Run: `pnpm --filter @travel-os/migration-kit test`.

| Proven behaviour | Test (`packages/migration-kit/test/`) |
|---|---|
| Normalization: minor units, local travel time + zone + instant, SOURCE_STATUS_RAW, full provenance | `pipeline.test.ts` — normalization |
| Currency: missing → quarantine; `$`/`LE` → quarantine unless owner-confirmed; extra decimals → reject | currency rules |
| Time zone: UTC and offset exports converted to the service place's local time; original kept | timezone rules |
| Unknown time zone → quarantine (service and record times), never Cairo by default | timezone rules |
| Unknown status → quarantine; raw status kept | status mapping |
| Duplicate detection: signals (name, phone, e-mail, date, route, amount) open review candidates only; never merge; one signal is not enough | duplicate detection |
| Tenant isolation: same source + id in two tenants = two bookings; review never crosses tenants | identity |
| Identity = tenant + source system + external booking id; idempotent re-import; changed content = conflict, not overwrite | identity |
| Round trip = one booking with outbound and return legs; leg refs kept; explicit links grouped with alias; look-alikes → review | round trips |
| Passport number values dropped everywhere; presence → PASSPORT requirement | passport numbers |
| Requirement metadata (PERMIT crosswalk, ROOM_NUMBER presence) mapped; unknown → quarantine | requirement metadata |
| Reconciliation math: every record accounted for; balances per currency, never across currencies; a lost leg is detected | reconciliation math |
| Stage-1 profiler never prints personal or free-text values | `profile.test.ts` |
| Source inventory matches its frozen rules (Germany/EU residency per OD-24, nothing AUTHORITATIVE, WordPress read-only) | `inventory.test.ts` |

Shapes used here (`BookingDraft`, `LegDraft`, `Requirement`, `Provenance`) are drafts that inform the P2–P6
contracts; they are not the canonical tables. The reconciliation's source-side totals use an independent parser
so that a bug in normalization cannot hide itself.
