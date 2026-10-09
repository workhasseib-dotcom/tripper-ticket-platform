# G1 Architecture Gate — Review Round 3

- Reviewed SHA: `2a94af22f08e8fa9b94759a47cc8a5eec5835960`
- Reviewer: independent read-only reviewer (R3), different from R1, R2 and the writer
- Verdict: **BLOCK** — round-2 items resolved except N7 residual; 5 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | User-only RLS on membership/session blocked entity admin; allowed cross-entity self-insert | Dual policy: read own-or-entity, write entity-only |
| 2 | Deposit branch had no data (N7 residual) | `deposit` policy type; `booking.deposit_required_*` snapshot; fail-closed = full payment |
| 3 | Policies unactivatable with one OWNER; no fail-closed defaults | `policy.approval.propose`; OWNER self-activation with re-auth (⁶); fail-closed defaults in STATE-MACHINES §8 |
| 4 | Commissionable lines: commission base, gross/net, collection undefined | cost = supplier gross; commission on cost in cost currency; no markup; `collection_mode`; `supplier_payable` |
| 5 | Offer expiry after acceptance stuck HOTEL_DECLINED | Expiry job skips accepted offers; `VERIFIED|EXPIRED → WITHDRAWN`; re-evaluation only without a live booking |

NOTEs: 1 `can()` signature, ERD §14; 2 nullable `audit_event` entity rule; 3 `approved_by`
on entries, `credit_requested_by`, agreement `reviewed_by`; 4 policy timing (monotonic,
never relaxes); 5 reporting wording; 6 AFFILIATE_MARGIN as additive payable, `fee` kind,
credit_terms owner; 7 quote options (`option_label`), line DECLINED→CANCELLED;
8 RECOVERY, `ai_run` machine, `spend_import_batch`, encrypted child ages, OD-17, AI
permissions listed.
