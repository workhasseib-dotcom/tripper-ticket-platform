# RBAC — Roles and Permissions

## 1. Model

- A **user** has a **membership** in one or more **business entities**.
- Each membership holds one or more **roles**. Roles are bundles of granular
  **permissions** (`<module>.<resource>.<action>`).
- Some permissions carry a **scope**: `own` (records the user owns/is assigned), `team`,
  or `all` (within the business entity). Cross-entity access does not exist in request
  code; OWNER cross-entity views use audited read models.
- Authorization is checked in the application service layer (never only in the UI) via
  `can(actor, permission, resource?)`. RLS enforces entity isolation underneath.
- Field-level protection: supplier **cost**, **margin**, partner **commercial terms** and
  **PII class restricted** fields are filtered from DTOs unless the actor holds the
  corresponding `*.view_cost` / `*.view_terms` / `pii.restricted.view` permission.

## 2. Roles

`OWNER`, `ADMIN`, `MARKETING_DIRECTOR`, `MARKETING`, `SALES_MANAGER`, `SALES`,
`CONTRACTING`, `RESERVATIONS`, `OPERATIONS`, `FINANCE`, `CONTENT`, `PARTNER_MANAGER`,
`VIEWER`.

System roles cannot be deleted. Custom roles may be added later by ADMIN (MVP 2).

## 3. Permission matrix (MVP 1)

Legend: **A** all, **T** team, **O** own/assigned, **R** read-only, `—` none.

| Permission | OWNER | ADMIN | MKT_DIR | MKT | SALES_MGR | SALES | CONTR | RESV | OPS | FIN | CONTENT | PARTNER_MGR | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| auth.user.manage | A | A | — | — | — | — | — | — | — | — | — | — | — |
| auth.role.assign | A | A¹ | — | — | — | — | — | — | — | — | — | — | — |
| audit.log.view | A | A | — | — | — | — | — | — | — | R | — | — | — |
| dashboard.executive.view | A | A | A | R | A | R | R | R | R | A | — | R | R |
| crm.lead.manage | A | A | R | R | A | O | — | — | — | — | — | T | R |
| crm.opportunity.manage | A | A | R | — | A | O | — | R | — | R | — | T | R |
| crm.followup.manage | A | A | — | — | A | O | O | O | O | — | — | O | — |
| partners.partner.manage | A | A | R | R | R | R | R | — | — | R | — | A | R |
| partners.agreement.propose | A | A | — | — | — | — | — | — | — | — | — | A | — |
| partners.agreement.approve | A | — | — | — | — | — | — | — | — | — | — | — | — |
| partners.agreement.view_terms | A | A | — | — | A | — | — | — | — | A | — | A | — |
| hotels.hotel.manage | A | A | — | — | — | — | A | R | R | — | — | — | R |
| hotels.status.override | A | — | — | — | — | — | A | — | — | — | — | — | — |
| contracting.contract.manage | A | A | — | — | — | — | A | R | — | R | — | — | — |
| contracting.contract.approve | A | — | — | — | — | — | A² | — | — | — | — | — | — |
| contracting.rate.view_cost | A | A | — | — | A | — | A | A | — | A | — | — | — |
| rfq.request.manage | A | A | — | — | A | O | A | A | R | — | — | — | R |
| rfq.offer.enter | A | A | — | — | — | — | A | A | — | — | — | — | — |
| rfq.offer.verify | A | — | — | — | — | — | A | A | — | — | — | — | — |
| bookings.quote.manage | A | A | — | — | A | O | — | A | — | R | — | — | R |
| bookings.quote.approve_below_floor | A | — | — | — | — | — | — | — | — | — | — | — | — |
| bookings.booking.manage | A | A | — | — | A | R | — | A | A | R | — | — | R |
| marketing.strategy.manage | A | A | A | O | — | — | — | — | — | — | — | — | R |
| marketing.strategy.approve | A | — | A | — | — | — | — | — | — | — | — | — | — |
| campaigns.campaign.manage | A | A | A | O | — | — | — | — | — | — | — | — | R |
| campaigns.budget.approve | A | — | A³ | — | — | — | — | — | — | — | — | — | — |
| campaigns.spend.enter | A | A | A | A | — | — | — | — | — | A | — | — | — |
| content.item.manage | A | A | A | A | — | — | — | — | — | — | A | — | R |
| content.item.approve | A | — | A | — | — | — | — | — | — | — | — | — | — |
| attribution.report.view | A | A | A | A | A | — | — | — | — | A | — | R | R |
| finance.entry.view | A | A | — | — | — | — | — | — | — | A | — | — | — |
| finance.entry.post | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.payout.approve | A | — | — | — | — | — | — | — | — | — | — | — | — |
| documents.file.restricted.view | A | A | — | — | A | — | A | A | A | A | — | — | — |
| pii.restricted.view | A | A | — | — | A | O | — | A | A | — | — | — | — |

¹ ADMIN cannot assign OWNER or grant themselves new permissions.
² Contract approval requires a different user from the one who entered the contract
  terms (four-eyes), unless OWNER.
³ Within the budget envelope approved by OWNER; above envelope requires OWNER.

Final matrix is **owner decision OD-04** (especially whether SALES may see supplier cost).

## 4. Separation of duties

| Action | Rule |
|---|---|
| Offer verification | Verifier ≠ the user who AI-parsed/entered the offer, when the offer total exceeds the threshold (OD-05) |
| Contract approval | Approver ≠ entrant |
| Quote below margin floor | Only OWNER (or delegated role per OD-05) |
| Payout / settlement | Prepared by FINANCE, approved by OWNER |
| Role assignment | Audited; self-elevation impossible |

## 5. Authentication requirements by role

- MFA (TOTP) **mandatory** for OWNER, ADMIN, FINANCE, CONTRACTING; strongly recommended
  for everyone; enforced for all at MVP 1 release if OD-09 = yes.
- Session idle timeout 30 min for OWNER/ADMIN/FINANCE, 8 h otherwise (configurable);
  absolute lifetime 7 days; re-authentication for sensitive actions (role assignment,
  payout approval, export).
