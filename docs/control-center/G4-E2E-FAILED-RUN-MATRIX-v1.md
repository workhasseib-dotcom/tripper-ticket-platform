# G4 e2e failed run D:\eg4c1 — failure matrix and next step (v1)

- **Prepared:** 2026-10-08T23:15Z by the controller. Every figure below comes from Lane E events (AGENT_DIRECT, CONTROLLER_RECEIVED):
  - g4-capinf3-e2e-evidence-transport-20261008T230738Z (transport);
  - booking-e-review-g4-capinf3-e2e-failed-run-20261008T230933Z (classification).
- **Run identity:**
  - Deployed b3409e4a78a5cae805c62c98fde4aa8680d9e258 = frozen G4 69060ef5 + 3 unfrozen test files. Product bytes are identical to 69060ef5; the G4 runtime files were re-hashed equal.
  - Upgrade from 8fb22f70: overlaid 457, checked 1627, mismatches 0. MariaDB 11.4.13. Ports 3450 / 8450.
  - #457 fp 25bf6917 equal at s0 / s1 / s2.
  - OUTPUT-SHA256SUMS 7001a5fb: 53 / 53 OK.
  - CHAIN_DONE 22:51:01Z.
- **Evidence states:** CONTROLLER_RECEIVED (transported). NOT INDEPENDENTLY_ACCEPTED. **This failed run is preserved unchanged.**

## Failure matrix (47 failed assertions + 1 harness fatal)

| Suite | Result | Failed checks | Class | Root cause (Lane E, assertion level) |
|---|---|---|---|---|
| e2e-107 | 18/28 | S1, S2, PI-1, PI-2, PI-3, S5c, S6a, S6b, S1b, S1c (10) | HARNESS | Stale 57c340f8 file: the base T1 post has no infants field, so the mandatory count correctly refuses it. S1b / S1c cascade from it. |
| e2e-g1 | G1-2 FAIL, then exit 255 | G1-2 (1) + PHP fatal | HARNESS | The stale post is refused, so order 0. The guard correctly denies a job without a booking number. The harness helper calls wc_get_order(0), giving a fatal in e2e-g1.php:150. |
| e2e-a1 | 1/13 | A1-1, 2, 2b, 3, 4, 5, 6, 7, 8, 9, 10, 12 (12) | HARNESS | Stale post without infants, plus cascades. |
| e2e-region-s1 | 3/11 | RS-1..RS-7, RS-9 (8) | HARNESS | Stale post without infants, plus a cascade. |
| e2e-r74 | 2/11 | R74-0, 2, 3, 4, 5, 6, 7, 8, 9 (9) | HARNESS | Stale post without infants, plus cascades. |
| e2e-a2 | 15/16 | A2-4 (1) | HARNESS | The expectation encodes the SUPERSEDED 0.25 infant weight. AUTO is correct under the owner rule. Fixed in 45fda029. |
| e2e-public | 18/19 | E15 (1) | HARNESS | A whole-runtime debug.log "no fatal" check counts the e2e-g1 harness fatal written before this suite. No product fatal exists. |
| e2e-g4 | 18/19 | G4-13 (1) | HARNESS | Same whole-log contamination. |
| e2e-g4s2 | 16/17 | S2-17 (1) | HARNESS | Same whole-log contamination. |
| e2e-g4-c1 (new) | 9/12 | C10 (1) | HARNESS | Same whole-log contamination. |
| e2e-g4-c1 (new) | — | C3, C4c (2) | HARNESS (expectation wrong) | Preview = final = AUTO_CONFIRMED (correct: lap infant 0 seats; Sedan positions ≤ 3, weighted ≤ 2.50). The failing clause expects `infant_seats` sealed as 0. The SEATS-S1 contract correctly OMITS the key when no seat is chosen (C4a, with a seat, seals 1 as expected). |
| e2e-a3, e2e-seats | pass | — | — | Identical in both lineages (they already post infants). |

**Totals:** 47 failed assertions plus 1 harness fatal, all HARNESS. **0 PRODUCT, 0 ENVIRONMENT, 0 UNDETERMINED.**

**Lineage:** the run used the PRE-correction booking-status files from 57c340f8 (blobs ae98a2bd / 9046c69a / 2e272a0a / c54b4f82 / cea88d60 / c4dc071f). Lane C's corrected 45fda029 is NOT an ancestor of b3409e4a.

