# G1 Architecture Gate — Review Round 2

- Reviewed SHA: `ef3ea6bdf3ca50f1d1eb00fd1c35653e8bba3058`
- Reviewer: independent read-only reviewer (R2), different from R1 and from the writer
- Verdict: **BLOCK** — round-1: 16 RESOLVED, B1/B3 residual; 10 new BLOCK; 8 NOTE

| ID | Finding | Resolution |
|---|---|---|
| N1 / B3 | One FX snapshot per quote cannot cover multi-currency costs | `fx_snapshot_id` per quote/booking line + pair trigger; sell currency = quote currency |
| N2 / B1 | Identity tables' tenancy undefined; `membership_role`/`team_member` unscoped | Rule covers §1–§13; composite FKs; user-scoped `session`/`membership` + SECURITY DEFINER `resolve_session`, `list_memberships` |
| N3 | Global `fx_snapshot` written by entity FINANCE | `fx_snapshot` tenant-scoped |
| N4 | "R" cells not storable | `role_permission.access read|write`; `can()` takes mode |
| N5 | `approval_policy` bypassable/ungoverned | Monotonic recompute of four-eyes; currency rule; `policy.approval.manage` (OWNER); policy states + precedence |
| N6 | HOTEL_DECLINED path contradicted machines | Offer WITHDRAWN, line DECLINED, request re-evaluation, quote terminals |
| N7 | PAID_OR_CREDIT guard had no data | Paid definition; `credit_terms`; `finance.credit.approve` |
| N8 | Status columns without machines | STATE-MACHINES §8 |
| N9 | `settlement_status` on append-only table | `settles_entry_id`; status derived |
| N10 | DEC-010 contradicted B8 fix | DEC-010 rev. 2 |

NOTEs: 1 reconciliation per revenue model; 2 offer `rate_type`/`commission_bp` +
revenue-model derivation; 3 stop-sale precedence; 4 quote-line triggers; 5 rate
activation four-eyes; 6 `public_form`, `lead_sla_policy`, reporting RLS, `tt_worker`;
7 naming fixes; 8 agreement review step (OWNER no longer proposes), campaign re-pointing.
