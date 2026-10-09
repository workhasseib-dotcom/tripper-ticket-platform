# G2 confirmation reviews of `4ecd4dc` and follow-up

Two fresh independent reviewers (not the writer), both on frozen SHA `4ecd4dc`; clean tree
before and after; all throwaway databases dropped.

## Security confirmation — **PASS** (0 critical, 0 block)

Previous notes 1–6 resolved or accepted; no regression in `f15211d..4ecd4dc`; 23 mutants:
21 caught, 2 survived (no reachable effect). 32-probe actor-status matrix as documented.

| Note | Resolution (branch `phase0/money-fix-7`) |
|---|---|
| 1 `accept_invite` ignored user and entity status | Refused for DISABLED/LOCKED accounts and non-ACTIVE entities (O8); seed now follows the real lifecycle (accept, then disable/suspend) |
| 2 S6 "exact EXECUTE" was not ACL equality | S6 asserts ACL equality for all nine definers |
| 3 Ledger-side row reconciliation branch masked | Recorded as defence in depth (UNIQUE `financial_entry_one_per_payment`, now proven on its own, makes it unreachable) |
| 4 Unknown entity id gave an empty report | `reconcile_*()` and `cash_risks()` refuse an unknown entity (W11) |
| 5 Owner-definer safety rests on reviewed bodies | Accepted Batch 1 carry-over (dedicated role, CI body-hash pinning) |

## Money confirmation — **BLOCK** (0 critical, 1 block)

NB-1 and NB-2 **resolved**; no code defect; C1–C7 and the reviewer's K1–K3 concurrency runs
held at RC/RR/SERIALIZABLE.

| ID | Finding | Resolution |
|---|---|---|
| NB-3 | Reversal-copy rule tested for amount only: kind, booking (payment side), entry type, direction, currency, booking (ledger side) and "a reversal is never reversed" survived with real money effects | M40a–g (one test per field); a ledger reversal request can never target a refund ledger row (M40c); all 7 mutants caught |

Notes applied: system posting attributed only to the session user (M35); reconciliation now
checks each reversal's shape against its target (F9, F10); serialization-failure retry
documented (FINANCE-MODEL §5.6); system reversals of system postings: Batch 1 implements the
ERD rule deliberately (ERD note).

## Systematic coverage sweeps (writer, after the targeted fixes)

To stop finding untested controls one batch at a time, every control of these classes was
disabled one at a time and the full suite run for each:

- **Sweep 1** — every `RAISE` (85) and every CHECK (31): first pass 40 survivors → tests
  added (K-series: each CHECK on its own with triggers off; M41 guard branches; A6; O9
  owner-level immutability and RLS WITH CHECK) → rerun: 109 caught, 6 equivalent.
- **Sweep 2** — every UNIQUE / unique index, foreign key, FORCE RLS and policy expression
  (51): first pass 23 survivors → tests added (U-series; R-series; M42 double ledger
  reversal; S8 duplicate invitation; S12 audit isolation; FORCE RLS on `app_user`) → rerun:
  45 caught, 6 equivalent.

Equivalent survivors (no reachable effect), with the reason:

| Control | Why removal has no effect |
|---|---|
| payment guard pre-check "not approved or already executed" | the AFTER-insert claim raises the same error |
| refund ledger row "must mirror its payment_record" | reachable only from the derivation trigger, which always mirrors |
| audit "unknown database-emitted action" (depth ≥ 2) | the app cannot insert at trigger depth ≥ 2 |
| `approve_and_execute` "reversal target not found" | the composite FK guarantees the target exists in the entity |
| `invite_member` "entity is not active" | `is_active_member` already requires an ACTIVE entity |
| membership/session update policy WITH CHECK and USING, delete USING | BEFORE triggers forbid changing entity/user; the read policy and self-change guard hide or refuse the rows; no DELETE grant |
| `payment_record` direction / kind enum CHECKs | implied by the two kind/direction combination CHECKs |
| `membership UNIQUE (id, business_entity_id)` | composite FK target for Batch 1 `membership_role`; unreferenced in the proof |
| `finance_request.requested_by / decided_by` → `app_user` FKs | the guards require an ACTIVE member, which implies existence |

Clean run: 358/358 (`ALL PROOFS PASSED`).
