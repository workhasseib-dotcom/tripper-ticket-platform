# Typed action definition (DRAFT v0)

Every write in Travel OS — by a user, an integration, an automation policy or the AI Brain — is
an invocation of a registered action.

```ts
interface ActionDefinition<I, O> {
  name: string;                         // "ops.assign_driver"
  version: number;
  input: JSONSchema;                    // validated at the edge and again before execution
  permission: string;                   // "ops.dispatch"
  scope: (input: I) => ScopeTarget;     // which record(s) the scope check applies to
  riskClass: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";   // CRITICAL approved by the owner (OD-21(d), 2026-10-01)
  fourEyes?: boolean;                   // approver must differ from requester
  stepUpMfa?: boolean;
  preconditions: RuleRef[];             // rules engine checks (e.g. dispatch readiness)
  idempotency: "required" | "derived";  // key from client or derived from input
  audit: AuditTemplate;                 // what is recorded before/after
  reversibility: "reversible" | "compensating_action" | "irreversible";
  handler: (input: I, ctx: ExecutionContext) => Promise<O>;  // one transaction: state + audit + outbox
}
```

The action registry generates: OpenAPI operations, the route × role authorization test matrix,
the AI tool catalogue (only actions an agent is allowed to propose), and audit documentation.
