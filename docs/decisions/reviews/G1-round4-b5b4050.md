# G1 Architecture Gate — Review Round 4

- Reviewed SHA: `b5b4050d4816967be10bc29d039fb7a9e52a1048`
- Reviewer: independent read-only reviewer (R4), different from R1–R3 and the writer
- Verdict: **BLOCK** — round-3 items resolved (4 partially); 4 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| 1 | `collection_mode` had no source; pay-at-hotel net lines posted wrong money | Collection mode on `supplier_offer` → `quote_line` → `booking_line`; CHECK pay_at_hotel only for commissionable; FINANCE row reworded |
| 2 | Deposit snapshot wrong after line cancellation; balance never collected | **Simplified:** no partial deposits in MVP 1 (OD-18 → MVP 2); paid = net received ≥ current collected amount, or credit |
| 3 | Multi-option quotes vs single totals; accepted option had no storage | `quote_option` table; `quote_line.quote_option_id`; `quote.accepted_option_id`; `booking.quote_option_id` |
| 4 | Fail-closed wording let scoped policies switch controls off | "no ACTIVE policy applicable to the record's scope" everywhere + required test |

NOTEs: 1 offer terminal list, expiry skip scoped to live booking lines, booking created
atomically with acceptance; 2 `switch_entity`, `revoke_my_sessions`, admin session view;
3 `write_pre_entity_audit` + explicit reporting clause; 4 commissionable `cost_in_sell`,
trigger-enforced no-markup, commission rounding; 5 line revenue-model CHECK,
`partner_agreement_id` on fee lines, BUSINESS-MODEL §4 formulas; 6 acceptance guard +
auto-supersede on withdrawal; 7 net received incl. refunds, credit limit calculation;
8 partial decline withdraws offer immediately, new quote after CANCELLED, re-auth list.
