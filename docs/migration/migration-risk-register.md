# Migration risk register (P14)

L = likelihood, I = impact (1–5). Linked to the project register `../22-RISK-REGISTER.md`.

| # | Risk | L | I | Mitigation | Signal |
|---|---|---|---|---|---|
| M1 | The real system of record is unclear (several sheets/files disagree) | 4 | 5 | classify per source × entity; owner decides authority before mapping | two sources disagree on the same booking |
| M2 | Bookings exist only in WordPress or chats and are lost | 3 | 4 | WordPress inventoried read-only (S08); R10 lists WordPress-only ids for decision | S08 counts not explained by other sources |
| M3 | Wrong time zone shifts pickups or flights | 3 | 5 | per-field SOURCE_TIMEZONE; quarantine when unknown; R3 field-by-field check | dry-run time differences |
| M4 | Currency guessed or summed across currencies | 3 | 5 | currency rules; quarantine; per-currency reconciliation | R4/R5 differences |
| M5 | Wrong merges of customers or round trips | 3 | 4 | no automatic merge; explicit round-trip links only; review queue | review-queue volume, complaints in shadow run |
| M6 | Personal data leaks during discovery (samples, chats, repo) | 2 | 5 | redaction, encrypted channel, nothing personal in repo; secret/PII scan before commits | any raw personal value outside the channel |
| M7 | Passport numbers imported by accident | 2 | 5 | discarded at extraction (Q12); R11 scan must be zero | R11 > 0 |
| M8 | Status values mapped by guess | 3 | 4 | crosswalk only from real values; quarantine others | unmapped values in a run |
| M9 | Discovery stalls waiting for owner answers or exports | 4 | 3 | stage-1 requests are small (counts/schema); progress shows PROVISIONAL and blockers | no new source confirmed for 2 weeks |
| M10 | Running the WordPress SQL on the live site with a writable user | 2 | 4 | script is SELECT-only; run on a backup copy or a SELECT-only user by the site admin | — |
