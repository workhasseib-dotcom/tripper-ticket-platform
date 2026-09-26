# G2 confirmation reviews of `c57d282` and follow-up

Two fresh independent reviewers, both on frozen SHA `c57d282` (schema unchanged since
`bda6c2f`); clean tree before and after; throwaway databases dropped.

**Neither reviewer found a defect in the code.** Both blocked on test gaps: single
conditions inside guards tested in one direction only (money), and grant / session-path /
no-context coverage (security).

## Money confirmation — **BLOCK** (0 critical, 4 block: test gaps)

B-1 and B-2 **resolved**. 31 mutants: 18 caught, 13 survived (8 with a money effect).

| ID | Finding | Resolution (branch `phase0/money-fix-9`) |
|---|---|---|
| BLK-1 | Payout / adjustment binding tested only with amount and currency changed together, upward | M44: amount up, amount down, currency only, adjustment amount |
| BLK-2 | Exact-amount rules tested in one direction | M45: payment reversal smaller, refund reversal smaller, ledger reversal larger, refund smaller than approved |
| BLK-3 | Reversal of a *payment* reversal (chargeback) untested | M6b: direct insert and `approve_and_execute` both refused; net unchanged |
| BLK-4 | Refund cap never tested at its boundary after a refund reversal | M46: one cent over refused, exactly the excess executes, net = collected |

