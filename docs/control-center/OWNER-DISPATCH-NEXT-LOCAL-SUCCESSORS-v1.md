# OWNER DIRECTIVE — DISPATCH NEXT LOCAL SUCCESSOR WORK (verbatim)

Received in the controller chat 2026-10-09 ~01:05Z (UTC). Recorded verbatim. Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §78.

---

TRAVEL OS — DISPATCH NEXT LOCAL SUCCESSOR WORK

Proceed with the next local, non-Production work under my direction. Preserve all frozen candidates.

Codex inspected prepared M13:
5c7bdc9d7e95c386ccf92eeb9f156b13bd7f58d3

Checkpoint: REVIEW_INCOMPLETE — not frozen or accepted.

Verified dependency gap:
InfantCount::bookingCount trusts a valid zero without distinguishing an explicit zero from an upstream default. SupplementPolicy then refuses an infant_count correction because that booking zero is treated as authoritative.

Non-T1 missing-to-zero conversions remain in the inspected T1 tree, including TransferQuoteRequest.php:77 and RestServer.php:70.

Dispatch coordinated work to the existing lanes:

LANE C — ENTRY-ZERO
Prepare a separate successor correcting all active booking creation/update boundaries that silently convert missing or invalid infant counts into zero.
Preserve explicit validated zero and the approved capacity model:
lap infants consume zero positions in every category; dedicated infant seats consume one.
Provide the exact path inventory, compatibility impact and adversarial tests before freeze.

LANE F — M13 / LEGACY
Resolve the identified legacy/defaulted-zero dependency with Lane C.
Do not treat every zero as unknown.
For records whose count is demonstrably unresolved, specify an enforced progression hold and an authorized audited correction path.
Preserve booking history. Do not implement unresolved owner policy choices by assumption.
Return only the precise remaining owner choices, with recommendations and consequences, rather than reopening the entire infant policy.

LANE B — PHASE D PREPARATION
Prepare the successor payload and manifests around the reviewed T1/G4 files.
Mark it PREPARED_NOT_ACCEPTED while dependencies remain open.
Update superseded infant-rule references.
Do not reuse old Phase D acceptance evidence for the successor.

LANE E
Independently review each frozen successor and its dependency evidence.
No automatic acceptance from a test pass.

Transport the Codex checkpoint from:
D:\product-delivery-control\reviews\M13-ENTRY-ZERO-LEGACY-CHECKPOINT.md

If the cloud controller cannot read that path, have an authorized local lane post the report and hash. Do not claim receipt until transport succeeds.

Use existing writers, avoid duplicate assignments, and keep global test-server concurrency at one. Runtime tests require an explicit exclusive grant.

Return:
1. Actual dispatched orders and delivery evidence
2. Successor scope and dependency order
3. Genuine unresolved owner decisions
4. Next executable gate

This authorizes local preparation and implementation within the stated scope only.
No Production writes, deployment, activation, bulk legacy rewrite or inferred Owner GO.

Prepared for Travel OS execution.
