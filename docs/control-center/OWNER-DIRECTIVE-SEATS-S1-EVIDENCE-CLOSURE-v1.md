# OWNER EXECUTION DIRECTIVE — SEATS-S1 EVIDENCE CLOSURE

- Received 2026-10-08, approximately 2026-10-08T02:09Z (receipt time REPORTED_NOT_VERIFIED).
- The verbatim text follows; the "=====" separator lines are omitted.
- No Production authorization.

```
OWNER EXECUTION DIRECTIVE — SEATS-S1 EVIDENCE CLOSURE

Current known local evidence:
SEATS-S1 implementation commit exists:
ad3eab6c
This proves implementation exists.
It does NOT yet prove:
- accepted freeze;
- complete S1 test evidence;
- R7 closure;
- R12 closure;
- independent REVIEW_GO;
- Travel OS acceptance.

1. LANE C — COMPLETE SEATS-S1 EVIDENCE
Lane C must now finish the SAME candidate only.
Do not add unrelated scope.
Produce:
SEATS-S1-FROZEN
with:
- full commit SHA;
- clean working tree proof;
- exact changed-file list;
- per-file hashes;
- complete test results run against that exact SHA;
- full regression result;
- e2e result;
- order #457 unchanged proof;
- explicit R7 closure proof;
- explicit R12 closure proof;
- updated SEATS-PACK for S1 itself;
- contracts / pins updated for the exact candidate;
- no Production changes.
R7:
array / malformed typed-seat input must be rejected INVALID,
never normalized to zero.
R12:
TYPED_DRIVER_SEAT_PROJECTION must be explicitly carried as a hard
launch gate in the pack / contract.
Do not reuse test results from the previous seats candidate.
Then FREEZE and STOP.

2. LANE E — REVIEW THE SAME FROZEN SHA
Lane E must independently review exactly the frozen SEATS-S1 SHA.
Do not review:
- the old e5deb884 candidate;
- a moving working tree;
- stale SEATS-PACK evidence.
Minimum review:
- reproduce S1 tests;
- verify R7;
- verify R12;
- verify SEATS-OQ-1 = B;
- verify no generic legacy seat charge;
- verify typed pricing only;
- verify no-seat pricing unchanged;
- verify order #457 unchanged;
- verify typed persistence;
- verify Infant Seat physical-seat consumption;
- verify driver typed projection remains an explicit launch gate.
Return exactly:
REVIEW_GO
or
REVIEW_GO_CONDITIONAL
or
REVIEW_STOP

3. PHASE D
Lane B may continue preparation in parallel.
But Phase D must NOT:
- final-pin seats;
- freeze;
- claim final compatibility acceptance
until SEATS-S1 receives independent REVIEW_GO.
Final Phase D seat reference must be the accepted SEATS-S1 SHA.
Also ensure final MariaDB compatibility evidence targets Production:
MariaDB 11.4.13
not 11.4.12.

4. M14
Continue M14 in parallel.
Existing branch / commits prove branch preparation only.
Require normal implementation evidence before acceptance:
- schema / migrations;
- application behavior;
- tests;
- audit behavior;
- request-only treatment for UNKNOWN physical capacities;
- no Production change.
Do not block seats on M14.

5. INFANT POLICY
Keep this separate from SEATS-S1.
No seat candidate approval may be interpreted as infant transport approval.
Until INFANT-RESTRAINT-1 is closed:
unresolved infant cases must remain fail-closed.
If Owner selects C:
INFANT-RESTRAINT-1 = C
then any infant booking is REQUEST_ONLY and must not become confirmed or
dispatchable through either automation or manual bypass until the required
trip/vehicle conditions are verified.
Implement this in a separate successor, not inside the current S1 freeze.

6. SSH
If direct Owner authorization has not yet been received in the SEC-1 lane:
status remains:
ORDER_RECEIVED
EXECUTION_NOT_STARTED
WAITING_DIRECT_OWNER_GO
Do not report SSH-CHECK as running.

7. NEXT GATE
Immediate gate:
SEATS-S1 evidence complete
→ FREEZE
→ Lane E independent review
→ REVIEW_GO
Only then:
Phase D final pin / freeze / review.

No Production authorization.
```

## Controller execution record

| Order | Content | ORDER_SENT_AT | Trigger | Delivery (run_once) |
|---|---|---|---|---|
| Lane C | SEATS-S1 evidence closure on the same candidate → event booking-seats-s1-frozen-<UTC> | 2026-10-08T02:10:51Z | trig_01WvAZRn7YwGmsASCSYnyFnT | 2026-10-08T02:13:00Z |
| Lane B | Phase D: no final pin / freeze / acceptance before SEATS-S1 REVIEW_GO; MariaDB target 11.4.13 (supersedes the controller's 11.4.12 acceptance of 2026-10-08T01:41Z); stop idle closed-unit runtime servers only (no deletion); machine-capacity report | 2026-10-08T02:10:51Z | trig_01L8HSyTQ9Jz2k4t5H2aMNnV | 2026-10-08T02:13:00Z |
| Lane F | M14 acceptance evidence requirements | 2026-10-08T02:10:52Z | trig_0136aJS6iiXV3XKnkLwv6nA6 | 2026-10-08T02:14:00Z |
| Lane E | Review exactly the frozen SEATS-S1 SHA, with the owner's minimum review list, returning REVIEW_GO / REVIEW_GO_CONDITIONAL / REVIEW_STOP | not yet sent | — | Sent by the controller when booking-seats-s1-frozen-* exists |

- ad3eab6c is the owner-reported implementation commit. Its evidence label is REPORTED_NOT_VERIFIED; the controller has no direct
  view of the local repository.
- Machine-capacity blocker: release-phase-d-blocker-20261008T020755Z.
  - Lane B's A3 clone rehearsal was INVALID because the machine ran out of memory.
  - D: is 97% full.
  - Runtime servers of closed units may be stopped; no data is deleted. Any deletion is an owner decision.
