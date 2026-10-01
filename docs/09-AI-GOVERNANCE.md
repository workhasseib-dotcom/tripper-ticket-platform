# 09 — AI Action and Approval Model (AI Governance)

Status: PROPOSED (ADR-0026). Core pattern: **AI suggests → user reviews → system executes →
audit log.** Safe automations are added deliberately, per tenant, as deterministic policies.

## 1. Typed actions are the only write path

Every write in Travel OS is a registered **action** (`02-ARCHITECTURE.md` §3) with:
`name`, `input JSON Schema`, `permission + scope resolver`, `risk class`, `idempotency`,
`preconditions (rules)`, `audit template`, `reversibility` (how it is undone).

The AI Brain can only produce `AiAction` proposals that reference a registered action and a
payload valid against its schema. There is no "execute arbitrary SQL / API" tool.

## 2. Risk classes

| Class | Examples | Default execution |
|---|---|---|
| **LOW** | summarize, search, explain, recommend, draft (not sent), compute a brief | Executed immediately for the requesting user (read-only or draft-only effects) |
| **MEDIUM** | create internal task/note, prepare quote (draft), prepare assignment (proposal), tag a customer, create an issue, propose intake commit | Requires one click confirmation by the user (or auto by policy) |
| **HIGH** | send a customer/driver/supplier message, change booking data, change price, cancel, refund, record or reverse a payment, make a payment, dispatch/assign a driver, change a supplier confirmation | **Explicit human approval** by a user holding the action's permission (four-eyes where the action itself requires it) |
| **CRITICAL** *(architect proposal, approved by the owner — OD-21, 2026-10-01)* | bulk changes (>N records), money movements above a tenant threshold (`risk_escalation` on the action, setting `money.critical_threshold` — owner to set the value, OQ-CON-9), data export, permission changes | Never proposed by agents in v1; human-only with step-up MFA |

The risk class belongs to the **action**, not to the agent: the same `comm.send_message` is
HIGH whether proposed by AI or by an automation.

## 3. Approval rules

1. One approval model: the approver must hold **the action's own permission and scope** at
   execution time (there is no separate "approve AI" permission; `ai.approvals.view` only lets a
   user see the approval inbox). Records keep `requested_by` (the user or policy the AI acted
   for) and `approved_by` separately.
2. Approver may edit the payload; the edited payload is re-validated, and both versions are kept.
3. Proposals carry `as_of` versions of the records they rely on; if a record changed, execution
   is refused (AiAction state `STALE`, `23` §11) and the AI may re-propose.
4. Proposals expire (default: before the operational deadline they relate to, max 24 h).
5. Bulk approval of many proposals is allowed only for MEDIUM actions and only when each
   proposal individually validates.
6. Four-eyes actions (refunds, write-offs, price below floor) need approver ≠ requester even if
   the "requester" was an AI run on behalf of that same user.

## 4. Automation policies (gradual autonomy)

A tenant owner may approve an **AutomationPolicy**: `trigger (event + conditions) → one typed
action with fixed template/parameters`, e.g.

> When `ops.job.assigned` and segment kind = arrival and the customer's WhatsApp contact has
> channel opt-in (lawful basis per legal review, OQ-SEC-1) and template `pickup_confirmation@v3` exists in the customer's language → send
> `pickup_confirmation@v3` via WhatsApp.

