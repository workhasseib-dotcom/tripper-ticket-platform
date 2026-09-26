# G2 Security Gate — Independent Review of `06b8f75`

- Reviewer: independent (not the writer); ran the proofs, 5 mutation checks, and own attacks
  as `tt_app` / `tt_worker` / `tt_reporting`
- Verdict: **BLOCK** — CRITICAL 2, BLOCK 4

| ID | Finding | Resolution |
|---|---|---|
| C-1 | One identity moved money alone via a pre-approved, spoofed `finance_request`; audit actor spoofable | Request insert guard; audit actor = session user (trigger); four-eyes actor binding rule for every `*_by` column (test plan); tests M13, S5 |
| C-2 | Object-storage replication "cross-region", backups region-less — contradicts OD-01 | RECOVERY §4 and SECURITY-MODEL: every copy stays in EU Frankfurt; residency sink test |
| B-1 | App could mint, re-point, extend, un-revoke sessions, read token hashes, re-point memberships, LOCK the session table | Column-level grants, session/membership guards, `create_session` definer; tests S7, S8 |
| B-2 | Erasure vs append-only (free-text reasons, audit before/after, unkeyed hashes) and restore resurrecting erased data | Reason codes + encrypted notes, audit redaction rule, HMAC hashes, EU-KMS-wrapped keys, erasure tombstone replay; test-plan rows |
| B-3 | Binding test plan missed definer functions, reporting path, residency sinks, OD-04 channels, DB hardening assertions | Rows added to SECURITY-TEST-PLAN; pinned `search_path` on every function + CREATE/TEMP/role-setting checks now proven (S6) |
| B-4 | MFA scope omitted PARTNER_MANAGER and OPERATIONS; no rule for newly granted privileged roles or entity switch | RBAC §5: privileged derived from permissions (CI-checked), role inert until MFA, MFA for privileged `switch_entity` |

Notes applied: approver/requester ACTIVE-member checks and FKs (N1); GUC trust boundary +
`SET LOCAL` + pool-leak test (N2); timeouts and role-setting monitoring (N3); TRUNCATE blocked
+ audit actor binding (N4, test O3); booking amounts not app-updatable (N5); OD-04 margin
advisory raised to the owner (N6); `app_user` visible only within the entity, composite FKs on
request targets, no hard lockout (N7); job entity from outbox/scheduler only, `pgboss.*` in
ERD exceptions (N8).
