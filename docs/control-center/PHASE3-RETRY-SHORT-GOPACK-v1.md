# PHASE 3 RETRY — SHORT GO PACK (owner decision)

Prepared by the controller 2026-10-05T01:00Z. Nothing executes before an explicit owner GO and the controller lock.

| Item | Value |
|---|---|
| Candidate | V3.3 `eaa933fdfae8f0776273283d16b86e7a3cdeae9e` · PAYLOAD_TREE `a0e02f86…` · only lib-phase3.sh changed vs V3.2 (wp-cron C-gate) |
| Review | Lane E **REVIEW_GO** 2026-10-04T23:59:48Z · CLASS 1 = 0 · no new CLASS 2 · 3 × P3 known issues |
| Exact operations | control/phase3-retry-inputs-v1 sha256 `d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54`. Order L0 R0 W0 V1 L1 W2 A W3 W4 W5 W6 W7 R1 W8 W9. **Production writes = W0, W2–W9 only.** No W1. |
| PG-1 | **Verification only** (V1, read-only): accepted baseline d19a79de used in place; no second refresh, no server file |
| Controller validation | PHASE3-RETRY-VALIDATION-v1: **11/11 PASS** |
| No new drift | **PRECHECK=PASS** 00:48:09Z (read-only): live = accepted baseline (0 changes), 47/47 wp-cron facts, T2/TB OFF, no .maintenance, no proxy, no control residue |
| Contract | BUILDER contract_read v2 `f71cddd7…`; Phase 3 conformance gap NONE |
| Customer-visible outage | ≈ 8–15 min of 503 inside a 75-min reservation |
| Window (owner chooses) | **Primary 2026-10-05 02:30–03:45 UTC** (after the 01:40Z daily backup; R0 checks it 6/6 on 98350B1C4AF531E7, else the recovery point stays 20261004T184648Z-weekly). Alternative 04:00–05:15 UTC. A slot overlapping 01:40Z is not offered: the reviewed cron label requires the window to avoid the backup run. |
| Recovery | 20261004T184648Z-weekly RESTORE_PROOF PASS; key offline (2 copies); 0 private keys on the server |
| People | BUILDER attended + a human at the operator machine for the whole window; owner reachable; 10-minute rule on any BLOCK |
| Stop conditions | GO pack §8 (1–9): any → STOP, pre-reviewed containment only, maintenance stays ON unless a safe state is verified, owner contacted |
| Lock | Now NO_MUTATION_IN_PROGRESS. On GO: holder BUILDER, window W-PHASE3-2, scope = the d8e50086 list only. All other lanes have no Production writes. |
| After PASS | Phase 4 can then use the required evidence (Phase 3 PASS, maintenance released, no mutation) — contract v2 §12 |

**Owner answer:** ☐ APPROVED (slot: ________ UTC) ☐ DEFER ☐ DECIDE_FOR_ME

Format: "GO — Phase 3 retry V3.3 eaa933fd — slot <start–end UTC> — operator present — owner reachable — inputs d8e50086".
