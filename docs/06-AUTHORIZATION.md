# 06 — Authorization Model

Status: PROPOSED (ADR-0022). The backend is authoritative. UI visibility is derived from the
same decisions the API enforces; hiding a button is never the control.

## 1. Decision inputs

`decide(principal, action, resource, context) → ALLOW | DENY (+ reason) + field mask`

- **Principal**: user + membership (tenant, kind, branch, teams) + role assignments with
  scopes; or an API client (integration) with scopes; or the AI Brain **acting for** a user
  (it inherits that user's permissions, never more — §6).
- **Action**: a typed command or query name from `contracts/actions/registry.v1.yaml` or
  `contracts/api/queries.v1.yaml`, e.g. `booking.amend_segment`, `ops.assign`,
  `pay.approve_refund`, `fin.list_entries`. Escalation, approval and automation rules are
  normative in `contracts/CONVENTIONS.md` §16.
- **Resource**: type + id + attributes needed for the decision (tenant, branch, owner,
  assignment, status, amount).
- **Context**: surface (console/field/portal/api), MFA freshness, time, risk class.

## 2. Roles, permissions and scopes

- **Permissions** are fine-grained keys (`booking.read`, `booking.create`,
  `booking.cancel`, `finance.cost.view`, `pay.refund.request`, `pay.refund.approve`,
  `ops.dispatch`, `customer.pii.view`, `ai.approvals.view`, …). Approving an AI proposal requires
  the proposed action's own permission (`09` §3) — there is no generic "approve AI" permission.
- **Roles** are tenant-editable bundles of permissions, created from system templates:
  Owner, Manager, Sales Agent, Reservations, Operations Dispatcher, Operations Manager,
  Finance, Accountant (read), Driver, Representative, Guide, Supplier User, Customer
  (portal), Integration Client, Auditor (read-only).
- **Scope** is attached to each role assignment and limits *which records* the permissions
  apply to:

| Scope | Meaning | Typical use |
|---|---|---|
| `GLOBAL` | All records of the tenant | Owner, finance |
| `BRANCH` | Records whose `branch_id` ∈ assigned branches | Branch manager, local ops |
| `TEAM` | Records owned by members of the assignee's team(s) | Sales team lead |
| `ASSIGNED` | Records with an assignment in `OFFERED`, `ACCEPTED` or `ACTIVE` or a responsibility link to the principal | Drivers, guides, suppliers, case owners |
| `OWN` | Records the principal created/owns, or their own profile | Sales agent's own leads, a customer's own trip |

A principal can hold several assignments (e.g. Sales Agent @ `OWN` + Operations Viewer @
`BRANCH`). The decision is the union of grants, then constrained by explicit denials and
policies (§3).

## 3. Policies on top of RBAC (attribute rules)

Expressed as code in the `auth` package (versioned, unit-tested, reviewable), not as ad-hoc
`if` statements in controllers:

- **Field-level masks**: e.g. `finance.cost.view` required to see net cost, supplier rate and
  margin; Sales may see selling price and margin % only if the tenant setting allows
  (owner decision per tenant).
- **Four-eyes**: refund approval, write-off, cash marked not collected, manual journal entry, price override below margin
  floor, supplier rate change → approver ≠ requester, approver holds the approve permission.
  Contracts v1 proposes four more (OQ-CON-2): payment reversal, a cancellation/no-show charge
  that differs from the policy, settlement reversal, execution-cost adjustment, credit notes (settlement
  approval itself requires approver ≠ creator). The full
  list is the `four_eyes` field of `contracts/actions/registry.v1.yaml`; requests without their own
  approval states use `ApprovalRequest` (`23` §15a).
- **Step-up**: high-risk actions require MFA within the last N minutes (re-authentication).
- **State gates**: e.g. cancel not allowed for `COMPLETED` bookings; dispatch refused while a
  blocking rule fails (Rules Engine).
- **External surfaces**: field and portal principals get only actions on their surface; a
  driver token cannot call console actions even with a forged role.
- **Data classification**: `customer.pii.view` and `traveller.passport.view` gate sensitive
  fields; passport images require an explicit purpose and are access-logged.

## 4. Enforcement points (all three, always)

1. **API application layer**: every command/query is annotated with its permission and scope
   resolver; the policy engine decides before the handler runs; list queries get a scope
   filter (SQL predicate) generated from the decision.
2. **Database**: tenant RLS for everyone; assignment-based RLS for field/portal roles;
   column-restricted views for external surfaces; grants per runtime role (no direct table
   access where a view is the contract).
3. **Response shaping**: field masks applied server-side; the UI receives the computed
   `can` flags for rendering only.

## 5. External principals

| Principal | Allowed |
|---|---|
| Driver / rep / guide | Read own assigned jobs (minimum fields per tenant privacy policy, OD-12); job state transitions; issue reports; cash collection records; own profile/availability |
| Supplier user | Assigned reservations/jobs for their supplier only (read-only in the first release); accept/decline, voucher/invoice upload later (`12` §8) — until then the dispatcher records the supplier's response on its behalf; never other suppliers' data, never selling prices unless configured |
| Customer (portal) | Own trip via magic link or account: bookings, segments, vouchers, invoices, messages, support requests; never internal notes, costs, supplier data |
| Integration client | Only its connector's endpoints and its tenant; scopes per integration |

## 6. AI principals

- Every AI run executes **for a requesting principal** (`requested_by`: the user) or a
  **tenant automation policy** (which itself has an approving owner and a narrow action list).
- The **traveller concierge** (OD-22, approved) runs for the verified customer with `OWN`
  scope through the portal pool (`app_portal`), and its authority to send replies comes from the
  tenant's approved concierge policy — never from staff permissions.
- The **driver assistant** runs for the driver with `ASSIGNED` scope through the field pool.
- Read tools use the same query services and therefore the same scope filters and field
  masks: the AI cannot "see" net cost if the user cannot.
- Write = propose an `AiAction`. Execution re-checks authorization **at execution time** against
  the approver (for approved actions) — approval does not grant permissions the approver lacks.
- Agent definitions narrow further (e.g. the Sales Agent cannot propose refunds at all).

## 7. Testing obligations

- Route × role matrix: every endpoint, every system role, expected allow/deny (generated from
  the action registry; a new action without a matrix row fails CI).
- IDOR suite: foreign-tenant ids return 404; out-of-scope ids in the same tenant return 404/403
  per policy; list endpoints never leak out-of-scope rows.
- Field-mask suite: cost/margin/PII fields absent for principals without the permission.
- External-surface suite: field/portal tokens cannot call console actions; driver sees only
  assigned jobs at the database layer.
