# TEST-SERVER SLOT QUEUE (GLOBAL LOCAL CONCURRENCY = 1) — updated 2026-10-09T00:51:00Z

- **Rule.** One local test-server runtime at a time, on the lane machine.
  - A grant is a controller trigger order. A release is a lane event.
  - Runs made without a grant are INVALID as acceptance evidence (owner §10).

## Holder

| Holder | Task | Granted | Release state |
|---|---|---|---|
| — (FREE since 00:49:03Z) | — | Last holder Lane V (grant trig_01BSsB6Ay9JRJMjuiWFpgfQf; preflight 00:21:39Z; window to 01:36:39Z), released g4-capinf4-e2e-slot-released-20261009T004910Z (lane record: web stop 00:48:04Z, DB SHUTDOWN 00:48:11Z, 0 / 0 at 00:49:10Z) | RELEASED |

**Overrun note (RESOLVED at 11:58:33Z: result + release posted), 2026-10-08T11:26:06Z.** Lane B is past its 60–90 min estimate: about 108 min since the 09:40:00Z run_once.
- **Evidence:** Lane B's session is RUNNING (updated 11:21:43Z). No ack, result or release event has been posted since the grant. LANE_RECEIVED is NOT VERIFIED.
- **Context size:** unchanged at 372,065 since 10:08Z. Cause UNKNOWN: one long-running command or a stall.
- **Controller action:** none. The slot is NOT revoked and NOT reassigned. No other lane is granted while Lane B holds it.
- **Phase D:** not frozen, not accepted.

## Queue (in order)

