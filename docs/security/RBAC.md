# RBAC — Roles and Permissions

## 1. Model

- A **user** has a **membership** in one or more **business entities**.
- Each membership holds one or more **roles**. Roles are bundles of granular
  **permissions** (`<module>.<resource>.<action>`), each with a **scope**:
  `own` (records the user owns or is assigned), `team` (records owned by members of the
  user's teams), or `all` (within the business entity).
- Cross-entity access does not exist in request code. OWNER cross-entity views use audited
  read models (ARCHITECTURE §5).
- Authorization is checked in application services via `can(actor, permission,
  resource?)` — never only in the UI. RLS enforces entity isolation underneath.
- **Field-level protection.** DTOs omit supplier cost, margin, partner terms and
  restricted PII unless the actor holds the matching permission:
  `contracting.rate.view_cost`, `rfq.offer.view_cost`, `bookings.quote.view_cost`,
  `partners.agreement.view_terms`, `pii.restricted.view`.
- **AI actors** can hold only permissions flagged `ai_allowed` (AI-GOVERNANCE §2).

## 2. Roles

`OWNER`, `ADMIN`, `MARKETING_DIRECTOR`, `MARKETING`, `SALES_MANAGER`, `SALES`,
`CONTRACTING`, `RESERVATIONS`, `OPERATIONS`, `FINANCE`, `CONTENT`, `PARTNER_MANAGER`,
`VIEWER`. System roles cannot be deleted. Custom roles: MVP 2.

**Commercial-authority roles** (`role.is_commercial_authority`): OWNER, ADMIN,
MARKETING_DIRECTOR, SALES_MANAGER, CONTRACTING, RESERVATIONS, FINANCE,
PARTNER_MANAGER. Granting one of them requires OWNER approval
(`membership_role.approved_by`), so ADMIN cannot create an accomplice to bypass four-eyes.

## 3. Permission matrix (MVP 1)

Legend: **A** all · **T** team · **O** own/assigned · **R** read (all) · `—` none.
For `*.view*` permissions, A = granted.

| Permission | OWNER | ADMIN | MKT_DIR | MKT | SALES_MGR | SALES | CONTR | RESV | OPS | FIN | CONTENT | PARTNER_MGR | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Auth & platform** |||||||||||||
| auth.membership.manage | A | A¹ | — | — | — | — | — | — | — | — | — | — | — |
| auth.credential.reset | A | A¹ | — | — | — | — | — | — | — | — | — | — | — |
| auth.role.assign | A | A² | — | — | — | — | — | — | — | — | — | — | — |
| audit.log.view | A | A | — | — | — | — | — | — | — | R | — | — | — |
| refdata.core.manage (channels, destinations, lost reasons) | A | A | — | — | — | — | — | — | — | — | — | — | — |
| data.export (non-restricted) | A | A | A | — | A | — | — | — | — | A | — | — | — |
| pii.restricted.export | A | — | — | — | — | — | — | — | — | — | — | — | — |
| dashboard.executive.view | A | A | A | A | A | A | A | A | A | A | — | A | A³ |
| **CRM** |||||||||||||
| crm.customer.manage | A | A | — | — | A | O | — | A | R | R | — | T | — |
| crm.contact.manage | A | A | — | — | A | O | A | A | R | R | — | A | — |
| crm.lead.manage | A | A | R | R | A | O | — | — | — | — | — | T | — |
| crm.opportunity.manage | A | A | R | — | A | O | — | R | — | R | — | T | — |
| crm.followup.manage | A | A | O | O | A | O | O | O | O | O | O | O | — |
| crm.conversation.log | A | A | — | — | A | O | O | O | O | — | — | O | — |
| **Partners** |||||||||||||
| partners.partner.manage | A | A | R | R | R | R | R | — | — | R | — | A | R |
| partners.agreement.propose | A | — | — | — | — | — | — | — | — | — | — | A | — |
| partners.agreement.approve | A | — | — | — | — | — | — | — | — | — | — | — | — |
| partners.agreement.view_terms | A | A | — | — | A | — | — | — | — | A | — | A | — |
| **Hotels & contracting** |||||||||||||
| hotels.hotel.manage | A | A | — | — | — | — | A | R | R | — | — | — | R |
| hotels.status.override | A | — | — | — | — | — | A | — | — | — | — | — | — |
| contracting.contract.manage | A | R | — | — | — | — | A | R | — | R | — | — | — |
| contracting.contract.approve | A⁴ | — | — | — | — | — | A⁴ | — | — | — | — | — | — |
| contracting.rate.manage | A | — | — | — | — | — | A | — | — | — | — | — | — |
| contracting.rate.view_cost | A | A | — | — | A | — | A | A | — | A | — | — | — |
| **RFQ & offers** |||||||||||||
| rfq.request.manage | A | A | — | — | A | O | A | A | R | — | — | — | R |
| rfq.offer.enter | A | — | — | — | — | — | A | A | — | — | — | — | — |
| rfq.offer.verify | A⁴ | — | — | — | — | — | A⁴ | A⁴ | — | — | — | — | — |
| rfq.offer.view_cost | A | A | — | — | A | — | A | A | — | A | — | — | — |
| **Quotes & bookings** |||||||||||||
| bookings.quote.manage (draft) | A | A | — | — | A | O | — | A | — | R | — | — | R |
| bookings.quote.approve | A | — | — | — | A | — | — | A | — | — | — | — | — |
| bookings.quote.approve_below_floor | A | — | — | — | — | — | — | — | — | — | — | — | — |
| bookings.quote.view_cost | A | A | — | — | A | — | A | A | — | A | — | — | — |
| bookings.booking.manage | A | A | — | — | A | R | — | A | A | R | — | — | R |
| bookings.voucher.issue | A | — | — | — | — | — | — | A | A | — | — | — | — |
| **Marketing** |||||||||||||
| marketing.market.manage (markets, groups, segments, personas, hooks, angles) | A | A | A | A | — | — | — | — | — | — | R | — | R |
| marketing.offer.manage | A | — | A | A | — | — | — | — | — | — | — | — | R |
| marketing.offer.approve | A | — | A | — | — | — | — | — | — | — | — | — | — |
| marketing.strategy.manage | A | A | A | O | — | — | — | — | — | — | — | — | R |
| marketing.strategy.approve | A | — | A | — | — | — | — | — | — | — | — | — | — |
| campaigns.campaign.manage | A | A | A | O | — | — | — | — | — | — | — | — | R |
| campaigns.budget.approve | A | — | A⁵ | — | — | — | — | — | — | — | — | — | — |
| campaigns.spend.enter | A | — | A | A | — | — | — | — | — | A | — | — | — |
| content.item.manage | A | A | A | A | — | — | — | — | — | — | A | — | R |
| content.item.approve | A | — | A | — | — | — | — | — | — | — | — | — | — |
| attribution.link.manage (tracking links, promo codes) | A | — | A | A | — | — | — | — | — | — | — | T | — |
| attribution.report.view | A | A | A | A | A | — | — | — | — | A | — | R | R |
| **Finance** |||||||||||||
| finance.entry.view | A | A | — | — | — | — | — | — | — | A | — | — | — |
| finance.entry.post (adjustments, reversals) | A | — | — | — | — | — | — | — | — | A⁴ | — | — | — |
| finance.payment.record | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.fx.manage | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.period.close | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.payout.approve | A | — | — | — | — | — | — | — | — | — | — | — | — |
| **Files & PII** |||||||||||||
| documents.file.restricted.view | A | A | — | — | A | — | A | A | A | A | — | — | — |
| pii.restricted.view | A | A | — | — | A | O | — | A | A | — | — | — | — |

¹ Only for users whose memberships are all within the ADMIN's entities and who hold no
OWNER/ADMIN role; otherwise OWNER + re-authentication.
² ADMIN cannot assign OWNER/ADMIN; commercial-authority roles require OWNER approval.
³ VIEWER sees aggregate KPIs only, no record drill-down into PII.
⁴ Four-eyes: approver/verifier/poster ≠ entrant for the same record. **No role, including
OWNER, is exempt** (applies to contract approval, offer verification when
`four_eyes_required`, finance adjustments).
⁵ Within the OWNER-approved `campaign_budget_envelope`; above it OWNER only.

Final matrix = **owner decision OD-04** (notably: SALES does not see supplier cost by
default).

## 4. Separation of duties

| Action | Rule |
|---|---|
| Offer verification | Verifier ≠ entrant when `four_eyes_required` (threshold from `approval_policy`, OD-05) |
| Contract approval | Approver ≠ `entered_by`, always |
| Quote below margin floor | `bookings.quote.approve_below_floor` (OWNER) |
| Partner agreement | Approver ≠ proposer |
| Payout / settlement / refund above threshold | FINANCE prepares, OWNER approves |
| Role assignment | Audited; self-elevation impossible; commercial roles need OWNER approval |

## 5. Authentication requirements

- MFA (TOTP) **mandatory** for OWNER, ADMIN, FINANCE, CONTRACTING, RESERVATIONS,
  MARKETING_DIRECTOR, SALES_MANAGER; all users if OD-09 = yes.
- Session idle timeout 30 min for OWNER/ADMIN/FINANCE, 8 h otherwise (configurable);
  absolute lifetime 7 days. Re-authentication for role assignment, credential reset,
  payout approval, exports and floor exceptions.
