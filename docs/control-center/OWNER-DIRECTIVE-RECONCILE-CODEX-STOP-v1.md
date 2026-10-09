# OWNER DIRECTIVE — RECONCILE CODEX STOP BEFORE RELEASE ACCEPTANCE (verbatim)

Received in the controller chat 2026-10-09 ~02:17Z (UTC). Recorded verbatim. Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §83.

---

RECONCILE CODEX STOP BEFORE RELEASE ACCEPTANCE

Keep Phase D 51f33b5c PREPARED_NOT_ACCEPTED. Do not move runtime pins.

Codex reproduced a dependency conflict:
- ENTRY-ZERO trusts keyless T1 zero using a contract name also present in historical T1.
- M13 holds keyless T1 zero, including genuine validated zero from the corrected new path.

Transport and review:
D:\product-delivery-control\reviews\ENTRY-ZERO-5fa494bb\DEPENDENCY-REVIEW.md

Lane C and Lane F must agree on one evidence-provider boundary that proves:
1. New explicit validated zero remains known and progresses normally.
2. Identified historical/defaulted zero remains held until an authorized audited correction.
3. Missing or invalid counts cannot silently become trusted zero.

Freeze and independently review the provider and dependent successors. A passing ENTRY-ZERO harness does not alone close this conflict.

Keep ENTRY-ZERO separate from the 30-file Phase D package, but document its deployment dependency, sequence and rollback before release acceptance.

For thc_ts_add:
Verify the local action, guards and downstream checkout/booking enforcement first. Do not claim an active Production bypass from repository code alone.
If current activation cannot be established from existing authorized evidence, prepare a narrowly scoped read-only Production verification request. No Production access is authorized by this message.

Return the dependency reconciliation, remaining evidence gaps and next executable gate.

No deployment, Production writes, pin promotion or inferred Owner GO.

Prepared for Travel OS execution.
