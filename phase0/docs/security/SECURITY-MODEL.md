# Security Model

Status: **PROPOSED — pending Security Gate.**

## 1. Assets and threats

| Asset | Main threats |
|---|---|
| Customer & traveller PII (names, contacts, nationality, child ages, passport data if ever collected) | Leakage, over-broad staff access, logs/exports, cross-entity access |
| Supplier costs, contract rates, partner terms | Competitor leakage, insider misuse |
| Money records (payables, payouts) | Fraud, unauthorized payout, tampering |
| Credentials, sessions, API keys | Account takeover, credential stuffing, session hijack |
| Files (contracts, vouchers, passports) | Public exposure, malware uploads |
| Brand assets | Unauthorized modification |

## 2. Controls

| Area | Control |
|---|---|
| Authentication | Tables: `auth_token` (reset/invite/MFA-reset, hashed, single use, short expiry), `login_attempt`, `rate_limit_bucket` (ERD §1). Argon2id (memory-hard params reviewed at gate), breached-password check (k-anonymity) where available, TOTP MFA (mandatory for privileged roles), progressive delay with exponential backoff and bot challenge (no hard lockout an attacker could trigger against a victim), no user enumeration in responses |
| Sessions | Random 256-bit token, stored hashed; `HttpOnly; Secure; SameSite=Lax` cookie with `__Host-` prefix; rotation on login/privilege change; idle + absolute timeouts; server-side revocation |
| CSRF | SameSite cookies **plus** synchronizer/double-submit token on all state-changing requests; Origin/Referer check |
| Authorization | RBAC with granular permissions in application services; field-level filtering of cost/terms/restricted PII; RLS by `business_entity_id` as defense in depth |
| Input validation | Zod schemas at every boundary; strict (unknown keys rejected); size limits; output encoding by React; no `dangerouslySetInnerHTML` without sanitizer |
| Rate limiting | Per-IP and per-account for login, password reset, lead capture, tracking redirects; per-API-key for integrations; Postgres-backed token bucket at MVP 1 |
| Files | Access = permission to view the linked subject **and** the file classification (signed contracts and raw offers are `restricted`, as they expose cost). Private bucket, no public ACLs; short-lived signed URLs after permission check; MIME sniffing + extension allow-list; size limits; malware scan before availability; SHA-256 recorded |
| Secrets | Never in Git; loaded from environment/secret manager (OD-01); `.env.example` only; secret scanning in CI (gitleaks) + pre-commit hook; rotation runbook |
| Transport & headers | HTTPS only, HSTS, strict CSP (nonces), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'` |
| Idempotency | `Idempotency-Key` on create endpoints and webhooks; stored request hash + response |
| Audit | Append-only `audit_event` for auth events, permission changes, status transitions, commercial changes, exports, file access to restricted files; runtime roles have INSERT + SELECT (for the viewer) but no UPDATE/DELETE, plus a rejecting trigger |
| Public endpoints | Lead form: CSRF-exempt by design (no session), protected by per-IP/per-form rate limits, bot challenge, honeypot, idempotency key, strict schema; `/t/<code>` redirects only to allow-listed domains |
| Account administration | Entity ADMINs manage memberships only; credential/MFA reset for users with memberships outside the admin's entities or holding OWNER/ADMIN requires OWNER + re-auth (RBAC §3 note ¹) |
| Dependencies | Lockfile, `pnpm audit` + OSV scanning in CI, Renovate with review, no postinstall scripts from unknown packages |
| Backups | Encrypted; off-host but **within the approved EU Frankfurt region only** (OD-01) — database, WAL, replicas, object storage and their replicas; restore tested; erasure tombstones replayed on restore (RECOVERY.md §4) |
| Data residency (OD-01) | Every processor and sink (hosting, backups, logs, traces, error tracking, email/messaging in MVP 2) must process and store production personal data in the EU Frankfurt region; a CI/config test asserts configured regions/endpoints |
| Database trust boundary | RLS and actor binding use per-transaction settings (`SET LOCAL` / `set_config(…, true)`) set by the server from the authenticated session. They defend against application bugs, **not** against SQL injection or a compromised app server (which could set them). Defences for those: parameterised queries only, no dynamic SQL from input, least-privilege roles, connection-pool reset between requests (tested) |
| Database timeouts & role settings | `statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout` and `search_path` passed as connection parameters. PostgreSQL cannot stop a role from persisting its own settings (`ALTER ROLE … SET`), so: a dedicated cluster per environment, CI asserts no persisted role settings, and a **scheduled production monitor pages on-call** when `pg_db_role_setting` or `pg_default_acl` changes, or any large object exists (runtime roles can create large objects and default-ACL rows for themselves; neither is a data path today). Connections of the same pool can see each other's query text in `pg_stat_activity` and terminate each other: all SQL is parameterised (no secrets or tokens in query text) and production revokes query-text visibility where the platform allows |