**Lane V's "HD-1..HD-3" claim:** that text was not found in the run, the commit or the dashboard, so it was not tested as worded. Lane E's classification stands on its own (three harness defect classes).

**G4-C1 checks that passed in this run (informative only, NOT acceptance evidence):** C1, C2, C4a, C4b, C5 (real reader, inactive reference → REQUEST_ONLY on both sides), C6 (?ver = served file hash), C7 (runtime pins), C8, C9.

## Records of the run

| Record | State |
|---|---|
| Step-A harness b3409e4a frozen | **NO.** Commit only; message "Not run yet"; no freeze event or record. |
| Grant id in the run evidence | **ABSENT.** The controller order was trig_01VSETsibQdGHxEFyvgufRxF. |
| Preflight / start record | **ABSENT.** Web server started 22:30:30Z per server.log; DB install log mtime 22:26:55Z. |
| DB shutdown | **PROVEN** by mysqld.log "Shutdown completed" at 22:51:44Z (log sha256 69ffd9d8…, not in the SUMS). |
| Web-server stop record | **ABSENT** |
| Slot-release record | **ABSENT.** Not reconstructed. Current process checks: 0 servers (Codex; Lane E). |
| Lane V writer-record event | **NOT POSTED.** Lane V's session summary claims a local "writer record v2"; that is at most LOCAL_FILES_PRESENT. |

**G4-C1: OPEN.** CHAIN_DONE ≠ PASS. This run is not valid acceptance evidence: unfrozen harness, no start record, no grant id in the evidence, no release record, and harness failures.

## Smallest justified next step (Lane E's requirements; not yet ordered)

1. **ONE writer** builds a SEPARATE test-only successor of b3409e4a and freezes it BEFORE any grant. No product file changes. Contents:
   - (a) the six booking-status e2e files byte-identical to 45fda029: e2e-107, e2e-g1, e2e-a1, e2e-region-s1, e2e-a2, e2e-r74; e2e-t1-cap-inf optional. Re-pinned in the harness SUMS.
   - (b) e2e-g4-c1 C3 / C4c expect `infant_seats` ABSENT when no seat is chosen; C4a unchanged (seat sealed 1).
   - (c) the no-fatal checks E15 / G4-13 / S2-17 / C10 scoped to the log written during their own suite (offset recorded at suite start). They must still fail on a fatal emitted during their suite; Lane E checks this is not a weakening.
   - Optional: guard e2e-g1 against wc_get_order(0).
2. **Lane E** reviews the successor diff: tests only, nothing weakened.
3. **New explicit exclusive grant**, then a full-chain rerun on a fresh runtime: legacy #457 → upgrade → e2e-107, g1, a1, region-s1, a2, r74, a3, seats, public, g4, g4s2, g4-c1 → s0 / s1 / s2.
   - Records REQUIRED: start (preflight, runtime, ports, MariaDB, grant id), outputs + SUMS, stop proof for BOTH web and DB, slot release.
4. **Lane E** reviews the rerun; then Codex via the owner. A pass closes G4-C1 only. It is not Public ON.

**Writer for step 1:** Lane V owns the branch. Its dashboard events have not appeared since 21:40Z, for a reason the controller cannot see. If its writes are being refused, only the owner can clear that in Lane V's chat.

**No Production write, deployment or Owner GO is authorized.** Prepared for Travel OS execution.

## Correction (2026-10-08T23:18Z), per Lane E g4-capinf3-e2e-evidence-transport-correction-20261008T231113Z

The "Records of the run" table above overstated two items. Corrected reading:
- **DB shutdown:** the mysqld.log "Shutdown complete" line (22:51:44Z) is a **process self-log entry, not a lane execution record**. The lane's shutdown execution record is **ABSENT**.
- **Web server start (22:30:30Z):** this is a server.log process self-log entry, not a start / preflight record. The preflight time stays **ABSENT**. Lane E withdrew a start time it had taken from a file mtime.
- Web-server stop record, slot-release record and grant id in the run evidence: **ABSENT**. No time is reconstructed from any process check or file mtime.
- Sanitization re-scan found no nonces, cookies / session ids, offer tokens, idempotency keys, emails, phones, booking refs or credentials. The data is synthetic only, so no redaction or sanitized copy was needed. One DB error-log file name (host name) stays withheld.
