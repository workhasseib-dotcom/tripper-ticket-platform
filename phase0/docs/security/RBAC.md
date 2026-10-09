# RBAC — Roles and Permissions

## 1. Model

- A **user** has a **membership** in one or more **business entities**.
- Each membership holds one or more **roles**. Roles are bundles of granular
  **permissions** (`<module>.<resource>.<action>`), each with a **scope**:
  `own` (records the user owns or is assigned), `team` (records owned by members of the
  user's teams), or `all` (within the business entity), and an **access mode** `read` or
  `write` (`role_permission.access`; write implies read). `can(actor, permission, mode,
  resource?)` checks both.
- Cross-entity access does not exist in request code. OWNER cross-entity views use audited
  read models (ARCHITECTURE §5).
- Authorization is checked in application services via `can(actor, permission,
  mode, resource?)` — never only in the UI. RLS enforces entity isolation underneath.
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

Legend (stored as `role_permission(scope, access)`): **A** = (all, write) · **T** =
(team, write) · **O** = (own, write) · **R** = (all, **read**) — may view, never create,
edit or transition · `—` none. For `*.view*`, `*.approve`, `*.verify` and other
action-only permissions, A = granted.

| Permission | OWNER | ADMIN | MKT_DIR | MKT | SALES_MGR | SALES | CONTR | RESV | OPS | FIN | CONTENT | PARTNER_MGR | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Auth & platform** |||||||||||||
| auth.membership.manage | A | A¹ | — | — | — | — | — | — | — | — | — | — | — |
| auth.credential.reset | A | A¹ | — | — | — | — | — | — | — | — | — | — | — |
| auth.role.assign | A | A² | — | — | — | — | — | — | — | — | — | — | — |
| audit.log.view | A | A | — | — | — | — | — | — | — | R | — | — | — |
| refdata.core.manage (channels, destinations, lost reasons, public forms, SLA policies) | A | A | — | — | — | — | — | — | — | — | — | — | — |
| policy.approval.propose (DRAFT policies) | A | A | — | — | — | — | — | — | — | A | — | — | — |
| policy.approval.manage (activate/retire; re-auth) | A⁶ | — | — | — | — | — | — | — | — | — | — | — | — |
| ai.suggestion.create *(ai_allowed; humans do not need it)* | — | — | — | — | — | — | — | — | — | — | — | — | — |
| rfq.offer.draft_unverified *(ai_allowed, MVP 3)* | — | — | — | — | — | — | — | — | — | — | — | — | — |
| content.draft.create *(ai_allowed, MVP 3)* | — | — | — | — | — | — | — | — | — | — | — | — | — |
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
| partners.agreement.propose | — | — | — | — | — | — | — | — | — | — | — | A | — |
| partners.agreement.review (commercial terms) | A | — | — | — | — | — | — | — | — | A | — | — | — |
| partners.agreement.approve | A | — | — | — | — | — | — | — | — | — | — | — | — |
| partners.agreement.view_terms | A | A | — | — | A | — | — | — | — | A | — | A | — |
| **Hotels & contracting** |||||||||||||
| hotels.hotel.manage | A | A | — | — | — | — | A | R | R | — | — | — | R |
| hotels.status.override | A | — | — | — | — | — | A | — | — | — | — | — | — |
| contracting.contract.manage | A | R | — | — | — | — | A | R | — | R | — | — | — |
| contracting.contract.approve | A⁴ | — | — | — | — | — | A⁴ | — | — | — | — | — | — |
| contracting.rate.manage (draft rates) | A | — | — | — | — | — | A | — | — | — | — | — | — |
| contracting.rate.approve (DRAFT → ACTIVE) | A⁴ | — | — | — | — | — | A⁴ | — | — | — | — | — | — |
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
| finance.entry.post (adjustments, reversals) | A⁴ | — | — | — | — | — | — | — | — | A⁴ | — | — | — |
| finance.credit.approve (credit terms, booking credit) | A⁴ | — | — | — | — | — | — | — | — | A⁴ | — | — | — |
| finance.payment.record (payments; prepares refund/payout requests⁷) | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.fx.manage | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.period.close | A | — | — | — | — | — | — | — | — | A | — | — | — |
| finance.payout.approve | A⁴ | — | — | — | — | — | — | — | — | — | — | — | — |
| finance.refund.approve (payment_record out requiring four-eyes; approver ≠ recorder; re-auth) | A⁴ | — | — | — | — | — | — | — | — | — | — | — | — |
| **Files & PII** |||||||||||||
| documents.file.restricted.view | A | A | — | — | A | — | A | A | A | A | — | — | — |
| pii.restricted.view | A | A | — | — | A | O | — | A | A | — | — | — | — |

¹ Only for users whose memberships are all within the ADMIN's entities and who hold no
OWNER/ADMIN role; otherwise OWNER + re-authentication.
² ADMIN cannot assign OWNER/ADMIN; commercial-authority roles require OWNER approval.
³ VIEWER sees aggregate KPIs only, no record drill-down into PII.
⁴ Four-eyes: approver/verifier/poster ≠ entrant for the same record. **No role, including
OWNER, is exempt** (applies to contract approval, rate activation, offer verification
when `four_eyes_required`, finance adjustments/reversals, refund approval, payout
approval, credit approval).
⁵ Within the OWNER-approved `campaign_budget_envelope`; above it OWNER only.
⁶ OWNER may activate a policy they created (re-auth, audited) so a single-OWNER entity is
not blocked; activation by a different OWNER is recommended where one exists.
⁷ Preparing a payout request uses `finance.payment.record` although payouts never create
a `payment_record`; approval is `finance.payout.approve` (OWNER).

Matrix accepted with **OD-04** (2026-09-26): SALES sees sell price and margin percentage,
never supplier cost by default.

## 4. Separation of duties

| Action | Rule |
|---|---|
| Offer verification | Verifier ≠ entrant when `four_eyes_required` (threshold from `approval_policy`, OD-05) |
| Contract approval | Approver ≠ `entered_by`, always |
| Quote below margin floor | `bookings.quote.approve_below_floor` (OWNER) |
| Partner agreement | PARTNER_MANAGER proposes; FINANCE or OWNER reviews terms; OWNER approves; approver ≠ proposer (OWNER does not hold `propose`) |
| Contract rates | Rate activation approver ≠ rate entrant |
| Approval policies | FINANCE/ADMIN/OWNER propose; OWNER activates (re-auth, audited). A policy change never relaxes a control already required on an existing record (four-eyes flags are monotonic); stricter policies apply at the next evaluation |
| Manual financial adjustment / reversal (incl. goodwill, dispute) | approver ≠ poster, **always** (no threshold) |
| Payout / supplier settlement (always) and refund requiring four-eyes (above an applicable refund threshold, or any refund when no refund policy applies) | FINANCE prepares/records, OWNER approves (`finance.payout.approve` / `finance.refund.approve`); approver ≠ recorder |
| Role assignment | Audited; self-elevation impossible; commercial roles need OWNER approval |

## 5. Authentication requirements

- MFA (TOTP) is **mandatory for every privileged membership** (OD-09 accepted: privileged
  roles only; no SSO in MVP 1). *Privileged* is derived from permissions, not role names:
  any role holding a commercial-authority, `auth.*`, `finance.*`, `*.approve`, `*.verify`,
  export, `pii.restricted.*`, `documents.file.restricted.view` or `audit.log.view`
  permission. With the current matrix this is OWNER, ADMIN, FINANCE, CONTRACTING,
  RESERVATIONS, MARKETING_DIRECTOR, SALES_MANAGER, PARTNER_MANAGER, OPERATIONS **and
  SALES** (SALES holds `pii.restricted.view` on its own records — see the owner advisory in
  DECISION-LOG). A CI
  test derives the list from `role_permission` and fails if the MFA policy disagrees.
- A privileged role granted to a user without MFA has **no effect** until MFA is enrolled.
  `switch_entity` into an entity where the user's membership is privileged requires an
  MFA-verified session.
- Session idle timeout 30 min for OWNER/ADMIN/FINANCE, 8 h otherwise (configurable);
  absolute lifetime 7 days. Re-authentication for role assignment, credential reset,
  payout approval, refund approval, exports, floor exceptions and approval-policy
  activation.
