# Tripper Ticket / Travel OS reconciliation evidence

These two documents are selectively ported evidence from the repository's unrelated documentation history. They are preserved for product and feature provenance; they are **not** a second source of current repository state or owner decisions.

## Provenance

- Source repository: `workhasseib-dotcom/tripper-ticket-platform`
- Source branch: `claude/nice-hawking-0er2ht`
- Source content commit: `26c8d060f4f3e84425a7f0dd602482f93461964b`
- Source correction commit: `040aeec30f4e51a19e01b850425f40db0f9970ae`
- Source histories remain separate. Neither source commit is merged, rebased, or rewritten into canonical `main`.

## Authority and supersession

The documents accurately record the 2026-10-09 reconciliation and feature inventory, including the target modular-monolith architecture and the distinction between `tenant_id` and `business_entity_id`. Later owner decisions supersede their “owner decisions needed” section:

- canonical implementation baseline: `main` at `cc5e20882c280a327ea3f7412db5cd2ec9a47cbe`;
- canonical private remote: `workhasseib-dotcom/tripper-ticket-platform`;
- first-party sessions plus TOTP;
- pg-boss rather than BullMQ/Redis for job queueing;
- Germany/EU hosting, with Hostinger VPS acceptable for Alpha;
- UOI-1 stays isolated pending a passing independent review;
- OS4 stays isolated pending correction and review.

Current owner decisions remain authoritative in the root decision and current-state records. The source files are copied byte-for-byte from the two source commits and must not be silently edited to look current.

