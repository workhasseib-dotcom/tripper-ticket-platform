# G2 confirmation reviews of `d8554fe` and follow-up

Two fresh independent reviewers on frozen SHA `d8554fe` (branch `phase0/money-fix-13`); suite
deterministic (878/878 twice); clean tree; throwaway databases dropped; cluster-wide state
verified clean (no `tt_*` role membership, no parameter ACL, no persisted setting).
**Neither reviewer found a defect in the code.**

## Money confirmation — **PASS** (0 critical, 0 block)

Notes 1–4 of the previous round verified resolved by mutants (request-booking binding per
reversal kind, CHECK-valid reversal-of-reversal alone, Y for all 11 kinds, Z claim layer per
claim site). The entity-B fixtures mask no money test. 209 valid mutants: 179 caught; every
survivor is masked by a tested layer, has no money effect (proven), or is the recorded Batch 1
ledger booking write. Attacks with two real sessions under RC / RR / SERIALIZABLE (cap races,
concurrent reversals, double execution, rollback), multi-row / CTE / MERGE cap bypass, replay,
cross-booking and cross-entity execution, history mutation: all refused or consistent.

| Note | Finding | Resolution (branch `phase0/money-fix-14`) |
|---|---|---|
| N1 | Execution reconciliation's payout-vs-adjustment kind awareness not pinned (V22 / V22b survive; detection-only — the write is blocked by the guard kind map and the claim) | F24: a payout executed by an adjustment row and an adjustment by a settlement row are both flagged |
| N2–N4 | Single-layer controls without effect; four-eyes binds to the asserted `app.user_id` (documented trust boundary); Batch 1 items | Unchanged, recorded |

## Security confirmation — **BLOCK** (0 critical, 1 block: test gap)

BLOCK-S1 verified resolved: 25 policy / RLS leak mutants fail the suite, the behaviour tests
S2b / W2b / W1b flag every read leak on their own, and the B fixtures are real (removing them
fails the precondition). Notes 1–6 verified; no false failure on managed-platform-like setups.
203 valid mutants: 192 caught.

| ID | Finding | Resolution |
|---|---|---|
| BLOCK-S2 | `audit_actor_guard`'s non-null actor rule untested with an entity context and no user (public endpoints, jobs): with `NEW.actor_user_id IS NULL OR` removed, 878/878 passed and `tt_app` stored an actor-less audit row | S5b: with an entity context and no user, an actor-less audit event and one naming any actor are both refused |

Notes applied: the `tt` schema ACL is pinned by equality (a PUBLIC USAGE grant fails); S6y also
checks sequence privileges outside `tt` (a PUBLIC sequence in `tt_test` fails). Recorded as
carry-over: runtime roles can create large objects and default-ACL rows for themselves (no data
path; production monitor), colleague membership / session actions are app-layer RBAC (G4 row
now names explicit negative tests), primary-key conflicts reveal id existence (standard RLS
limit; UUIDv4), masked session-guard branches (G3 body-hash pin).

## Writer's verification

Reviewer survivors re-run on the fix: `ga08` (non-null actor removed) caught by S5b; `g23`
(schema USAGE to PUBLIC) by the schema ACL pin; `t37` (PUBLIC sequence in `tt_test`) by S6y;
`V22` / `V22b` (reconciliation not kind-aware for payout / adjustment) by F24.

Clean runs: 882/882 twice (`ALL PROOFS PASSED`).
