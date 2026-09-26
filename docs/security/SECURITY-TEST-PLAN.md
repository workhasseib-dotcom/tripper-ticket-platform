# Security Test Plan

Two layers:

1. **Database layer — proven now** by `proofs/phase0/run.sh` against a real PostgreSQL 16:
   tenant isolation and fail-closed RLS, composite-FK tenant-escape prevention, IDOR at the
   database level, the dual membership/session policy, the pre-entity definer function,
   audit and ledger immutability (even for the table owner), privilege escalation attempts,
   PUBLIC function execution, background-job scoping and least privilege, and the full
   money-integrity model (FINANCE-MODEL §5). Batch 1 turns these proofs into the permanent
   CI integration suite (Testcontainers) against the real migrations.
2. **Application layer — cannot exist before the application.** The adversarial tests
   below are **mandatory acceptance criteria**: the named gate cannot pass without them
   green in CI. Each is a negative test (the attack must fail).

| Area | Required adversarial tests | Gate |
|---|---|---|
| Migrations = proofs | Every rule proven in `proofs/phase0` re-proven against the real migrations; CI fails if any function is PUBLIC-executable, any runtime role has BYPASSRLS, or any tenant table lacks FORCE RLS or `business_entity_id` | G3 |
| Secret handling | gitleaks pre-commit + CI on full history; `.env*` never tracked; app refuses to start with missing or placeholder secrets; secrets never appear in logs (log-capture test) | G3 |
| Logging / redaction | Structured-log test injects email, phone, token, cookie, passport-like values and Authorization headers; the captured output contains none of them; error-tracking payloads scrubbed | G3 |
| Input validation | Unknown keys rejected; oversized bodies rejected (413); type confusion (numbers as strings, floats in money fields, negative amounts) rejected; money never parsed as float (property tests) | G3 |
| Security headers | CSP with nonce, HSTS, `frame-ancestors 'none'`, `nosniff`, referrer policy present on every route (snapshot test) | G3 |
| Session security | `__Host-` cookie with Secure/HttpOnly/SameSite; fixation (token rotates at login and privilege change); idle and absolute expiry; revoked, expired and disabled-user sessions rejected; logout revokes server-side; token stored hashed only | G4 |
| MFA boundaries (OD-09) | Privileged = derived from permissions (RBAC §5), CI-checked; a privileged role is inert until MFA is enrolled; privileged roles cannot reach any route without MFA; MFA cannot be skipped by calling the API directly; recovery codes single-use; MFA reset by ADMIN limited per RBAC note ¹; re-auth required for role assignment, refund/payout approval, exports, policy activation | G4 |
| CSRF | Every state-changing route rejects missing or invalid tokens and cross-origin Origin/Referer; public lead endpoint is the only CSRF-exempt route and is rate-limited + idempotent | G4 |
| Rate limiting | Login and password-reset brute force → progressive delay with backoff and bot challenge (no hard lockout an attacker can trigger), no user enumeration (identical responses and timing envelope); public lead form and `/t/<code>` limited per IP and per form | G4 |
| RBAC / IDOR (API) | For every route × role: allowed roles succeed, others get 403; object IDs from another entity return 404; field-level filtering hides supplier cost from SALES (OD-04), partner terms, restricted PII | G4 |
| Financial approval boundaries (API) | Self-approval, approval by a non-OWNER for refunds/payouts, approval without re-auth, replay of an approved request, and approval of a request from another entity all fail at the API | G4 / G7 |
| Private file access | No public bucket ACLs; signed URLs short-lived and single-object; cross-entity file id → 404; restricted files need permission on the linked subject; infected or unscanned files never served; content-type sniffing blocked | G4 / G5 |
| PII classification | CI fails when a new column matching PII patterns lacks a classification in the PII registry; restricted fields encrypted; crypto-shredding erasure test: after key destruction the personal fields are unreadable while financial facts reconcile | G4 |
| Background jobs | Jobs run as `tt_worker`; each job's entity comes only from its outbox/scheduler row (RLS WITH CHECK), never from a caller-supplied payload; a forged payload naming another entity reads/writes nothing; reconciliation fails closed without entity context; retries are idempotent; dead-letter visible | G3 |
| Backup / restore (OD-01, OD-13) | Backups, WAL, replicas and object-storage copies exist only in the approved EU Frankfurt region; a restore drill on staging meets RPO ≤ 15 min / RTO ≤ 4 h; restored data passes the reconciliation views and RLS proofs; **restore-after-erasure**: erase a subject, restore an older backup, replay tombstones → the subject's personal data is unreadable before the system reopens | G3 (setup) / G11 (drill) |
| Data residency sinks (OD-01) | Configuration test fails if any log, trace, error-tracking, email/messaging, object-storage or backup endpoint is outside the approved EU region | G3 (and each new integration) |
| Definer functions & pre-login path | For `auth_lookup`, `verify_mfa_material`, `redeem_auth_token`, `record_login_attempt`, `rate_limit_take`, `create_session`, `switch_entity`, `list_memberships`, `resolve_session`, `resolve_public_code`, `write_pre_entity_audit`, `revoke_my_sessions`, `invite_member`: pinned `search_path`, owned by `tt_definer`, column-level grants only, ACTIVE user/membership/entity checks, no PUBLIC execute; auth functions executable only by `tt_auth`; `tt_app` cannot read credential tables or mint sessions; `auth_lookup` has no wildcard/case-fold/empty matches; tokens single-use and expiring; privileged memberships refused without verified MFA (`create_session`, `switch_entity`); session lifetime bounded on the **real** expiry (mixed month/day intervals refused); `accept_invite` bound to the invitee, single use; `invite_member` only by an ACTIVE member into an ACTIVE entity, invitee resolved by e-mail inside the auth module (no directory oracle); `record_reauth` only on a live session; session tokens generated server-side from a CSPRNG with ≥ 256 bits (a low-entropy hash is format-valid, so the generator is tested); negative tests for each (DB part proven in `proofs/phase0` A1–A7, S4, S7, S8, E6–E8) | G4 |
| Audit namespace | App code can write only `app.<module>.<verb>` actions; database-emitted names and look-alikes (case, leading/trailing space, zero-width characters, suffixes) are refused; the actor is always the session user (DB part proven in S5) | G3 |
| Reporting read models | `app.reporting_entities` is set only from memberships holding `dashboard.executive.view`; holding it in entity A never reveals entity B; the pre-entity audit read path (`app.platform_audit`) only for users holding `audit.log.view` in every entity | G10 |
| OD-04 cost visibility | SALES never receives supplier cost through any channel: DTOs, exports (CSV/PDF), search, audit-viewer JSON, `booking_line.cost_*`, `supplier_cancellation_charge_minor`, error messages | G4 / G7 / G10 |
| Database hardening (CI) | Runtime roles: no CREATE on any schema, no TEMP, no BYPASSRLS, no persisted role settings; every function (incl. triggers) has a pinned `search_path`; no PUBLIC-executable function; append-only tables have TRUNCATE-blocking triggers | G3 |
| Connection pool | A request's `SET LOCAL` entity/user settings never leak to the next request on a pooled connection | G3 |
| Privilege gained mid-session | A privileged role granted during a live session makes privileged routes refuse until MFA step-up or session rotation; `resolve_session` result is re-evaluated against current `role_permission` | G4 |
| Auth pool boundary | CI module-boundary rule: only `packages/auth/infra` imports the `tt_auth` pool or reads its DSN; any other import fails the build | G3 |
| Audit authenticity | Database-emitted audit actions (`payment_record.*`, `finance_request.*`) cannot be inserted by the app (proven S5); app-emitted actions use a separate namespace | G3 |
| Four-eyes actor binding | Every `*_by` approval column (finance_request, credit_terms, contract/rate/offer approvals, membership_role.approved_by, approval_policy) is bound to the session user by trigger; requests are created PENDING by the session user; approver ≠ requester; both ACTIVE members | G4 / G6 / G7 |
