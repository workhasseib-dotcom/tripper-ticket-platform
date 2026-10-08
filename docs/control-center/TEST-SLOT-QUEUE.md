# TEST-SERVER SLOT QUEUE (GLOBAL LOCAL CONCURRENCY = 1) — published 2026-10-08T06:08:42Z

- **Rule.** One local test-server runtime at a time, on the lane machine.
  - A grant is a controller trigger order. A release is a lane event.
  - Runs made without a grant are INVALID as acceptance evidence (owner §10).

## Holder

| Holder | Task | Granted | Release state |
|---|---|---|---|
| Lane E | G4 S2 independent e2e reproduction on 43d0b067 (preview / cart / order totals, seats, luggage, Marsa N / S, fail-closed, infant interim, permit routes) | trig_012hsHZDKRkeq4iy7SDTMQiW, created 2026-10-08T05:36:14Z, run_once 05:39:00Z | NOT RELEASED (no booking-e-slot-released-* since 05:11:57Z) |

## Queue (in order)

| # | Lane | Task | Request evidence | Readiness |
|---|---|---|---|---|
| 1 | Lane F | M14-C1 real-DB mutation run. Tests at b799c719 (tests only); product candidate f1abfd52 unchanged | ops-m14-c1-slot-request-20261008T054240Z | READY (requested) |
| 2 | Lane B | Phase D lineage e2e + clone rehearsal on MariaDB 11.4.13 | none yet | NOT READY: download pending the lane-local confirmation (see G02) |
| 3 | Lane C | M04 / M13 typed handoff e2e (G06) | none yet | depends on M13 |
| 4 | Lane F | M13 e2e | none yet | M13 build not started |

**Priority note.** No priority change for Phase D is recorded now.
- Lane F asked first, and its run is short (about 20–25 min).
- Lane B cannot use the slot until MariaDB 11.4.13 is downloaded and verified.
- If Lane B posts phase-d-slot-request-* before Lane F's grant fires, the controller will record any reorder explicitly here, with its reason.

## Release log

| Lane | Held | Released | Event |
|---|---|---|---|
| Lane E (SEATS-S1) | until 03:33:02Z | 03:33:02Z | booking-e-review-seats-s1-20261008T033302Z |
| Lane V (G4 S2 e2e) | 03:48Z–04:34Z | 04:34:17Z | public-booking-v-slot-released-20261008T043417Z |
| Lane E (M14 e2e) | 04:50Z–05:11Z | 05:11:57Z | booking-e-slot-released-20261008T051157Z |
