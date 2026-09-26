# G2 confirmation reviews of `216af47` (money) and `f66e62c` (security) and follow-up

Two fresh independent reviewers (not the writer), each on a frozen SHA.

## Money confirmation of `216af47` — **BLOCK** (0 critical, 2 block)

B1 from the previous round (ON CONFLICT forging execution) **resolved**: every ON CONFLICT
DO NOTHING variant, mixed multi-row inserts, INSERT … SELECT, writable CTEs, savepoint
rollback and a later failing statement left requests unexecuted; a 72-run isolation matrix
(RC/RR/SERIALIZABLE × 2 interleavings × 4 scenarios) never double-executed.

| ID | Finding | Resolution (branch `phase0/money-fix-4`) |
|---|---|---|
| N1 | An original `customer_payment` row could cite an approved refund/payout request; the AFTER-insert claim then marked it executed (false audit event) and the real execution was refused | CHECK `payment_record_request_citation` (receipts never cite a request, all other rows always do) + guard; the claim is bound to the request's kind and target; M29, M31 |
| N2 | `v_request_execution_mismatch` read without entity context returned 0 rows (fail-open) | `tt.reconcile_executions()` raises without entity context; worker has no SELECT on the view; view kind-aware and reports receipts citing requests; M30 |

## Security confirmation of `f66e62c` — **BLOCK** (0 critical, 1 block)

B-1 from the previous round (fail-open MFA flag) **resolved**; the six earlier surviving
mutants are caught; reviewer's own 13 mutants: 9 caught, 4 survived (E5–E8).

| ID | Finding | Resolution |
|---|---|---|
| B-2 | 7-day session cap bypassed by mixed intervals (`'1000 years -359993 days'` compares as 7 days) | Bound the real expiry: `exp := now() + ttl`, refuse `exp <= now() OR exp - now() > 7 days`, store `exp`; A5 tests incl. the mixed interval and the 7-day boundary |
| E6 | `accept_invite` user binding untested | E6 tests: other user refused, NULL user refused, invitee accepts, second acceptance refused |
| E7 | `record_reauth` revoked check untested | `record_reauth` also requires `resolve_session` liveness; E7 tests for revoked, expired, disabled-user and suspended-entity sessions |
| E8 | `invite_member` active-inviter check untested | E8 tests: suspended member, disabled user, no actor, suspended entity |
| E5 | `reauth_at` forward-only condition removable without effect | Accepted as equivalent (only `record_reauth` writes it, with `clock_timestamp()`) |

Notes applied: status change needs a non-null actor (E8); audit actions from the app must
match `app.<module>.<verb>` (look-alikes incl. case, spaces, zero-width characters refused,
S5); no invitations into a SUSPENDED entity; SECURITY-TEST-PLAN definer row updated (A1–A7,
S4, S7, S8, E6–E8, CSPRNG ≥ 256-bit tokens at G4) and a new audit-namespace row;
ARCHITECTURE `invite_member(user_id)` with invitee resolution inside the auth module.

## Writer's mutation run on the follow-up

| Mutant | Result |
|---|---|
| TTL checked on the interval instead of the real expiry | caught (A5 mixed interval) |
| `accept_invite` without user binding | caught (E6) |
| `record_reauth` without liveness | caught (E7 disabled user) |
| `invite_member` without the active-inviter check | caught (E8) |
| Audit namespace replaced by a deny-list | caught (S5 look-alike) |
| Receipt citation CHECK + guard removed | caught (M29) |
| Claim without kind binding | survives — masked by the BEFORE guard's kind match (defence in depth) |
| BEFORE guard without kind match | survives — masked by the claim's kind binding |
| Both kind layers removed | caught (M31) |

Clean run: 215/215 (`ALL PROOFS PASSED`).
