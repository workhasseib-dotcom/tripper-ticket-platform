# OWNER DIRECTIVE — CODEX REVIEW RECONCILIATION AND CONTINUE (verbatim)

Received in the controller chat 2026-10-08 ~22:14Z (UTC). Recorded verbatim. Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §65.

---

TRAVEL HUB — CODEX REVIEW RECONCILIATION AND CONTINUE

Reconcile the existing Codex reviews; do not request or restart checks already completed and still valid.

1. T1-CAP-INF — 57c340f8
Codex independently inspected the corrected runtime evidence:
- 23/23 output hashes matched;
- 166/166 checks plus 2/2 legacy checks passed;
- order #457 fingerprints remained identical.

Codex returned REVIEW_GO for the local TC-1 runtime-evidence scope only.
This supports Lane E’s TC-1 closure. It does not close TC-2, TC-3 or establish integrated acceptance.

Review reference:
D:\product-delivery-control\reviews\GATEKEEPER-20261008-2209-TC1-G4-DELTA.md

The original source/unit verdict remains REVIEW_GO_CONDITIONAL:
D:\product-delivery-control\reviews\T1-CAP-INF-57c340f8-INDEPENDENT-REVIEW.md

2. Lane B probe — 45f68289
Codex has already received its handoff and independently verified:
- 117/117 dependency-free unit checks;
- 7/7 candidate file hashes;
- 34/34 runtime-evidence hashes.

This is a verification checkpoint, not final probe acceptance.
Continue the remaining independent review without repeating those checks unless new changes invalidate them.

Reference:
D:\product-delivery-control\reviews\GATEKEEPER-20261008-2139-PROBE-CHECKPOINT.md

3. G4 — 69060ef5
Codex independently verified:
- 37/37 manifest hashes;
- active-price tests 10/10;
- asset-version tests 6/6.

Continue Lane V’s G4 e2e only within its valid exclusive grant.
Include the declared scenarios and a dedicated infant-seat capacity case.
Record exact candidate/runtime identity, preview/final equivalence, results and slot release.

If the window expires, obtain a renewed grant before continuing.
Do not treat passing e2e as automatic Public ON acceptance.

4. Remaining conditions
Keep TC-2 in the deployment packet, with explicit page/CDN cache-purge and post-purge verification.
Keep TC-3 and legacy L1–L5 open pending the actual Owner decisions.
Preserve the distinction between validated new-path zero and historical/defaulted zero.
Do not treat every zero as unknown.

Prepare the bounded ENTRY-ZERO-1 and legacy correction packets now, identifying affected paths, future-job scope, audit behavior and exact unresolved business choices. Do not make those choices for me.

5. Copy and other Owner items
The proposed “Number of infants / عدد الرضّع” wording is available, but no copy sign-off is implied.
Cash OQ-10/OQ-11/OQ-12 and SEC-1 authorizations remain unresolved unless a direct answer already exists.

6. Evidence transport
These review paths are local. If the controller cannot read them, obtain the complete reports through the authorized evidence channel.
Do not mark a report received or verified merely because its path was relayed.

Return one consolidated update after G4’s result:
- candidate and evidence identities;
- review and acceptance states separately;
- remaining T1/G4/M13/Phase D conditions;
- genuine Owner decisions;
- next executable gate.

No duplicate writers, frozen-candidate changes, Production writes, deployment or inferred Owner GO.

Prepared for Travel OS execution.
