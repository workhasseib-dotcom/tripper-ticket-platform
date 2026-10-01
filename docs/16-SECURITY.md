# 16 — Security Model

Status: PROPOSED. Legal requirements (GDPR for EU travellers, Egypt's Personal Data Protection
Law No. 151 of 2020, other source markets) need legal review before production (OQ-SEC-1).
Nothing here claims compliance; it defines the controls the architecture provides.

## 1. Threat model (summary)

| Threat | Primary controls |
|---|---|
| Tenant A reads/writes tenant B data | RLS ENABLE+FORCE, composite FKs, tenant-bound sessions/jobs/caches/files/AI, adversarial test matrix (`05` §8) |
| Privilege escalation inside a tenant | Policy engine + scopes, step-up MFA, four-eyes, DB grants per runtime role, no runtime owner/BYPASSRLS |
| External actor (driver/supplier/customer) overreach | Separate origins and session types, assignment-based RLS, column-restricted views |
| Account takeover | Argon2id, MFA (TOTP/WebAuthn) mandatory for privileged roles, rate limits, breached-password check, session revocation, login anomaly alerts |
| Forged or replayed webhooks | Signature verification, timestamp window, idempotency keys, per-integration secrets |
| Prompt injection / AI misuse | Untrusted-data boundary, typed actions only, approval for HIGH risk, recipient resolution from records (`09` §6) |
| Data exfiltration via exports, Sheets, AI providers | Export permissions + audit, classification-aware exports, AI data policy per task |
| Insider misuse | Audit with before/after, break-glass for vendor support, access logs for sensitive files |
| Supply chain | Locked dependencies, SBOM, dependency scanning, signed images, minimal base images |
| Infrastructure compromise | Least-privilege IAM, KMS, network segmentation, no public DB, encrypted backups |

## 2. Authentication

- Email + password (Argon2id, breached-password check), **magic links** (purpose-bound, short
  TTL, hashed at rest, limited uses; opening shows a confirm step before the session is created,
  so e-mail link scanners cannot consume them), **2FA** (TOTP and WebAuthn/passkeys), SSO (SAML/OIDC) later per
  tenant.
- **Server-side sessions** in PostgreSQL (revocable, listable per user, bound to surface),
  HttpOnly + Secure + SameSite cookies, rotation on privilege change, idle and absolute
  timeouts per surface (shorter for console privileged roles; field app longer but device-bound).
- MFA mandatory for owner, finance, admin and any role holding HIGH-risk approval permissions.
- Field app: device enrolment by staff-issued one-time code; lost device → revoke sessions.
- Self-hosted library-based auth vs managed identity provider: OD-06 (trade-off: control/data
  residency vs effort).

- Identifiers are UUIDv7: they reveal creation time and are not secrets — authorization never
  relies on an id being hard to guess.

## 3. Application security

- **CSRF**: SameSite cookies + CSRF token on state-changing requests for cookie-authenticated
  surfaces; APIs for integrations use bearer credentials (no cookies).
- **Input validation**: every command/query input validated by its schema at the edge;
  output encoding in the UI; strict Content Security Policy; no `dangerouslySetInnerHTML` with
  untrusted content; rich text sanitized server-side.
- **SQL safety**: parameterized queries only (ORM/query builder), no string-built SQL; dynamic
  sorting/filtering from allow-lists.
- **Rate limits**: per IP, per user, per tenant, per integration; stricter on auth, magic link
  issuance, public forms, AI endpoints.
- **Idempotency** keys required on all external writes and money commands (`10` §5).
- **Files**: type/size validation, malware scanning, private storage, signed URLs with short
  TTL, per-access authorization and access logs for sensitive classes.

## 4. Secrets and encryption

- Secrets (provider keys, webhook secrets, OAuth tokens) in a secrets manager; integration
  credentials stored as references, envelope-encrypted with KMS keys; rotation runbooks; no
  secrets in repository, images, logs, prompts or error messages.
- Encryption in transit (TLS 1.2+) and at rest (managed DB/storage encryption).
- **Field-level encryption** for passport numbers, document images, payment-adjacent data and
  raw provider payloads containing PII; per-tenant data keys enable crypto-shredding on
  offboarding **after** legally retained records (financial, audit) are re-encrypted under a
  separate archive key held for the retention period.

## 5. Audit

- `audit.audit_event` append-only (trigger + grants), written in the same transaction as the
  change: who (actor type/id, requested_by / approved_by for AI and automation), what (action, resource), when
  (server time), before/after (redacted per classification), source (UI/API/integration/AI/
  automation), reason, session, request id, trace id; IP stored hashed or truncated per policy.
- Financial and security audit records are retained per retention policy and excluded from
  user-facing deletion.

## 6. Data classification and PII

| Class | Examples | Handling |
|---|---|---|
| Public | Product descriptions | — |
| Internal | Operational notes, assignments | Tenant-scoped |
| Personal | Names, contact points, travel dates, hotels, flights | Minimization, masks, consent-aware messaging |
| Sensitive personal | Passport numbers/images, special-needs requirements | Field encryption, purpose-bound access, access logs; recommended never sent to AI providers |
| Financial | Payments, refunds, ledger | Append-only, four-eyes, restricted roles |
| Secret | Credentials, keys | Secrets manager only |

A data dictionary (per column classification) is maintained with the migrations; CI fails if a
new column lacks a classification.

## 7. Backup and restore

- Managed PostgreSQL with point-in-time recovery; daily encrypted snapshots copied to a second
  location in the approved region; object storage versioning.
- Proposed targets (owner to confirm, OQ-OPS-1): RPO ≤ 15 minutes, RTO ≤ 4 hours for
  production.
- **Restore drills** at least quarterly into an isolated environment, with integrity checks
  (ledger balances, row counts, RLS policies present).

## 8. Retention and erasure

Retention classes per data type (e.g. passport copies deleted N days after travel; marketing
data until consent withdrawn; financial records per legal period) — values are OD-13.
Erasure requests: personal data erased or pseudonymized across tables, files, AI memory and
knowledge, search projections; financial and audit facts are kept with pseudonymized party
references where law requires retention.

## 9. Data export and portability

- Tenant export (offboarding / on request): complete, machine-readable (JSON/CSV per entity +
  files manifest), produced by an audited job, delivered via expiring signed link, CRITICAL
  risk action with step-up MFA.
- Data subject export: per customer/traveller.

## 10. Security testing

Adversarial database tests (tenant isolation, roles, grants, RLS policy set pinned, append-only,
money guards), route × role matrix, IDOR suite, webhook signature/replay tests, prompt-injection
suite, dependency and container scanning in CI, external penetration test before first
production tenant and annually.
