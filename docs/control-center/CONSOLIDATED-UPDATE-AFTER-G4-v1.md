# Consolidated update after the G4 result — 2026-10-09T01:00Z

This answers OWNER-DIRECTIVE-CODEX-RECONCILIATION-v1 ("return one consolidated update after G4's result").
- Review states and acceptance states are kept separate.
- Nothing here is acceptance or authorization.

## 1. Candidates and evidence identities

| Item | Identity | Evidence (CONTROLLER_RECEIVED unless stated) |
|---|---|---|
| T1-CAP-INF | 57c340f8546ad0e83f248e0e304dbeed5f24c5a8 (tree c02277ff); tested code 9a866afd + doc-only diff; rows 28 4ebd9f6d / 29 c58606b1 / NEW T1Decision ab86d123 | Pack 9db15f50, SUMS dfd04ffc. e2e re-run (harness 45fda029): OUTPUT-SHA256SUMS 6f864f48, 166/166 + 2/2. |
| Infant probe | 45f68289d8844f813362f93b0c70ea9aa2f87fc3 (tree 7775cf03) | Freeze d9121b7d / SUMS 317279f2; in-slot 2dc5cb6e (34). |
| G4 product | G4-S2-CAPINF-3 69060ef59b45cf08f148f2191eb823c7f4c29074 (code bd40ebca) on 57c340f8 | SUMS 27b208c0 (37). |
| G4 failed run (preserved) | b3409e4a (unfrozen harness), D:\eg4c1 | OUTPUT-SHA256SUMS 7001a5fb (53); matrix G4-E2E-FAILED-RUN-MATRIX-v1.md. |
| G4 harness successor | 17d56e935d82c48a88f3477b657e8d08f921d105 (tree 692930a9) | SUMS c729e195 (29). |
| G4 re-run | grant trig_01BSsB6Ay9JRJMjuiWFpgfQf; D:\eg4c2; MariaDB 11.4.13 | OUTPUT-SHA256SUMS 3fb68cb7 (56, including debug.log 595baf0c); lane record 7cdb3d65 (66 lines). |
| Codex reports | TC1-G4-DELTA d8e28801; T1-CAP-INF source / unit eda0112e; probe checkpoint c849590e; comms S1 318a712a | Transported verbatim by Lane E. |

## 2. Review states (independent reviews)

| Candidate | Lane E | Codex |
|---|---|---|
| T1-CAP-INF 57c340f8 | REVIEW_GO_CONDITIONAL; TC-1 CLOSED; TC-2 / TC-3 OPEN | Source / unit REVIEW_GO_CONDITIONAL (5 conditions); TC-1 runtime scope REVIEW_GO |
| Probe 45f68289 | REVIEW_GO_CONDITIONAL (PR-C1 / PR-C2 LOW) | Checkpoint only (117 / 7 / 34); final Codex probe review not received |
| G4 69060ef5 | REVIEW_GO_CONDITIONAL (unit); **G4-C1 CLOSED_WITH_CONDITIONS** (booking-e-review-g4-capinf4-e2e-rerun-20261009T005554Z) | 37/37 manifest, priced 10/10, assets 6/6; runtime / browser review of the re-run NOT yet done by Codex |
| G4 harness 17d56e93 | REVIEW_GO_CONDITIONAL (CAP4-C1..C4 satisfied in the re-run per Lane E) | — |

**G4 re-run (Lane E, verified from the files):**
- 56/56 SUMS; every suite exit 0 with 0 FAIL lines: 107 28, g1 30, a1 13, region-s1 11, a2 19, r74 11, a3 19, seats 16, public 19 (+ E7b pre-existing conditional exclusion), g4 19, g4s2 17, g4-c1 12, legacy 2.
- Whole debug.log: 0 fatal / parse / uncaught, 0 warnings; no rotation.
- C1–C10 match the owner rule, with preview == final.
- Runtime identity verified; the 7 differing files are e2e-seed synthetic data, not drift.
- Web + DB stop are lane records; release inside the window.

