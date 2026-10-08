# OWNER AUTHORIZATION — G4-C1 LOCAL TEST-ONLY SUCCESSOR (verbatim)

Received in the controller chat 2026-10-08 ~23:45Z (UTC), with the instruction "send to Lane V". Relayed verbatim to Lane V in trig_016ZVE8wHrr5jKNKgtGhqgWL (run_once 23:47Z). Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §72.

---

G4-C1 — AUTHORIZE LOCAL TEST-ONLY SUCCESSOR

Assign Lane V as the existing branch owner. Do not open another writer.

Authorize a separate local test-only successor addressing the independently classified harness failures in G4-E2E-FAILED-RUN-MATRIX-v1.md.

Preserve the failed run at D:\eg4c1 and all frozen product candidates unchanged.

Before editing:
- Verify the matrix and exact harness/product identities.
- Identify each failed assertion and its justified correction.
- Do not weaken valid expectations or change product code.
- If any failure remains undetermined or requires a product correction, report it separately.

Post Lane V's writer record v2 with its hash. Keep absent historical execution records marked ABSENT; do not reconstruct them from timestamps or later process checks.

Test and freeze the harness successor, then obtain Lane E's independent review.

Only after that review passes may Travel OS issue a new exclusive local test-server grant. Run within that grant and record:
preflight, grant ID, product and harness SHAs, start, every suite result and exit code, shutdown, and slot release.

A test pass does not automatically close G4-C1; closure requires independent evidence review.

This authorization covers local test corrections and the subsequent controlled local re-run only. It does not authorize Production writes, deployment, activation, security windows or changes to owner policies.

Return the assigned writer, successor scope and next gate.

Prepared for Travel OS execution.
