# Technical capability ≠ commercial permission (P14-J J.1–J.3)

Locked principle (owner, 2026-10-02): **TECHNICAL CAPABILITY != COMMERCIAL PERMISSION.** A partner API that *can*
decline a booking does not mean Travel Hub *may* decline it. Two separate layers; neither lives in Booking Core.

```
                 ┌────────────────────────────┐     ┌──────────────────────────────────┐
 operation ──▶  │ PARTNER_CAPABILITY (CAN)   │ ──▶ │ PARTNER_POLICY / COMPLIANCE (MAY) │ ──▶ adapter request
                 │ per adapter, tri-state     │     │ per partner, data, sourced rules  │
                 └────────────────────────────┘     └──────────────────────────────────┘
```

Order of checks in the gateway (`packages/connectors/src/gateway.ts`, `outbound`): credential usable → read-only
by effect → profile → owner authorization (gate G7) → **capability** → credential scope → **policy** → adapter →
idempotency. Every block is audited with its reason.

## 1. Capability layer (J.2)

Every adapter advertises **every** capability as `SUPPORTED`, `UNSUPPORTED` or `UNKNOWN`
(`packages/connectors/src/capabilities.ts`). Undeclared = `UNKNOWN`. `UNKNOWN` is never treated as available and
the gateway never emulates an operation (e.g. no "decline = cancel + note"). Result codes:
`capability_unsupported` / `capability_unknown`, naming the capability.

Capabilities: `BOOKING_PUSH` · `BOOKING_PULL` · `ORDER_LIST` · `WEBHOOKS` · `POLLING` · `CREATE_BOOKING` ·
`GET_BOOKING` · `AMEND` · `CANCEL` · `CONFIRM` · `DECLINE` · `PRICE_READ` · `PRICE_PUSH` · `AVAILABILITY_READ` ·
`AVAILABILITY_PUSH` · `MEETING_INSTRUCTIONS` · `DRIVER_UPDATE` · `VEHICLE_UPDATE` · `HISTORICAL_EXPORT` ·
`RECONCILIATION_EXPORT`.

Two different things are recorded and never confused:

| | Where | Meaning |
|---|---|---|
| Partner capability (evidence) | [`partner-capabilities.v1.yaml`](partner-capabilities.v1.yaml), per partner **and role** | what the partner's API does; `SUPPORTED`/`UNSUPPORTED` must cite `EVIDENCE-REGISTER.md` rows (test-enforced) |
| Adapter capability (code) | `adapter.capabilities` | what an adapter build implements; for a real adapter ≤ the partner's documented capabilities; for the mocks it describes the mock only (ARCHITECTURE TEST ONLY) |

Operation → required capabilities (`OPERATIONS` in `types.ts`):

| Operation | Effect | Requires |
|---|---|---|
| accept / decline | MUTATION | CONFIRM / DECLINE |
| rates | MUTATION | PRICE_PUSH |
| availability, service_areas, vehicle_classes | MUTATION | AVAILABILITY_PUSH (open point: the owner's list has no separate catalogue capability) |
| meeting_instructions / driver_assignment / vehicle_assignment | MUTATION | MEETING_INSTRUCTIONS / DRIVER_UPDATE / VEHICLE_UPDATE |
| reseller_book / reseller_amend / reseller_cancel | MUTATION | CREATE_BOOKING / AMEND / CANCEL |
| reseller_search | READ | AVAILABILITY_READ + PRICE_READ |
| order_list / booking_get / historical_export / reconciliation_export / price_read / availability_read | READ | the capability of the same name |

Inbound channels: a `webhook` connection needs `WEBHOOKS` or `BOOKING_PUSH`; a `poll` connection needs `POLLING`,
`BOOKING_PULL` or `ORDER_LIST`; otherwise every delivery is rejected (`channel_not_supported`).

The approved `ProviderAdapter` v1 boolean `capabilities()` (pull, webhook, pushStatus, pushCancel) is a projection
of this map (`UNKNOWN` → false); the tri-state map is part of the connector contract draft (NOT FROZEN).

## 2. Policy / compliance layer (J.3)

Policy is **configuration**, versioned per partner (`partner-policy.schema.json`; code type `PartnerPolicy`,
`policy.ts`). An agreement change is a new policy version — never a connector code change (test:
`p14j-model.test.ts` "the policy changes as data only").

Every rule carries: `partner_id`, `source_document`, `source_clause`, `effective_date`, `verification_status`
(`VERIFIED` · `OWNER_STATED` · `UNVERIFIED` · `SUPERSEDED`).

| Policy field | Consumed by | Enforced at the gateway? |
|---|---|---|
| operation_rules (ALLOWED / NOT_ALLOWED / CONDITIONAL per operation) | gateway | **yes** — `policy_not_allowed`; CONDITIONAL needs the operator's attestation of the rule id (`policy_conditions_not_attested`) |
| booking_acceptance_requirement, acceptance_deadline, amendment_response_deadline, driver_assignment_deadline | operations (SLA timers, queues) | no |
| decline_allowed_conditions, cancellation_allowed_conditions | operations + the CONDITIONAL rule text | via operation_rules |
| required_licenses, required_insurance, service_quality_rules, performance / NPU rules | supply & quality (compliance register) | no |
| settlement_model, invoice_model, payment_timing | finance | no |
| support_escalation | operations / support | no |

Rules: the latest rule in effect for the operation decides; on the same effective date the **most restrictive** rule
wins (NOT_ALLOWED > CONDITIONAL > ALLOWED); a malformed effective date is refused when the policy is loaded and never
lifts a restriction; `SUPERSEDED` rules and rules with a future
`effective_date` never apply; an **unverified restriction still applies** (a restriction is not ignored because
its source is not yet verified). Without a rule the policy layer is silent and the owner's per-connection
authorization (G7) remains the control. Booking Core never reads policy.

Intui policy content (carrier agreement, EV-04) is **not captured**; `intui/INTUI-COMMERCIAL-REQUIREMENTS.md`
lists what to capture. No commercial value is invented.
