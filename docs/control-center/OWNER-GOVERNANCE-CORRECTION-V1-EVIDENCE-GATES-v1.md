# OWNER GOVERNANCE CORRECTION — V1 CRITICAL PATH EVIDENCE + LAUNCH GATES

- Received: 2026-10-08, approximately 2026-10-08T01:54Z. Exact receipt time is REPORTED_NOT_VERIFIED; the controller saw it in the
  turn that began after 2026-10-08T01:52:12Z.
- Recorded by the controller (Travel OS). The verbatim text follows; the "=====" separator lines are omitted.
- No Production authorization is granted.

```
OWNER GOVERNANCE CORRECTION — V1 CRITICAL PATH EVIDENCE + LAUNCH GATES

The current V1 control structure is useful, but reporting must distinguish
REPORTED state from VERIFIED state.

Do not treat a lane/controller statement as execution proof by itself.

1. EVIDENCE LABELS FOR OPERATIONAL STATUS
For every execution/status claim, use one of:
VERIFIED
REVIEWED
REPORTED_NOT_VERIFIED
PLANNED
BLOCKED
UNKNOWN
Examples requiring evidence:
- directive recorded;
- commit pushed;
- dashboard updated;
- lane started;
- review dispatched;
- Production check started;
- event posted.
A commit id or dashboard version is a reference, not by itself proof that
the full claimed action occurred.
Where direct evidence is unavailable, say:
REPORTED_NOT_VERIFIED
Do not overstate.

2. TIMESTAMPS
Every operational timestamp must include the full date and UTC time.
Example:
2026-10-08T01:44:00Z
Do not report only "01:44Z" in authoritative control records.
Differentiate:
ORDER_SENT_AT
WORK_STARTED_AT
EVENT_POSTED_AT
so dispatch time is not confused with execution start.

3. SEATS STATUS
SEATS candidate e5deb884 is NOT accepted.
Authoritative state:
REVIEW_GO_CONDITIONAL
12 / 14 required checks passed.
Failed checks:
SEATS-R7:
array/malformed seat input was normalized to zero instead of rejected.
SEATS-R12:
TYPED_DRIVER_SEAT_PROJECTION launch-gate identifier was missing from the pack.
SEATS-S1 must close both findings.
Only after:
SEATS-S1 FREEZE
→ independent Lane E re-review
→ REVIEW_GO
may Phase D use its final seat SHA.
Do not final-pin e5deb884.

4. DECISION IDENTIFIERS
Never refer to a decision merely as:
Option A
Option B
Option C
where more than one open decision exists.
Always use:
SEATS-OQ-1 = B
or:
INFANT-RESTRAINT-1 = <decision>
SEATS-OQ-1 and INFANT-RESTRAINT-1 are completely separate decisions.
Closing one must never imply closing the other.

5. PHASE D GATE VS LAUNCH GATES
Create one authoritative gate matrix.
At minimum:
GATE: SEATS-S1 ACCEPTED
Blocks:
PHASE D FINAL PIN
GATE: PHASE D ACCEPTED
Blocks:
W-RUNTIME
GATE: SSH / PRODUCTION ACCESS AVAILABLE
Blocks:
Production validation/windows including W-RUNTIME execution
GATE: M04 TYPED DRIVER SEAT PROJECTION
Blocks:
Public Booking / Transfer Booking ON when typed seats are offered
GATE: M13 TRACEABLE OPS DISPATCH
Blocks:
Launch Wave 1 Public ON under the current "Ops end-to-end" definition
GATE: M14 MINIMUM OPERATIONAL REGISTERS
Blocks:
traceable driver/vehicle assignment and therefore Wave 1 Public ON
GATE: PUBLIC FORM / G4 BEHAVIORAL ACCEPTANCE
Blocks:
G4 SHADOW and Public Booking ON
GATE: B2 VERIFIED VEHICLE CONFIG
Blocks:
automatic booking for affected categories where capacity evidence is missing
GATE: F03 PRIVILEGED 2FA
Blocks:
Public ON
GATE: F14 VULNERABILITY / VERSION REVIEW
Blocks:
Public ON
GATE: PAY-W1
Blocks:
final Wave 1 payment/collection behavior
GATE: INFANT-RESTRAINT-1
Blocks:
automatic handling of infant bookings
The board must clearly show:
BLOCKS PHASE D
BLOCKS W-RUNTIME
BLOCKS W-RATES
BLOCKS G4 SHADOW
BLOCKS PUBLIC ON
Do not compress all of these into one critical-path line.

6. INFANT INTERIM SAFETY
Until INFANT-RESTRAINT-1 is explicitly closed:
do NOT interpret accepted Typed Seats as approval of infant transport policy.
Preserve the safest existing fail-closed behavior.
If current behavior already sends infant bookings to REQUEST_ONLY,
preserve that behavior.
If it does not, flag this as a Public ON blocker.
No manual operational workflow may silently convert an unresolved infant
case into an automatically approved service.
Do not modify SEATS-S1 for this policy unless a separate successor is ordered.

7. SSH / F14 STATUS
Correct the earlier state.
If SEC-1 has received the order but still requires direct Owner GO:
status must be:
ORDER_RECEIVED
EXECUTION_NOT_STARTED
WAITING_DIRECT_OWNER_GO
not:
RUNNING
The lane-specific direct-GO requirement must be cited in its own evidence.
No agent may provide Owner GO on the Owner's behalf.

8. NEW REMOTE SESSIONS
New local sessions for M13 and Public Form / G4 are an acceleration mechanism,
not an absolute technical dependency.
Report:
EXTRA_WRITER_CAPACITY_WOULD_ACCELERATE
not:
BLOCKED
unless no safe reassignment path exists.
Fallback sequencing remains allowed:
- Lane F may take M13 after M14;
- Lane B may take form/G4 work after Phase D;
provided scopes do not overlap and frozen-unit rules are preserved.

9. M14 TRACEABILITY
If M14 is reported as started but no plan/status event exists yet:
label:
REPORTED_WORKING / TRACE_EVENT_PENDING
until evidence arrives.
Do not infer either failure or success from the missing event.

10. AUTHORITATIVE OUTPUT FORMAT
Future V1 control updates must contain:
A. VERIFIED NEXT GATE
B. PHASE-D BLOCKERS
C. W-RUNTIME BLOCKERS
D. PUBLIC-ON BLOCKERS
E. RUNNING WORK — with evidence state
F. WAITING OWNER AUTHORIZATION
G. DATA INPUTS REQUIRED
H. TECHNICALLY DELEGATED ITEMS
I. OPTIONAL ACCELERATION ACTIONS
J. PRODUCTION WRITES SINCE LAST UPDATE

Do not call the system launch-ready unless every applicable Public ON gate
is either PASS or explicitly accepted under a documented launch policy.

No Production authorization is granted by this directive.
```