| # | Lane | Task | Request evidence | Readiness |
|---|---|---|---|---|
| 1 | Lane F | M13-CAP-INF e2e on 11.4.13 | none yet | M13-CAP-INF not frozen (waits for the owner's legacy-scope decision) |
| 2 | Lane C | M04 / M13 typed handoff e2e (G06) | none yet | depends on M13 |

Queue refresh 2026-10-08T21:25:00Z: the old rows (M04 / M13, M13 e2e) moved down; current requests above.

**Grant record, 2026-10-08T06:51:32Z.** The slot was granted to Lane F, queue #1 as published. No reorder: Lane B had posted no phase-d-slot-request.

**Priority note (earlier).** No priority change for Phase D was recorded.
- Lane F asked first, and its run is short (about 20–25 min).
- Lane B cannot use the slot until MariaDB 11.4.13 is downloaded and verified.
- If Lane B posts phase-d-slot-request-* before Lane F's grant fires, the controller will record any reorder explicitly here, with its reason.

**Slot state, 2026-10-08T12:22:29Z.** The slot is FREE and no lane has a posted request.
- Lane C (#1) depends on M13.
- Lane F (#2) cannot start: the M13 build hasn't started.
- Lane B's next step (the tooling unit run on 30534ac0) is unit-only and needs no test server.
- No grant is made.

**Grant record, 2026-10-08T17:11:56Z.** The slot is granted to Lane F (M13 e2e).
- Lane C (#1) has no posted request, and its handoff e2e depends on the M13 candidate. Lane F is the only requester, so no lane is displaced.
- Lane B's PD-C3 suites are pure PHP and need no slot (contracts-merge-ack-20261008T170200Z).

**Queue update, 2026-10-08T18:09:50Z.**
- Holder: Lane F (M13 e2e, now on fresh runtime em13b; amendment re-run).
- Queue #1: Lane B infant probe. Request infant-probe-slot-request-20261008T180100Z, ~70 min:
  - D:/epdip DB 3482 clone test;
  - the epd13 zero-infant baseline;
  - tooling-unit with a php -S fixture.
- Next: Lane C M04 / M13 handoff (after the M13 freeze; no request yet).

**Grant record, 2026-10-08T18:17:56Z.** Granted to Lane B, queue #1 as published. Lane F released at 18:14:30Z.
- No reorder: Lane C (M04 / M13 handoff) has posted no request and depends on the M13 freeze.
- **Amended at 18:19:13Z.** Codex REVIEW_STOP on 85482f5f (CODEX-REVIEW-T1-INF-RO-85482f5f-REVIEW_STOP-v1.md).
  - The full-scope grant trig_019yKjqskC3xYkGQf6xhj2b2 was DISABLED before firing; trig_012cQP4Jfwp7HuiSSfCVtw66 replaces it.
  - The new grant covers target-independent runs only: (A) 10ee79e2 tooling-unit re-run (per booking-e-outofslot-impact-20261008T181210Z) and (B) the epd13 baseline.
  - The probe clone test and the probe-branch tooling-unit are re-requested after the corrected successor's freeze.

**Overrun notice (Lane B, posted 18:54:16Z, before the 19:20Z hold).** infant-probe-slot-eta-20261008T185416Z:
- (A) the 10ee79e2 tooling-unit has run since 18:22:41Z in a new detached worktree, with 0 FAIL so far. Its ETA is ~19:10–19:15Z.
- (B) the epd13 baseline follows, ~10 min.
- Release ETA ~19:30Z. Accepted; the slot is not revoked.
- Next on request: the Lane B probe clone test (after T1-CAP-INF), the Lane F M13-CAP-INF e2e (after its freeze), the Lane C M04 / M13 handoff.

**OUT-OF-SLOT DISCLOSURE (Lane B, infant-probe-slot-request-20261008T180100Z).** tooling-unit ran with a local php -S fixture WITHOUT a slot grant:
- ~04:40–05:09Z, overlapping Lane E's granted M14 e2e (04:50–05:11Z);
- ~12:33–13:00Z (Phase D freeze; the slot was free but not granted).
Per owner §10 both runs are INVALID as acceptance evidence and are kept as diagnostic history. Required re-runs come under the next Lane B grant.
- Lane E PD-L3 had already marked tooling-unit REPORTED_NOT_VERIFIED.
- Lane E impact check (booking-e-outofslot-impact-20261008T181210Z, 18:12:10Z): NO_IMPACT on the M14 e2e.
  - No shared DB, files or ports (fixture 18000–18999 vs 3612 / 8612). Registers rerun log byte-identical.
  - M14 acceptance also rests on the non-overlapping C1 reproduction (07:20–07:36Z).
  - Phase D: the frozen tooling-unit evidence (frozen-10ee79e2/tooling-unit-10ee79e2.txt) is INVALID acceptance evidence and must be re-run under a slot. The verdict is unchanged (PD-L3 never relied on it). Ordered as run (4) of the 18:17:56Z grant.

## Release log

| Lane | Held | Released | Event |
|---|---|---|---|
| Lane E (SEATS-S1) | until 03:33:02Z | 03:33:02Z | booking-e-review-seats-s1-20261008T033302Z |
| Lane V (G4 S2 e2e) | 03:48Z–04:34Z | 04:34:17Z | public-booking-v-slot-released-20261008T043417Z |
| Lane E (M14 e2e) | 04:50Z–05:11Z | 05:11:57Z | booking-e-slot-released-20261008T051157Z |
| Lane E (G4 S2 e2e) | 05:39Z–06:32:37Z | 06:32:37Z | booking-e-slot-released-20261008T063554Z |
| Lane F (M14-C1) | 06:55Z–07:04Z | 07:04:37Z | ops-m14-c1-slot-released-20261008T070437Z |
| Lane E (M14-C1 reproduction) | 07:20Z–07:36Z | 07:36:38Z | booking-e-slot-released-20261008T073638Z |
| Lane B (Phase D 11.4.13 rehearsal) | 09:40Z–11:58Z | 11:58:33Z | phase-d-slot-released-20261008T115833Z (0 LISTEN; 0 mysqld / mariadbd / php; data kept) |
| Lane B (reduced grant: 10ee79e2 tooling-unit re-run + epd13 baseline) | 18:21Z–19:05:35Z | 19:05:35Z | infant-probe-slot-released-20261008T190542Z (0 php / mysqld / mariadbd; 3481 stopped; data kept). Results: phase-d-toolingunit-inslot-20261008T190542Z FAIL 853/855 (p3-v3 C3); infant-probe-baseline-inslot-20261008T190542Z (111 tables checksum-identical; probe session-check false positive, fixed 8d162ac8) |
| Lane B (targeted p3-v3 re-run, 10ee79e2) | 19:18Z–19:26:41Z | 19:26:41Z | phase-d-slot-released-20261008T192643Z (0 php / mysqld / mariadbd listeners; data kept). Result: phase-d-p3v3-rerun-20261008T192643Z 150/150 × 2; C3 = test-timing defect (fixed sleep 2) |
| Lane B (PD-C5 Phase 3 test runs R1–R4) | 19:48Z–20:00:49Z | 20:00:49Z | phase3-test-c3-slot-released-20261008T200103Z (0 listeners, 0 php processes; data kept; SHA256SUMS 0652877b) |
| Lane C (T1-CAP-INF e2e at 57c340f8, 11.4.13) | 20:44Z–21:00Z | ~21:00Z | t1-cap-inf-slot-released-20261008T210130Z (3419 / 8429 stopped; 0 listeners; data kept). Results: t1-cap-inf-e2e-results-20261008T210100Z (legacy / upgrade / A3 / SEATS PASS; T1 chains fail on a stale harness = E2E-HARNESS-1) |
| Lane F (M13 e2e, em13b) | ~17:51Z–18:14Z | 18:14:30Z | ops-m13-slot-released-20261008T181430Z (3424 / 8434: 0 listeners; machine-wide php / mysqld / mariadbd: 0; data kept). e2e result: separate event, not yet posted |

**Grant record, 2026-10-08T07:17:48Z.** The slot was granted to Lane E for an optional C1 reproduction.
- Reason: no queued lane had posted a request. Lane B (#1) has not requested, and Lane C (#2) depends on M13.
- If Lane B posts phase-d-slot-request-* while Lane E holds the slot, Lane B is next.

## Concurrency observation (open)

- **What was reported.** Lane F (ops-m14-c1-slot-released-20261008T070437Z) reports that local ports 3416 / 3417 / 3471 / 8426 / 8427 / 8471 are LISTENING, owned by other lanes, with no slot grant.
- **Likely owners** (Lane B inventory, UNVERIFIED): eseats4 (Lane C) and esec1 (SEC-1); 3471 / 8471 UNKNOWN.
- **Action.** A read-only identification is ordered to Lane B (trig_01YBd3KNETq9wPSqYEAt6BKt). Only an owning lane may stop its own server, after confirming it idle.
- **Evidence validity.** No evidence from these processes is used for any acceptance.

## Concurrency observation — identified (2026-10-08T07:41:38Z)

machine-listening-servers-20261008T072228Z (Lane B, read-only): all 6 listeners are IDLE (60 s sample: CPU ≤ 0.016 s, 0 connections) and bound to 127.0.0.1 only.

| Runtime | Ports / PIDs | Started | Owner (inferred) |
|---|---|---|---|
| D:\eseats3 | 3416 / 8426 (PIDs 14396 / 17756) | 2026-10-07T23:35Z | Lane C |
| D:\eseats4 | 3417 / 8427 (PIDs 15000 / 5356) | 2026-10-08T01:44Z | Lane C |
| D:\esec1 | 3471 / 8471 (PIDs 4720 / 25628) | 2026-10-08T02:00Z | SEC-1 |

- **Timing.** All three started before the concurrency rule took effect (about 03:25Z), so starting them did not breach the rule. Leaving them running did not comply with it.
- **Stop orders** (owner-lane, process stop only, data kept), created 2026-10-08T07:41:11Z, run_once 07:44:00Z:
  - Lane C: trig_01VjVJxeJ9mVYPdW9rmWceNZ;
  - SEC-1: trig_01ALuDxxQNYFT4e2YovZE8xQ.

## Concurrency observation — RESOLVED (2026-10-08T08:06:43Z)

All three runtimes were confirmed idle, and only their processes were stopped. Every port is now NOT LISTENING, and no data was deleted, moved or modified.

| Runtime | Stopped by | Event | Ports | Shutdown |
|---|---|---|---|---|
| D:\eseats3 | Lane C, 07:45Z | booking-c-servers-stopped-20261008T074541Z | 3416 / 8426 | clean InnoDB |
| D:\eseats4 | Lane C, 07:45Z | booking-c-servers-stopped-20261008T074541Z | 3417 / 8427 | clean InnoDB |
| D:\esec1 | SEC-1, 07:45Z | sec1-servers-stopped-20261008T074531Z | 3471 / 8471 | clean InnoDB |

**Slot state.** The single slot is FREE, and no other local test server is running (REPORTED by the lanes).

**Grant record, 2026-10-08T09:37:13Z.** Granted to Lane B, the queue head. Request posted at 09:18:00Z; the slot had been free since 07:36:38Z.

**Release + grant record, 2026-10-08T21:32:00Z.**
- Lane B RELEASED at 21:28:34Z (infant-probe-slot-released-20261008T212900Z): held 21:12:53Z–21:28:34Z, within the 45-min hold; one mariadbd 11.4.13 shut down cleanly; 0 listeners; D:/eprobe57 kept.
- GRANTED to Lane C, queue head (request posted 21:17:33Z): trig_011GrodXg5ziA4TGCWCgH178, run_once 21:33:00Z.

**Release record, 2026-10-08T22:02:00Z.** Lane C RELEASED; held 21:33Z–21:57Z, within the ~22:20Z grant. Stop proof at 21:56:43Z: clean MariaDB shutdown, php -S stopped, 0 listeners and 0 server processes. D:/ecapinf2 and D:/ecapinf kept. The slot is FREE. Queue head (Lane V, G4 e2e) is granted after Lane E's delta review. Nobody else holds or has requested the slot.

**Grant record, 2026-10-08T22:12:00Z.** Granted to Lane V (the queue head) after Lane E's delta review booking-e-review-g4-s2-capinf3-20261008T221030Z (REVIEW_GO_CONDITIONAL; G4-C1 remaining). The slot had been free since 21:56:43Z.

**Grant re-issue, 2026-10-08T22:20:00Z.** The 22:12Z grant was replaced before it fired, twice, to add the owner's infant-seat case and Lane E's missing e2e coverage. The active grant is trig_01VSETsibQdGHxEFyvgufRxF. The slot is reserved for Lane V. No server may start before Lane V's Step-B preflight.

**Failed-run record, 2026-10-08T23:00:00Z.** The G4 e2e under trig_01VSETsibQdGHxEFyvgufRxF ran without its required start / results / release events. Owner correction: the run FAILED and is preserved; G4-C1 is OPEN. No new grant until Lane E has classified the failures and a separate test-only harness successor is frozen. A rerun needs a new explicit exclusive grant.

**Queue note, 2026-10-08T23:47:00Z.** Owner-authorized G4-C1 local test-only successor (OWNER-AUTHORIZATION-G4-C1-TEST-SUCCESSOR-v1). Lane V builds and freezes it WITHOUT a server. A NEW exclusive grant to Lane V is issued ONLY after Lane E's review passes. That grant requires records of preflight, grant ID, product + harness SHAs, start, every suite result + exit code, shutdown and slot release. No grant is open now.

**Grant record, 2026-10-09T00:20:00Z.** Granted to Lane V after Lane E's harness review REVIEW_GO_CONDITIONAL. The previous failed-run grant trig_01VSETsibQdGHxEFyvgufRxF stays historical; its release record is ABSENT. Current process checks show 0 servers (Codex, Lane E).

**Release record, 2026-10-09T00:51:00Z.** Lane V released the slot within its window, with lane execution records (lane record D:/g4s2-ev/eg4c2-lane-record.txt, sha256 7cdb3d65). The slot is FREE. No queued request (Lane F M13 waits on owner decisions).

**Slot state, 2026-10-09T01:45:00Z.** The slot is FREE. Expected next request: the ENTRY-ZERO e2e (Lane C, 5fa494bb, EZ-R1 BLOCKING). The grant is issued ONLY after Lane C freezes a test-only harness (trig_01T49YJ37w5RHifxAWKe5YpC) and Lane E reviews it. No grant is open now. The old queue rows #1 / #2 (M13-CAP-INF, M04 / M13) remain dependent on Lane F's M13 successor.

**Queue refresh, 2026-10-09T02:12:00Z.** Slot FREE.
1. **Lane C — ENTRY-ZERO e2e.** Product 5fa494bb, harness ba581f7d. Estimate about 35 min (request 45), MariaDB 11.4.13. Ready only after Lane E's harness review is posted. No grant yet.
2. **Lane F — M13 e2e (M13L-C6).** On the M13 addendum successor, once it and the Lane C evidence provider have been reviewed by Lane E. No request yet.

The rows dated 2026-10-08 are superseded by this list.

**Queue note, 2026-10-09T02:19:00Z.** Owner directive OWNER-RECONCILE-CODEX-STOP. The ENTRY-ZERO e2e (#1) is DEFERRED: ENTRY-ZERO 5fa494bb may be superseded by the joint Lane C / Lane F evidence-provider successor. No grant is issued until that successor is frozen and reviewed by Lane E, and the harness is confirmed or rebased. M13 e2e (#2) is unchanged. The slot is FREE.

**Queue note, 2026-10-09T12:27:00Z.** The slot is FREE; no grant is open. New queue item:
1. **Lane B — D-REG D-3 e2e (c23d25ce) + rollback-tool clone cases C1-C8 (2f503db4)**, including the MB-4 and RT-3 rehearsals, on a local MariaDB 11.4.13 clone. Neither depends on Lane C.
   - Lane B is ordered (trig_013LtwWDEFhv4t6q1pMfHR7S) to freeze the harness and post a slot request. NO server start.
   - The grant is issued ONLY after Lane E reviews that harness.
   - Required run records: start event, every suite result + exit code, shutdown proof, release event. A run without them is INVALID.

The ENTRY-ZERO e2e stays DEFERRED. The M13 / cross-component e2e waits for U2p and the Lane C successors.

**Queue note, 2026-10-09T13:30:00Z.** Lane E's harness review booking-e-review-dreg-clone-harness-20261009T130357Z found **HC-1 (MED, blocks the grant)**: the rollback tool's 'wp plugin list' forces an update check, which writes an options transient and makes an outbound HTTPS request. The slot is NOT granted.
- Lane B (trig_01TecFrMRFfXFu87MTZQq24k) fixes the tool (new commit on 2f503db4) and the harness H-1..H-6, then re-requests (v2).
- The grant follows Lane E's delta review. A local rehearsal does not resolve DREG-RB-1 and authorizes nothing on Production.
- Slot FREE.

**Queue note, 2026-10-09T13:35:00Z.** Slot FREE; no grant. Queue:
1. **Lane B** — D-REG D-3 + rollback C1-C8: waits for the HC-1 tool fix, harness v2 and Lane E's delta review.
2. **Lane C** — S-T1 runtime e2e (ST1-3, product 41591feb): harness ordered (trig_01Kci5FmyPCkgffQTzSm3hKn); waits for the harness freeze and Lane E's review.

The first item to pass review gets the exclusive grant; the other waits for its release. A local rehearsal resolves no owner question and authorizes nothing on Production.

**Grant record, 2026-10-09T14:25:00Z.** Exclusive slot GRANTED to **Lane C**, the S-T1 runtime e2e (ST1-3): grant **trig_01FWXmf7XXHsMoFu8HC9Q9wd**, fires 14:30Z, hold 45 min (end ~15:15Z).
- **Product:** 41591feb. **Harness:** bd959e12 plus ONE test-only commit folding Lane E's E-2 (guard canary) / E-1 (REQUEST_ONLY assert), frozen before any server starts.
- **Runtime:** new D:/est1; 127.0.0.1:3424 / 8434; MariaDB 11.4.13; synthetic data only.
- **Basis:** Lane E booking-e-review-t1-st1-e2e-harness-20261009T140544Z = GO_CONDITIONAL.
- **Required records:** start, per-step rc, SUMS, shutdown proof, release; a run without them is INVALID.
- An earlier placeholder trigger, trig_01DdSPh2ogrfyv4LVKzdPeuc, was DISABLED before firing and is NOT a grant.
- **Next in queue:** Lane B D-REG D-3 + rollback C1-C8 v2 (tool c3911e31, harness e766ff7f). It is granted only after Lane C's release AND Lane E's delta review (trig_018624dfiRpztpD6khDsqtgL) passes.
- A local rehearsal resolves no owner question and authorizes nothing on Production.

**Extension record, 2026-10-09T15:08:00Z.** Lane C's grant trig_01FWXmf7XXHsMoFu8HC9Q9wd is EXTENDED to 15:45Z (request slot-extension-request-t1-st1-e2e-20261009T145528Z, posted before the 15:15Z hold end). Reason: slower machine — build 6 min, upgrade 12 min. Approval trig_015TVmP16sph6AnhFRASjGUa.
- **Progress reported:** init-db / build / seed / legacy e2e / pre / upgrade all rc 0 (1495 runtime files checked, 0 mismatches). The 10 e2e suites remain.
- **Next:** Lane B. Lane E booking-e-review-rollback-hc1-dreg-harness-v2-20261009T150354Z = **GO** (HC-1 CLOSED for the update-check path only). The grant follows Lane C's release plus a D: free-space check (2.5 GB at 14:34Z).

**Release record, 2026-10-09T15:11:23Z.** Lane C RELEASED grant trig_01FWXmf7XXHsMoFu8HC9Q9wd (t1-st1-e2e-slot-released-20261009T151123Z).
- STOP 15:10:34Z, inside the original 15:15Z hold; the 15:45Z extension was not used.
- Afterwards: 0 php / mysqld / mariadbd processes; 0 listeners on 3424 / 8434.
- Run records complete: START, per-step rc, SUMS d9616042 (181 entries), STOP, release.
- Residue kept: D:/est1 and the evidence dir.

**Grant record, 2026-10-09T15:22:31Z.** Exclusive slot GRANTED to **Lane B**: grant **trig_01EXfxvMGpSYiVUhWg4wmSHz**, fires 15:24Z.
- **Run:** D-REG D-3 + rollback C1-C8 v2 — tool c3911e31, harness e766ff7f, D-REG c23d25ce.
- **Hold:** 90 min from PREFLIGHT.
- **Basis:** Lane C's release above, plus Lane E booking-e-review-rollback-hc1-dreg-harness-v2-20261009T150354Z = GO.
- **Required:** the 5 run records; D: free checked at preflight, with NO deletion to make room. V2-1 runtime-only guard if no frozen file changes, otherwise "no outbound proof" recorded.
- **While Lane B holds the slot:** no other lane runs a server. Lane C's harness v3 is serverless prepare-only, and Lane E's reviews are static only.
- **Next in queue:** none granted. A ST1-3 rerun (if Lane E requires one) queues behind this grant.
- A local rehearsal resolves no owner question and authorizes nothing on Production.

**Status note, 2026-10-09T15:52Z.** Grant trig_01EXfxvMGpSYiVUhWg4wmSHz (Lane B): **NO start, results or release event posted.** The lane's session summary reports the clone "halted before tests".
- The slot is treated as HELD and the run as UNRECORDED until Lane B posts its records and a release event (order trig_01YKgcqNUsPM8mYZNjHzCvBd).
- No rerun, new runtime path or deletion is authorized.
- **Queue after release:**
  1. S-T1 ST1-3 rerun (harness v3 freeze + Lane E delta GO required);
  2. Lane B D-REG rerun (after Lane E reviews the halted run).

**Release record (CORRECTED), 2026-10-09T16:16Z.** Grant trig_01EXfxvMGpSYiVUhWg4wmSHz (Lane B) was RELEASED at 15:38:09Z (dreg-d3-clone-slot-release-20261009T153809Z, non-standard `ts` layout) and restated at 15:58:22Z (dreg-clone-slot-released-20261009T155822Z).
- The 15:52Z status note ("no start / release event") was a controller query error.
- **Run:** HALTED at step 3, INVALID (operator defect: missing tests/e2e siblings). The chain never started.
- **Shutdown:** mysqld stopped at 15:37:12Z; 0 processes and 0 listeners at 15:58:14Z.
- D:/edreg (partial build) is kept.
- **Slot: FREE.**
- **Queue:**
  1. ST1-3 rerun (v3 freeze + Lane E delta GO);
  2. Lane B D-REG rerun (Lane E halted-run review trig_01RqbgBEsSHHe8ftxNGDsw6Y; runtime path to be decided).

**Rule record, 2026-10-09T17:40Z (owner correction).**
- The slot is exclusive. A FREE slot authorizes nothing. Every runtime needs PRECHECK → an explicit fresh exclusive grant → run → release.
- **D:** MEASURED_FREE_SPACE ≈ 1.55 GB (17:16Z), NOT classified as sufficient.
- SPACE_PRECHECK = PASS / FAIL is required before each disk-consuming run. No deletion, cleaning or pruning.
- **Queue:**
  1. ST1-3 rerun (Lane C), after Lane E's explicit GO on 11e29222;
  2. D-REG rerun (Lane B);
  3. PD-C5-1 (Lane B).
- Lane F's matrix is serverless and does not use the slot.

**Grant record, 2026-10-09T18:01:23Z.** FRESH EXCLUSIVE slot GRANTED to **Lane C**: grant **trig_01JYdtEs3CBiHumjicYqsapq** (fires 18:05Z; dashboard ctl-order-lane-c-20261009T180300Z).
- **Grant:** LANE = C, PURPOSE = ST1-3 rerun, PRODUCT = 41591feb, HARNESS = 11e29222 (exact), START = PREFLIGHT (not before 18:05Z), EXCLUSIVE = YES, HOLD = 50 min.
- **Runtime:** NEW D:/est1b; 127.0.0.1:3424 / 8434.
- **Basis:**
  - HARNESS_V3_REVIEW = SATISFIED_BY_CODEX (GO_CONDITIONAL_FOR_TOOLING_TESTS; guard scope = WP HTTP paths only).
  - **SPACE_PRECHECK = PASS** (lane-c-precheck-20261009T175248Z): D: 1,664,307,200 bytes free at 17:52:24Z vs 1,073,741,824 required (max(1 GiB, 2 × 386,102,272 run-1 footprint)); 0 processes; 0 listeners; est1b absent.
- **In-run:** abort if D: < 1 GiB at PREFLIGHT. The 5 records are required.
- **After:** release, then freeze the evidence, then independent review. **No deletion.**
- **Forecast (not a precheck):** after this run (~386 MB), D: ≈ 1.28 GB remains. The D-REG rerun's own SPACE_PRECHECK will apply the same rule to its estimate (≤ 0.7 GB per Lane B) and may FAIL. That would need an owner decision; no deletion is authorized.

**Run record, 2026-10-09T18:06:58Z.** Grant trig_01JYdtEs3CBiHumjicYqsapq is RUNNING (t1-st1-e2e-start-20261009T180658Z).
- The in-run PREFLIGHT PASSED. D: free was 7,025,602,560 bytes, up from 1,664,307,200 at 17:52:24Z: an UNEXPLAINED external change, and not by Lane C. The owner is asked to confirm its source.
- **Hold until 18:56:58Z.**
- The Lane C remote session has been disconnected since 18:09:30Z. Records and release are pending.

**Release record, 2026-10-09T18:49:21Z.** Grant trig_01JYdtEs3CBiHumjicYqsapq (Lane C) is **CONSUMED: ABORTED AT LAUNCH**. The harness worktree had been removed by an unknown actor before launch. The runner was not invoked, so there is **no run and no runtime evidence**. Released before the hold end: 0 processes; 0 listeners; est1b absent.

**RUNTIME HOLD, 2026-10-09T19:02Z.** Slot = FREE_UNGRANTED, but **no runtime grant will be issued** until the owner identifies the worktree-removal actor and confirms it has stopped (§128).
- **Queue, unchanged:**
  1. ST1-3 rerun (Lane C; it needs a NEW worktree of 11e29222 under a new order);
  2. D-REG rerun (Lane B);
  3. PD-C5-1.
- **D: free 14.85 GB at 18:49Z.** The cause is unexplained, so it is not counted as a planning basis.