Notes applied: requester executing an approved system reversal in the approver's name
(M43e); M31 comment corrected (the claim's kind binding is a redundant backstop); `cash_seq`
is never a trusted version (ARCHITECTURE residual).

## Security confirmation — **BLOCK** (0 critical, 3 block: test gaps)

B1, B3 and notes 1–6 resolved; B2 partly. 47 mutants: 35 caught, 12 survived (8 with an effect).

| ID | Finding | Resolution |
|---|---|---|
| BLOCK-1 | LOCKED never exercised on the session path (`resolve_session`, `create_session`) | `tok-locked` session; S4, A4, E7 |
| BLOCK-2 | Write-surface pin covered only `tt_app` UPDATE | S6 pins the **complete privilege map** (tables, views, columns, sequences) of `tt_app`, `tt_worker`, `tt_reporting`, `tt_auth`, `tt_definer` by equality — any extra grant fails |
| BLOCK-3 | Fail-closed without context proven only for some tables; NULL-entity audit write untested | S1: memberships, sessions, audit, users, requests and ledger all invisible; NULL-entity audit INSERT refused |

Notes applied: session-security and rate-limiting rows (LOCKED / suspended sessions
rejected, locking revokes sessions, unlock needs `auth.credential.reset`; throttling per
account across IPs); ERD `locked_until` replaced by a deliberate lock; SECURITY-MODEL
monitoring; new mandatory "actor settings provenance" row (settings only from
`resolve_session`); O10 audit immutability for the owner proven in two layers (RLS: 0 rows;
trigger: refused even without RLS). Equivalent survivors recorded below.

## Condition-level sweep (writer)

Both reviews found gaps *inside* single guard conditions, which the earlier whole-check
sweeps could not see. A third sweep mutated, one at a time and with the full suite each:
every operand of every multi-part AND/OR condition (IF, WHERE, parenthesised groups,
policies, views), every element pair of every row comparison, and every comparison
operator direction (`<>`→`<`/`>`, `>`→`>=`, …): **497 mutants** — first pass 177 caught, 127
invalid (the drop produced unparseable SQL), 193 survived.

Survivors with an effect received tests: M47 (payout posted in another member's name), M48
(requester cancels own request), M49 (request created with a pre-filled decision), M50
(idempotent replay per field and per key), A5 (every NULL argument of `create_session`),
faults F16–F22 (reversal amount with right direction, payment and ledger; payout on another
booking; unexecuted request cited; mirror in another currency; mirrors on swapped bookings),
and the refund reconciliation now reports a `row_id` so every fault is asserted on its own
row (an earlier F6 assertion could be satisfied by a different fault on the same booking).
Further tests from the triage of the 193: original refund recorded as money in and refund
reversal as money out (CHECK operands, K); every finance_request shape operand (K); the 10^15
bound on both sides in every money column (K); a payment in a currency sorting below the
booking's (M51); partner/affiliate payable reversals execute and claim (M52); the request
state machine — created only PENDING, never approved after REJECTED, rejection only by an
ACTIVE session user in their own name (M53); owner-level immutability of every
finance_request content column, every session column (while revoking), membership id/user,
booking id/currency, and direct activation of an invitation (O9); ACTIVE/SUSPENDED never back
to INVITED (S8); the 100-character audit bound is inclusive (S11); replay differing only in
kind (M50). Re-run of the 193 against the new tests: **95 more caught; 98 remain**, every one
in a class below.

Equivalent survivors (no reachable effect), with the reason:

| Control | Why removing / weakening it has no effect |
|---|---|
| `claim_request` WHERE (status, executed_at, kind, targets) | backstop: the BEFORE guards and `finance_request_guard` already require APPROVED, unexecuted, same kind and target. **Corrected next round:** for the reversal *target*, guard and claim were each masked by the other and removing both was untested — now pinned by M54 (both layers together) and fault F23 (detection) |
| payment guard `decided_by = requested_by` | self-approval is refused at approval time (`finance_request_guard`, M41) |
| ledger guard `approved_by IS NULL`, `approved_by = posted_by`, `status <> APPROVED` | implied by `approved_by = decided_by` of an APPROVED request whose approver ≠ requester; the claim also requires APPROVED |
| refund-ledger mirror conditions in `financial_entry_guard` | reachable only from the derivation trigger, which always mirrors |
| `finance_request_guard` claim branch operands | the claim's WHERE and the other branches refuse the same updates |
| `session_guard` record_reauth branch | `tt_definer` holds UPDATE only on `reauth_at`; only `record_reauth` writes it, with server time |
| `membership_guard` `current_user <> 'tt_definer'` in the actor check | the runtime-role list already excludes `tt_definer` |
| `create_session` privileged check without the entity filter | weakening makes it stricter (MFA demanded more often), never looser |
| `record_reauth` revoked / expired filters | `resolve_session` liveness is required in the same WHERE |
| derivation lookup `reversal_of IS NULL` | at most one ledger row per payment (UNIQUE) |
| refund reconciliation totals OR-count, ledger-side branch, `entry_type = 'refund'` filters | every count or totals difference is also a row-level mismatch; the CHECK `(entry_type='refund') = (payment_record_id IS NOT NULL)` |
| execution view `o.entry_type <> 'refund'` | refund ledger rows can never be reversal targets (M40c) and never be inserted as reversals (depth guard) |
| `v_refund_reconciliation` / membership & session update/delete policies, audit depth-≥2 list, `membership UNIQUE (id, entity)`, `finance_request` user FKs, payment kind/direction enum CHECKs | as recorded in `G2-confirm-4ecd4dc.md` (corrected in `G2-confirm-bda6c2f.md`) |
| detection-only conditions of the reconciliation views (kind / currency / target conjuncts, count and totals comparisons, ledger-side branch) | they only detect; every preventive guard behind them is tested, and each detection *branch* has its own injected fault (F1–F22) |
| string `<>` flipped to `<` / `>` on enum columns (status, kind, entry type, role names) where the value set makes the flip equivalent | for the finite value set the flipped comparison selects the same rows, or the only difference is masked by the claim / guard layer |
| `expires_at > now()` → `>=`, `reauth_at >` → `>=`, depth `>= 2` → `> 2`, `CASE WHEN net < 0` in `v_cash_risks` | a single instant, unreachable depth, or a CASE already filtered by the view's WHERE |
| entity element of the booking / session / membership immutability tuples | FORCE RLS WITH CHECK already refuses moving a row to another entity (owner included) |
| own-row visibility (`id = current_user_id()`, `user_id = current_user_id()`) and the entity filter in `create_session`'s privileged check | weakening makes access stricter, never looser |
| security M21, M35, M42, M47 (reviewer) | audit UPDATE/DELETE trigger behind FORCE RLS without UPDATE/DELETE policy (O10 proves both layers); `tt_reporting` has no EXECUTE on `current_entity` so any table grant errors; `tt_worker` has no EXECUTE on `is_active_member`; WITH CHECK alone behind USING |

Clean run: 477/477 (`ALL PROOFS PASSED`). (Corrected in the next round: an earlier draft of this line recorded 378 from an aborted run.)