## Controller corrections recorded

1. **SSH.** My 2026-10-08 ~01:52Z lane check said "SEC-1 now running" and implied the SSH check might have started. That was
   OVERSTATED.
   - Evidence: event sec1-f14-lookup-20261008T015236Z, field `ssh_access_check` = "NOT RUN - owner declined the panel navigation and
     has not re-authorized it", and `go` = "owner chat 'GO F14'".
   - Corrected state: SSH = ORDER_RECEIVED, EXECUTION_NOT_STARTED, WAITING_DIRECT_OWNER_GO.
   - F14 = COMPLETE, REPORTED_NOT_VERIFIED; the lane's evidence report has sha256 630dee9a….
2. **Decision identifiers.** From now on, controller records use full decision identifiers (SEATS-OQ-1 = B; INFANT-RESTRAINT-1 =
   OPEN). The unqualified "option B" in earlier chat reports referred only to SEATS-OQ-1.
3. **Timestamps.** From now on, controller records use full ISO-8601 UTC timestamps, with ORDER_SENT_AT / WORK_STARTED_AT /
   EVENT_POSTED_AT kept separate. Earlier short-form stamps in ORCHESTRATION-v3 §1–§45 are left as historical text, not rewritten.
4. **New sessions.** New remote sessions are reported as EXTRA_WRITER_CAPACITY_WOULD_ACCELERATE, not BLOCKED, because safe fallbacks
   exist: Lane F takes M13 after M14; Lane B takes FORM-EQ after Phase D.
