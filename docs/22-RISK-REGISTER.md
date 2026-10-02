# 22 — Risk Register

Status: PROPOSED. Likelihood (L) and impact (I): 1 (low) – 5 (high). Owner = role responsible
once the team exists.

| # | Risk | L | I | Mitigation | Trigger / signal |
|---|---|---|---|---|---|
| R1 | **Scope too large for the team/timeline** — the product becomes a permanent work-in-progress | 5 | 5 | Vertical slices with gates; transfer-first MVP; strict P0 contracts; defer P8+ until MVP is in daily use | Slice exceeds estimate by >50%; features started before gate |
| R2 | **Cross-tenant data leak** (DB, cache, files, search, AI retrieval) | 2 | 5 | RLS FORCE + composite FKs + tenant-bound jobs/caches/files/AI; adversarial suite as release gate; pen test | Any isolation test failure |
| R3 | **AI produces wrong facts or unsafe actions** (hallucinated times, wrong customer, unapproved send) | 4 | 5 | Grounding validator, typed actions only, HIGH-risk approval, eval gates, kill switches, intake review-first | Grounding violations > 0; rejection spikes |
| R4 | **Booking-source APIs unavailable or undocumented** (TripperTicket, marketplaces, website) | 4 | 4 | Discovery first; import/e-mail intake fallback; adapter isolation; no scraping without approval | Discovery finds no API; partner refuses access |
| R5 | **Overlap/confusion with the separate Tripper Ticket platform** (two CRMs, duplicated investment, mixed data between businesses) | 3 | 4 | Owner decision OD-02 before adapter design; capability ownership matrix; strict business separation | Requirements appearing in both products |
| R6 | **Financial incorrectness** (double postings, FX errors, refunds over cap, unreconciled cash) | 3 | 5 | Double-entry ledger, append-only, DB money guards, idempotency, daily reconciliation, accountant sign-off on posting rules | Reconciliation mismatches |
| R7 | **Data-protection / legal non-compliance** (GDPR for EU travellers, Egyptian PDPL, passport data, consent for messaging, cross-border transfer to AI providers) | 3 | 5 | Legal review before production (OQ-SEC-1); minimization; field encryption; retention; DPAs; region pinning | Legal review open at P5/P7 |
| R8 | **WhatsApp channel restrictions** (template approval, 24-hour window, number quality rating, BSP costs) | 4 | 3 | Template library per language, consent capture, e-mail fallback, quality monitoring | Template rejections; quality warnings |
| R9 | **Operational adoption** (drivers with poor connectivity/old phones, staff used to Sheets/WhatsApp groups) | 4 | 4 | PWA offline queue, simple field UI, shadow-run period, training, keep Sheets export as bridge | Low acknowledgement rates; parallel spreadsheets persist |
| R10 | **Migration from Travel Hub production disrupts business** | 2 | 5 | Strangler approach, read-only discovery, dry runs, module-by-module cutover, rollback = source stays authoritative | Unexplained reconciliation differences |
| R11 | AI cost growth / provider dependency | 3 | 3 | Per-task budgets, model classes, caching of deterministic parts, multi-provider gateway | Cost per booking above target |
| R12 | Key-person dependency (owner + one engineer/AI agent hold all context) | 4 | 4 | Canonical docs, ADRs, CURRENT_STATE/DECISIONS kept current, reviewed handovers | Decisions not recorded |
| R13 | Time-zone / local-time errors in pickups and flights | 3 | 4 | Local time + IANA zone stored with every travel event; tests across DST changes and zones | Pickup-time complaints |
| R14 | Tax / e-invoicing obligations unknown (Egypt e-invoice/e-receipt, VAT on tourism) | 3 | 4 | Accountant decision OD-08 before P6 go-live; exportable ledger | Unanswered by P6 |
| R15 | Vendor lock-in on cloud/managed services | 2 | 3 | Containers, PostgreSQL, S3-compatible storage, OTel, IaC | — |
| R16 | **Owner-decision backlog** (21 open ODs gate phases) | 4 | 4 | Decisions grouped by the phase they block (`CURRENT_STATE.md`); weekly decision review | A phase waits on an OD |
| R17 | Lost/stolen field devices with cached customer data | 3 | 3 | Minimal cache window, encrypted at rest, wipe on revoke, TTL, re-auth after offline grace | Device loss reports |
| R18 | Short-notice time-zone / DST rule changes (Egypt has changed DST rules at short notice) | 3 | 4 | Local time authoritative, instants recomputed on tzdata updates, tzdata update runbook | Government DST announcement |
| R19 | **Self-run PostgreSQL on VPS** (OD-04): a lost disk, failed backup or missed upgrade loses or exposes bookings and the ledger | 3 | 5 | Off-server encrypted backups with PITR; standby VPS in another EU location before real bookings; monthly restore drill; private tunnel only; backup/replication/disk alerts; go-live gate on a measured restore and failover | Backup job fails or ages > 24 h; replication lag; restore drill missed or failed |

**Top 10 for owner attention:** R1, R3, R2, R4, R6, R7, R5, R16, R9, R10.
