# TEST-SERVER SLOT QUEUE (GLOBAL LOCAL CONCURRENCY = 1) — updated 2026-10-08T18:09:50Z

- **Rule.** One local test-server runtime at a time, on the lane machine.
  - A grant is a controller trigger order. A release is a lane event.
  - Runs made without a grant are INVALID as acceptance evidence (owner §10).

## Holder

| Holder | Task | Granted | Release state |
|---|---|---|---|
| Lane F | M13 e2e on a fresh runtime D:/em13 (MariaDB 3423 / web 8433), SEATS recipe on 98068128 + M14 / M13 overlay, then e2e-m13 (est. 50–70 min) | trig_01PcrfWf35SZm5oHd2EvqtaR, created 17:11:32Z, run_once 17:14:00Z (SCHEDULED); request ops-m13-slot-request-20261008T170945Z | NOT RELEASED |

**Overrun note (RESOLVED at 11:58:33Z: result + release posted), 2026-10-08T11:26:06Z.** Lane B is past its 60–90 min estimate: about 108 min since the 09:40:00Z run_once.
- **Evidence:** Lane B's session is RUNNING (updated 11:21:43Z). No ack, result or release event has been posted since the grant. LANE_RECEIVED is NOT VERIFIED.
- **Context size:** unchanged at 372,065 since 10:08Z. Cause UNKNOWN: one long-running command or a stall.
- **Controller action:** none. The slot is NOT revoked and NOT reassigned. No other lane is granted while Lane B holds it.
- **Phase D:** not frozen, not accepted.

## Queue (in order)

| # | Lane | Task | Request evidence | Readiness |
|---|---|---|---|---|
| 1 | Lane C | M04 / M13 typed handoff e2e (G06) | none yet | depends on M13 |
| 2 | Lane F | M13 e2e | none yet | M13 build not started |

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

**OUT-OF-SLOT DISCLOSURE (Lane B, infant-probe-slot-request-20261008T180100Z).** tooling-unit ran with a local php -S fixture WITHOUT a slot grant:
- ~04:40–05:09Z, overlapping Lane E's granted M14 e2e (04:50–05:11Z);
- ~12:33–13:00Z (Phase D freeze; the slot was free but not granted).
Per owner §10 both runs are INVALID as acceptance evidence and are kept as diagnostic history. Required re-runs come under the next Lane B grant.
- Lane E PD-L3 had already marked tooling-unit REPORTED_NOT_VERIFIED.
- The impact on the M14 e2e is being assessed by Lane E (trig_01TsEQmLsbTFSqujBxm9Jzrr, part B).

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
