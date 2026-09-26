# AI Governance

**AI is advisory. Humans hold commercial authority.**

## 1. Allowed

- Summarize performance; detect anomalies.
- Suggest campaign ideas, audience hypotheses, follow-ups.
- Draft copy and creative briefs (as drafts in the content factory).
- Identify creative fatigue signals.
- Summarize competitor observations.
- Extract fields from supplier offers (as `UNVERIFIED`, with per-field provenance).

## 2. Forbidden (enforced in code, not only by policy)

| Forbidden | Enforcement |
|---|---|
| Invent or set prices, rates, markups, commissions | AI service has no write access to price-bearing tables; AI outputs cannot be referenced by quote lines unless human-verified |
| Change commercial authority or approvals | **Allow-list**: `can()` denies every permission to `actor_type='ai'` unless the permission is flagged `ai_allowed`. MVP allow-list: `ai.suggestion.create`, `rfq.offer.draft_unverified` (MVP 3), `content.draft.create` (MVP 3). A unit test iterates the whole permission table and fails if any approve/verify/publish/price/finance/auth permission is `ai_allowed`. AI can perform no state transition (STATE-MACHINES). |
| Approve budgets | Same as above |
| Publish campaigns/content without approval | Publish transition requires human actor + `content.item.approve` |
| Send customer messages without configured approval | Outbound messages from AI drafts require human send or an explicitly configured, audited approval rule (MVP 2+) |
| Change offers, approve partner contracts or supplier rates | No permissions granted to AI actor |

## 3. Data handling

- No `restricted` PII in prompts. `confidential` PII only when necessary for the task and
  permitted by the processor agreement (OD-14); otherwise pseudonymized.
- Provider, model and region choice is an owner decision (OD-14); prompts/outputs not used
  for provider training.
- Every call recorded in `ai_run` (purpose, model, template version, input reference,
  output, requester, cost estimate). Outputs are validated against Zod schemas; invalid
  output is discarded, never partially applied.

## 4. Human-in-the-loop UX

AI output appears as a **suggestion** (`ai_suggestion`, `PENDING`) with its source and
confidence, next to the evidence (e.g., the original offer PDF). Accept/reject is a human
action, audited. Accepted suggestions become ordinary records authored by the human.

## 5. Phasing

MVP 1: no AI features; governance tables and actor-type enforcement exist so AI can be
added safely. MVP 3: AI Growth Assistant and offer parsing.
