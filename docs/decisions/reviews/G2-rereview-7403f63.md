# G2 Re-reviews of `7403f63` (money + security)

## Money-integrity re-review — **BLOCK** (1 finding)
Prior B1–B4 all RESOLVED (verified by re-running the attacks; 54-run isolation matrix
RC/RR/SERIALIZABLE × timing orders × 3 scenarios: exactly one execution every time).

| ID | Finding | Resolution |
|---|---|---|
| N1 | `executed_at` could be forged/backdated by a direct UPDATE or a standalone `claim_request()` call (request shown executed with no money moved; real execution then blocked; no audit) | Claim only from inside the executing payment/ledger write (trigger-depth check), server timestamp, audited; tests M21 |

Notes applied: system postings can never cite a request + composite FK (M22); NULL-safe
booking binding; `decided_at` server time and decision columns change only with status
(M21, M23); `UNIQUE(payment_record_id)` + refund-row mirror check; booking sell currency
immutable by trigger (O4); requester re-checked at execution; approvals/executions audited
(M24); replay compares `reason`; APPROVED-awaiting-execution documented.

## Security Gate re-review — **BLOCK** (0 critical, 1 block)
C-1, C-2, B-1…B-4 and N1–N8 RESOLVED (verified). 17 mutation checks, 14 caught.

| ID | Finding | Resolution |
|---|---|---|
| B-N1 | Pre-login / credential / MFA-state path undesigned; `create_session` executable by all app code for any user | `tt_auth` role + auth definers (`auth_lookup`, …); app has no credential grants and cannot mint sessions; `session.mfa_verified_at`/`reauth_at`; privileged membership refused without MFA; tests A1–A4, S7 |

Notes applied: column-level UPDATE on finance_request (no LOCK) (S7); actor/time binding —
`decided_at` server time, `posted_by` = session user for system postings, no actor-less app
audit (S5); claim only from executing write (M21); membership state machine with REVOKED
terminal, INVITED rows do not expose the invitee (S8); persisted role settings — dedicated
cluster + paging monitor; 3 uncaught mutations now caught (M25 suspended approver, S4
suspended entity, O5 per-table TRUNCATE); tombstones outside the restore scope; SALES MFA
consequence raised to the owner; test-plan "lockout" wording fixed; roadmap roles.

## Writer's mutation check of the new controls
7 mutants: claim outside executing write, no MFA check, auth functions granted to tt_app,
no approver-ACTIVE check, resolve_session ignoring entity status, no finance_request
TRUNCATE guard (initially survived → O5 tightened → caught), client-supplied decided_at —
all caught. Clean run: 149/149.
