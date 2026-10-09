# OWNER DIRECTIVE — BOUNDARY INTEGRATION: COMPLETE THE REVIEWABLE PACKET (verbatim)

Received in the controller chat 2026-10-09 ~02:57Z (UTC). Recorded verbatim. Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §86.

---

BOUNDARY INTEGRATION — COMPLETE THE REVIEWABLE PACKET

Obtain Lane F's final agree-or-object response and consolidate Lane E's four build conditions.

Prepare one implementation packet covering S-T1, S-TB, the server-side evidence provider, ENTRY-ZERO S2 and the M13 consumer.

Require:
- Explicit validated zero persists and progresses normally.
- Missing/invalid input never creates trusted provenance.
- Server evidence is matched to the correct booking and line.
- Only identified unresolved records are held; do not classify every historical zero as unknown.
- No cutoff assumption, backfill or historical rewrite.
- Exact deployment file allowlists, dependency pins and reviewed rollback for every unit.
- Cross-component tests for new zero, legacy unresolved zero, nonzero infants and dedicated-seat capacity.

Keep implementation requiring S-T1/S-TB approval pending until the owner explicitly approves the consolidated scope. Avoid freezing another deployment candidate that still cannot satisfy the new-zero rule.

For thc_ts_add, correct the verification design:
Skipping plugins/themes does not itself prove the production guard is active. Document MU-plugin/bootstrap behavior, possible writes, and which claims each proposed check can actually establish.

Do not execute the Production check yet.

Return the consolidated packet and precise approval request after Lane F's response.

Prepared for Travel OS execution.
