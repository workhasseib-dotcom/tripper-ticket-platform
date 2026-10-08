# TEST-SERVER SLOT QUEUE (GLOBAL LOCAL CONCURRENCY = 1) — updated 2026-10-08T07:17:48Z

- **Rule.** One local test-server runtime at a time, on the lane machine.
  - A grant is a controller trigger order. A release is a lane event.
  - Runs made without a grant are INVALID as acceptance evidence (owner §10).

## Holder

| Holder | Task | Granted | Release state |
|---|---|---|---|
| Lane E | Optional independent reproduction for the M14-C1 closure; Lane E may decline and release at once | trig_019R2Ao5R7nnHS2eJgYgbieU, created 2026-10-08T07:17:26Z, run_once 07:20:00Z (SCHEDULED) | NOT RELEASED |

## Queue (in order)

| # | Lane | Task | Request evidence | Readiness |
|---|---|---|---|---|
| 1 | Lane B | Phase D lineage e2e + clone rehearsal on MariaDB 11.4.13 | none yet | NOT READY: download pending the lane-local confirmation (see G02) |
| 2 | Lane C | M04 / M13 typed handoff e2e (G06) | none yet | depends on M13 |
| 3 | Lane F | M13 e2e | none yet | M13 build not started |

**Grant record, 2026-10-08T06:51:32Z.** The slot was granted to Lane F, queue #1 as published. No reorder: Lane B had posted no phase-d-slot-request.

**Priority note (earlier).** No priority change for Phase D was recorded.
- Lane F asked first, and its run is short (about 20–25 min).
- Lane B cannot use the slot until MariaDB 11.4.13 is downloaded and verified.
- If Lane B posts phase-d-slot-request-* before Lane F's grant fires, the controller will record any reorder explicitly here, with its reason.

## Release log

| Lane | Held | Released | Event |
|---|---|---|---|
| Lane E (SEATS-S1) | until 03:33:02Z | 03:33:02Z | booking-e-review-seats-s1-20261008T033302Z |
| Lane V (G4 S2 e2e) | 03:48Z–04:34Z | 04:34:17Z | public-booking-v-slot-released-20261008T043417Z |
| Lane E (M14 e2e) | 04:50Z–05:11Z | 05:11:57Z | booking-e-slot-released-20261008T051157Z |
| Lane E (G4 S2 e2e) | 05:39Z–06:32:37Z | 06:32:37Z | booking-e-slot-released-20261008T063554Z |
| Lane F (M14-C1) | 06:55Z–07:04Z | 07:04:37Z | ops-m14-c1-slot-released-20261008T070437Z |

**Grant record, 2026-10-08T07:17:48Z.** The slot was granted to Lane E for an optional C1 reproduction.
- Reason: no queued lane had posted a request. Lane B (#1) has not requested, and Lane C (#2) depends on M13.
- If Lane B posts phase-d-slot-request-* while Lane E holds the slot, Lane B is next.

## Concurrency observation (open)

- **What was reported.** Lane F (ops-m14-c1-slot-released-20261008T070437Z) reports that local ports 3416 / 3417 / 3471 / 8426 / 8427 / 8471 are LISTENING, owned by other lanes, with no slot grant.
- **Likely owners** (Lane B inventory, UNVERIFIED): eseats4 (Lane C) and esec1 (SEC-1); 3471 / 8471 UNKNOWN.
- **Action.** A read-only identification is ordered to Lane B (trig_01YBd3KNETq9wPSqYEAt6BKt). Only an owning lane may stop its own server, after confirming it idle.
- **Evidence validity.** No evidence from these processes is used for any acceptance.
