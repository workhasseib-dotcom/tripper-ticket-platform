# G2 confirmation reviews of `6538f5b` and follow-up

Two fresh independent reviewers on frozen SHA `6538f5b` (branch `phase0/money-fix-14`); suite
deterministic (882/882 twice); clean tree; throwaway databases dropped; cluster-wide state
verified clean. **Neither reviewer reproduced a money-moving, tenant-escape or
privilege-escalation defect.** Both blocked on one test gap each.

## Money confirmation — **BLOCK** (0 critical, 1 block: test gap)

N1 of the previous round resolved (F24 catches both kind-awareness mutants). 250 valid
mutants, 205 caught; survivors masked by a tested layer or without money effect, except one
family. Attacks (cap bypass via multi-row / CTE / MERGE / COPY; replay; duplicate and concurrent
reversals under RC / RR / SERIALIZABLE; rollback; cross-kind / booking / target / entity;
history mutation; worker fail-closed) all refused or consistent.

| ID | Finding | Resolution (branch `phase0/money-fix-15`) |
|---|---|---|
| BLOCK-1 | FINANCE-MODEL §5.9 says execution reconciliation is amount-aware; for payout, adjustment and refund currency, and refund-vs-refund-reversal rows no fault test existed (X03, X03c, X04, X04c, X05c, X06, XALL survive; detection-only — the write path is blocked by tested guards and the claim) | F25: a payout of another amount and of another currency, an adjustment of another amount and of another currency, a refund in another currency, a refund request executed by a refund-reversal row — all six flagged; a correct control request is not |
| NOTE 2 | Refund reconciliation totals + ledger→payment branches removed together miss an orphan ledger row (Z40) | F26: an orphan refund ledger row (citing a customer payment) is flagged row by row |
| NOTE 1, 3, 4 | `cash_seq` writable by grant (read by nothing); documented trust boundary; masked single layers | Unchanged |

Writer's addition, to close the class: every mutant of the two reconciliation views was re-run.
F27 (two refunds mirrored by one ledger row of the same total: the totals branch compares row
counts) and F6b (the swapped ledger rows are flagged row by row) pin the remaining branches.
Survivors with no reachable state: X13 and X18 (the `payment_record_request_citation` and
direction CHECKs hold even in replica mode), V08 (`financial_entry_one_per_payment` makes a
duplicate mirror impossible).

## Security confirmation — **BLOCK** (0 critical, 1 block: test gap)

BLOCK-S2 resolved (S5b kills the non-null-actor mutant and two "system job" relaxations);
schema ACL and sequence notes applied; BLOCK-S1 re-verified (15 policy / RLS mutants killed);
managed-platform-like setups pass. 156 valid mutants, 136 killed; about 130 direct attacks as
every runtime role held, except the documented trust boundary.

| ID | Finding | Resolution |
|---|---|---|
| BLOCK-S3 | The composite same-tenant FK on `financial_entry.booking_id` untested; for system postings (no request) no guard looks the booking up, so it is the only layer — made single-column, an entity-A ledger row pointed at entity B's booking and 882/882 passed. The `df23740` record's statement that "the other composite FKs are masked by guards" was wrong for this FK | S2c: an entity-A `supplier_cost` / `supplier_payable` / `partner_payable` / `affiliate_payable` posting on an entity-B booking is refused by that FK, and the identical posting on an own booking is accepted (control). S6f: every FK between two tenant tables carries `business_entity_id` on both sides at the same position, and the complete FK map is pinned |

Notes applied: a provider definer explicitly granted to PUBLIC in a schema no runtime role can
use no longer false-fails; `tt_owner` / `tt_definer` CREATEDB, REPLICATION and connection limit
pinned. Recorded as carry-over (DECISION-LOG): session revocation has no DB-layer actor rule;
the audit actor is bound to the asserted user, not to an active membership; same-pool
`pg_stat_activity` visibility; `reltuples` estimates; revoking SELECT on
`pg_largeobject_metadata` breaks the harness (exotic).

## Writer's verification

Every composite FK made single-column (10) or dropped: all caught (S6f, S2c, S2, M-tests).
Owner / definer CREATEDB, REPLICATION, connection limit: caught. The provider-definer setup:
passes. X03, X03c, X04, X04c, X05c, X06, XALL: caught by F25; V07 and Z40 by F26; V01 and V02 by
F27; V09 by F6b.

Clean runs: 892/892 twice (`ALL PROOFS PASSED`).