## 3. PII classification

| Class | Examples | Rules |
|---|---|---|
| `public` | Hotel name, destination | No restriction |
| `internal` | Campaign names, partner trade names | Authenticated staff |
| `confidential` | Contact name/email/phone, lead notes, supplier costs, partner terms | Permission-based; masked in lists where not needed |
| `restricted` | Passport/ID numbers, date of birth, child ages with names, payment references, health/special needs | Need-to-know permission; encrypted at application level (envelope encryption) where stored; never in logs, analytics, AI prompts or exports without explicit restricted-export permission |

Every column holding personal data is tagged in the schema registry
(`packages/db/pii-registry.ts`); CI fails if a new column matching PII patterns is not
classified.

## 4. Safe logging and redaction

- Structured logs with a redaction list driven by the PII registry (email, phone, names,
  tokens, cookies, authorization headers, passport fields).
- Log IDs, not values. Request IDs correlate logs, traces and audit events.
- Error tracking scrubs request bodies by default.

## 5. Privacy operations

- Consent recorded in `contact_consent` per contact and purpose (marketing email,
  WhatsApp, analytics, transactional) with timestamp, source and withdrawal.
- Data subject requests (access, erasure) via an audited procedure that respects legal
  retention for financial records (OD-13, accepted: retention periods are
  policy-controlled configuration, never hard-coded; nothing is purged blindly).
- **Erasure vs immutable records.** Append-only tables (`financial_entry`,
  `payment_record`, `finance_request` once decided, `audit_event`, `status_history`,
  `login_attempt`) store **no plaintext personal data**:
  - people are referenced by ID only;
  - `reason` fields are **reason codes**; any free text is envelope-encrypted with the
    subject's key (or kept in a mutable, redactable note table);
  - `audit_event.before/after` hold field names and non-PII values only; confidential or
    restricted values are omitted or encrypted per subject;
  - `email_hash` / `ip_hash` are **HMAC** with a rotatable, destroyable key (plain hashes
    of IPv4 addresses or emails are reversible);
  - any personal field that must be kept (e.g. `payment_record.reference_enc`) is
    envelope-encrypted with a per-data-subject key.
  Erasure = redact mutable records + destroy that subject's key (crypto-shredding) + write
  an erasure tombstone. Financial and audit facts (amounts, dates, IDs, actors) remain
  intact and reconcilable. Keys are wrapped by an EU key-management key; tombstones are
  replayed after any restore (RECOVERY.md §4). CI fails if an append-only table gains an
  unregistered `text`/`jsonb` column.
- Data residency (OD-01, accepted): EU / Frankfurt; no production personal data outside
  the approved EU region without a new owner decision.

## 6. Failure observability

Health/readiness endpoints; job failure dashboards and dead-letter queue alerts; alerting
on auth anomalies (failed-login and challenge spikes per account and per IP, account locks), RLS denials, outbox backlog, backup failure, and
reconciliation mismatches.

## 7. Security gate checklist

Evidence: database-layer controls are proven by `proofs/phase0/run.sh` (adversarial,
real PostgreSQL); application-layer controls are specified as mandatory adversarial
acceptance tests per gate in [SECURITY-TEST-PLAN.md](SECURITY-TEST-PLAN.md).

 (must pass before feature work beyond foundations)

1. Threat model reviewed (this document).
2. Auth, session, CSRF, RBAC, RLS designs reviewed by an independent reviewer.
3. RLS negative tests designed (cross-entity read/write must fail).
4. Secret scanning + dependency scanning configured in CI.
5. PII registry + redaction approach defined.
6. Owner decisions OD-01 (hosting/residency), OD-09 (MFA scope) and OD-13 (retention)
   answered.