## 3. Acceptance states

| Candidate | Acceptance |
|---|---|
| T1-CAP-INF 57c340f8 | **NOT ACCEPTED** (no owner acceptance decision yet) |
| Probe 45f68289 | NOT ACCEPTED |
| G4 69060ef5 | NOT ACCEPTED. G4-C1 closure ≠ acceptance ≠ Public ON. |
| Phase D | 10ee79e2 accepted with conditions PD-C1..C5 (historical). A successor binding the T1-CAP-INF files is NOT built. |
| Deployed | 0 of 22 gates |

## 4. Remaining conditions

**T1-CAP-INF (Codex source / unit conditions + Lane E):**
1. Runtime evidence: DONE.
2. G4 consumes T1Decision with preview == final on the same facts: DONE locally (G4-C1 closed with conditions). Codex runtime review of the G4 re-run is not done.
3. Bind the final probe + a REBUILT Phase D payload to the T1 files (rows 28 / 29 + T1Decision); refresh manifests: NOT STARTED.
4. TC-3 / ENTRY-ZERO-1 + legacy L1–L5: OPEN (owner decisions).
5. PD-C5-1, the full Phase D tooling suite in-slot on the final successor: NOT STARTED.
- TC-2: page-cache + CDN purge (incl. public-transfer.js) with post-purge verification; in the W-RUNTIME deploy packet.

**G4, carried outside G4-C1:**
- Not Production evidence (local clone; Production caches and the theme Blocks commerce layer not exercised).
- TC-2 purge.
- LOW: stylesheet fixed ver '0.2.0-g4'.
- LOW: e2e prices use synthetic seed rows (real-R3 parity is unit-proven).
- LOW: Lane V's record lists 4 seeded files instead of 7.
- Copy gaps: INFANTS_MISSING EN / AR; the unreachable INFANTS_NOT_CARRIED_ONLINE line.

**M13 (Lane F):**
- M13-CAP-INF 5c7bdc9d prepared, NOT frozen.
- It must not trust a non-T1 integer 0 (TC-3).
- It waits on the legacy scope (LC-1..8); then freeze → Lane E → e2e under the slot.

**Phase D:**
- Successor re-stage (T1-CAP-INF files + c9e1888f test fix + refreshed pack / manifests) → freeze → Lane E → PD-C5-1 in-slot.
- GO packet v1.2 to be re-issued (it states the superseded infant rule).

## 5. Genuine owner decisions (none inferred)

1. **Acceptance decision on T1-CAP-INF 57c340f8** (and whether TC-3 / ENTRY-ZERO-1 must close first). This gates the Phase D successor re-stage.
2. **ENTRY-ZERO-1** EZ-1..EZ-8 (ENTRY-ZERO-1-DECISION-PACKET-v1.md).
3. **Legacy L1–L5** LC-1..LC-8 (LEGACY-INFANT-COUNT-CORRECTION-PACKET-v1.md), including the Production read-only count (an owner GO).
4. **Codex relay** for the G4 re-run evidence and the final probe review (optional, your choice).
5. **Copy sign-off:** "Number of infants / عدد الرضّع" plus INFANTS_MISSING EN / AR (COPY-INF-1).
6. **Cash OQ-10 / OQ-11 / OQ-12** (consolidated sheet).
7. **SEC-1:** W-SEC1-CONFIG-1 GO + gap acceptance; W-SEC1-2FA-1.
8. **Communications session (owner-managed):** Codex REVIEW_STOP on 9ba809d0. Its successor and the Codex verdict are yours.

## 6. Next executable gate

- **With no further owner decision, nothing on the T1 / G4 critical path can advance.** G4-C1 is closed; the next step (Phase D successor re-stage) waits on your T1-CAP-INF acceptance decision (item 1).
- **Optional now:** a Codex runtime review of the G4 re-run evidence (owner relay). A handoff can be prepared on request.
- **Test-server slot:** FREE; no request queued.

**No Production write, deployment, activation or Owner GO is authorized.** Prepared for Travel OS execution.