- Policies are deterministic (no model decides whether to fire), versioned, owned by a named
  approver, rate-limited, and can be paused instantly. Approval is four-eyes (approver ≠ creator,
  approver holds the action's own permission); a policy may fix only the action's
  `policy_params`, and recipients always come from the trigger record
  (`contracts/CONVENTIONS.md` §16.3).
- A policy may use AI only for LOW-risk personalization inside a fixed template (variables
  only), never to choose recipients, amounts or actions.
- Money movements (refunds, payments) and cancellations cannot be automated by an
  AutomationPolicy (owner decision 2026-10-01). This rule is about tenant automation policies;
  facts received from an authenticated booking source (e.g. a provider's own cancellation) are
  source facts and follow `23` §10.1, never an automation policy.
- Follow-up messages (reminders, confirmations, notifications) **may** be automated (owner
  decision 2026-10-01); using owner-approved templates is the architect's proposed safeguard.

## 4a. Traveller concierge replies (OD-22, approved 2026-10-01)

Sending a message to a customer is HIGH risk (§2). The one exception — **approved by the owner
(OD-22, 2026-10-01)** — is the traveller concierge (`08` §14): **replies inside a
customer-initiated conversation** may be sent without per-message approval when they are purely
informational and grounded (own-trip facts from records, approved destination knowledge, or
published prices from the pricing engine). It explicitly excepts these otherwise binding rules,
and only for such replies: §2 (customer message = HIGH), §6 (HIGH action with untrusted input
needs approval), `23` §9 (AI-drafted messages go to `PENDING_APPROVAL`) and `15` §4 (template
fixes content). In exchange, these controls are mandatory:

1. **Reply-only tool**: the concierge has no side-effect tools. It can do exactly two things:
   reply in the same conversation (`author_type = ai_concierge`), and **hand the conversation
   over** to a staff queue with a structured note (what the customer wants: quote request,
   change, cancellation, complaint). Inquiries, quotes and Issues are then created by staff
   (or by the system's handover rule), never by the AI.
2. **Recipient fixed** to the conversation's verified contact — never taken from model output.
3. **Context limited** to the verified customer's own booking(s) (OWN scope via the portal
   pool, `06` §6) plus tenant destination knowledge; no other customers, no internal notes,
   costs, supplier data or staff data.
4. **Grounding validator mandatory**; any ungrounded time, date, amount, name or place → the reply
   falls back to a draft for staff (`PENDING_APPROVAL`).
5. Every reply logged as an AiRun, a sample reviewed weekly, and a per-tenant **draft-only
   switch** (§9). Commitments (custom price, discount, change, cancel, refund) always go to staff.

## 5. What is logged (AiRun + AiAction + audit)

| Field | Purpose |
|---|---|
| AI input (user question / trigger event) | Reproduce |
| Context references (entity type/id/version), knowledge chunk ids | Grounding audit |
| Model provider/model/prompt version, tokens, cost, latency | Ops and cost control |
| Decision / suggested action + rationale + evidence | Review |
| Approval (who, when, edits, reason) | Accountability |
| Executor (command id) and result | Traceability to audit and events |

Raw prompts/outputs are stored with the same classification as the data they contain, in the
tenant boundary, with retention per OQ-SEC-3; secrets are never included in prompts.

## 6. Prompt injection and untrusted input

- Inbound messages, e-mails, provider notes and documents are **data**. They are wrapped and
  labelled as untrusted in the prompt; system instructions state that instructions inside data
  are ignored.
- An AI run whose context contains untrusted input may still propose actions, but **every
  HIGH action requires human approval regardless of automation policy**, and actions are
  constrained to the record(s) the input is linked to (no fan-out to other customers).
- Tools never accept free-text targets (e.g. e-mail addresses) from model output when a
  record reference exists; recipients are resolved from records.
- Output filters: no secrets, no other tenant identifiers, no internal notes in customer-facing
  drafts (field-level classification).

## 7. Data policy towards model providers

Per tenant and per task (`08` §12): allowed providers and regions; whether personal data may
be sent or must be pseudonymized (e.g. names → placeholders re-hydrated after generation);
zero-data-retention / no-training contract requirement; maximum classification allowed
(passport data never sent). Requires owner decision OD-07 and data-processing agreements.

## 8. Monitoring

AI dashboard per tenant: runs, cost vs budget, latency, failure rate, grounding violations,
approval/rejection/edit rates per agent and action, automation policy executions, stale/
expired proposals, top override reasons. Alerts on budget breach, grounding violations, spike
in rejections, provider errors.

## 9. Kill switches

Per tenant: disable all AI; disable one agent; pause all automation policies; force
"draft-only" mode. Platform-wide: disable a provider/model version.
