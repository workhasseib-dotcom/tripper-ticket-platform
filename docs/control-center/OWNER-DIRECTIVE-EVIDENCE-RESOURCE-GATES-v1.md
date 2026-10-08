# FINAL OWNER DIRECTIVE — EVIDENCE CLOSURE, RESOURCE RECOVERY AND LAUNCH-GATE CONTROL

- Received 2026-10-08, approximately 2026-10-08T02:51:33Z (receipt time REPORTED_NOT_VERIFIED).
- The verbatim text follows. The "=====" separator lines are omitted, and some list items are joined onto single lines (separated by ";" or "→"); the wording is unchanged.
- No Production write, deployment, file deletion or authentication change is authorized.

```
TRAVEL HUB — EVIDENCE CLOSURE, RESOURCE RECOVERY AND LAUNCH-GATE CONTROL
FINAL OWNER DIRECTIVE
Proceed with already-authorized engineering work.
Travel OS / Control Center remains the operational source of truth.
Do not modify frozen candidates.
Do not bypass independent review.
Do not perform Production writes, deployments, authentication changes,
or file deletions under this directive.

1. EXECUTION STATE MUST BE PRECISE
For every controlled action use this lifecycle:
PREPARED → SENT → SCHEDULED → DELIVERED → STARTED → RESULT_POSTED → VERIFIED → ACCEPTED
These states are not interchangeable.
A task scheduled for a future timestamp must never be described as delivered,
started, completed, verified or accepted before evidence exists.
Do not overwrite incorrect historical states.
Record the correction and preserve the prior record.
For every claimed: push, dashboard write, lane dispatch, result event, freeze, review, Production action
provide an accessible evidence reference or authorized tool result.
A commit ID, event ID or dashboard version quoted by the controller is not,
by itself, independent verification.
Use: REPORTED_NOT_VERIFIED when the claim exists but independent evidence has not yet been checked.
Use: UNKNOWN when the fact is genuinely unavailable.

2. SSH — ACCESS AVAILABLE, STABILITY UNRESOLVED
Record SSH as separate states.
CONNECTIVITY: successful connections are supported by probe evidence.
AUTHENTICATION: public-key authentication has succeeded.
SESSION STABILITY: UNRESOLVED / CONDITIONAL.
ROOT CAUSE OF INTERMITTENT FAILURE: UNKNOWN.
Do not call rate limiting proven.
The proposed one-minute spacing between sessions is only: PROVISIONAL_MITIGATION until evidence proves otherwise.
Also distinguish: PASSWORD_AUTH_METHOD_OFFERED from: PASSWORD_LOGIN_SUCCESS
Do not claim password login succeeded merely because the server advertises password authentication.
Each future Production window must perform its bounded approved access precheck and have explicit stop conditions.
No SSH/authentication/security configuration changes are authorized.

3. RESOURCE RECOVERY — INVENTORY BEFORE DELETION
Do not delete anything under this directive.
Produce a reviewable cleanup inventory first.
For every proposed cleanup target provide:
- exact resolved absolute path; - measured size; - associated lane / unit / candidate;
- creation / last-use context where available; - active process dependency; - active test dependency;
- git worktree dependency; - unique code present? YES / NO / UNKNOWN; - uncommitted changes present? YES / NO / UNKNOWN;
- recovery data present? YES / NO / UNKNOWN; - credentials / secrets / config risk? YES / NO / UNKNOWN;
- retained result/evidence location; - integrity evidence for retained result; - reproducibility/recovery method;
- proposed disposition: KEEP / ARCHIVE / DELETE_CANDIDATE
Do NOT treat all of D:\tr as disposable merely because: it is old; it is a rehearsal directory; aggregate size is large; results are said to exist elsewhere.
Preserve: frozen candidates; review evidence; rollback evidence; recovery evidence; active runtimes; required test fixtures; active worktrees.
No wildcard or broad-root deletion proposal is acceptable.

4. MARIADB 11.4.13 — CAPACITY AND PACKAGE PREPARATION
Production authoritative compatibility target: MariaDB 11.4.13
Prepare, without executing an unauthorized installation:
- official download source; - exact package identity/version; - expected checksum; - checksum verification method;
- compressed download size; - extracted size; - expected database size; - temporary-file requirement;
- rehearsal-output requirement; - reasonable working headroom; - total required free-space estimate.
A generic "2 GB free" threshold is not sufficient evidence that the rehearsal can run safely.
At most one test server may be active per authorized task unless explicitly approved otherwise.
Every test server must have an owning lane.
Do not stop another lane's active server.
If Lane B still has a local permission prompt blocking the official MariaDB 11.4.13 download, report:
- exact requested operation; - exact reason approval is required; - whether the approval has already been granted elsewhere.
Do not invent a new approval requirement.
Do not treat preparation as permission to download if the local execution environment still requires direct Owner confirmation.
Final Phase D compatibility acceptance must use MariaDB 11.4.13.
Any 11.4.12 result is preparation/reference evidence only.

5. SEATS-S1 — EXACT CANDIDATE REVIEW
Frozen candidate: 951fad32a178979db932ecd5f79c564e432870fb
Lane E must independently review exactly this candidate.
Verify: implementation ancestry, including ad3eab6c; clean-tree evidence; exact changed-file inventory; hashes of changed files;
candidate-specific unit evidence; candidate-specific regression evidence; candidate-specific e2e evidence; closure of R7; closure of R12;
closure of all other relevant review findings; SEATS-OQ-1 behavior; TYPED_DRIVER_SEAT_PROJECTION remains a hard launch gate;
in-flight/open-cart switch-over condition; corresponding W-RUNTIME runbook treatment.
Do not reuse evidence from e5deb884 as proof of changed behavior.
Return only: REVIEW_GO / REVIEW_GO_CONDITIONAL / REVIEW_STOP with explicit findings and conditions.
Do not alter 951fad32.
Any code correction requires a successor candidate: WRITE → TEST → FREEZE → INDEPENDENT REVIEW
Phase D may prepare in parallel but must not: final-pin seats; freeze its final candidate; claim final compatibility acceptance until SEATS-S1 is accepted.

6. PUBLIC FORM / G4 — BOUNDED CONCLUSION
Record the technical comparison conclusion as:
"T1 in its current state has not demonstrated compliance with the required public acceptance criteria."
Do not state that G4 is the only technically possible architecture unless the evidence actually proves that statement.
G4 is the selected implementation successor for the current Wave-1 path.
G4 must consume authoritative backend contracts.
It must NOT independently implement authoritative rules for: pricing; regions; vehicle category; passenger capacity; luggage; typed seats; Marsa mapping.
The approved commercial/technical capacity model does not replace missing real fleet evidence.
Unknown physical vehicle capacity remains UNKNOWN and follows the approved fail-closed / REQUEST_ONLY behavior.
Required G4 proof includes: public preview total = confirmed/order total; required inputs reach T1/backend correctly; typed seats follow accepted contract;
luggage follows accepted contract; infant behavior follows the separate approved infant policy; Marsa North / South never map to post 74;
missing fleet evidence fails closed where applicable; vehicle-category preview is correct; malformed/missing required inputs are rejected;
EN journey passes; AR/RTL journey passes; errors are understandable; REQUEST_ONLY outcomes are understandable; independent review completed; SHADOW acceptance completed.
Freeze and review G4 against accepted lineage before Public ON.

7. INFANT SAFETY — POLICY AND ENFORCEMENT ARE SEPARATE
INFANT-RESTRAINT-1 remains an Owner decision unless separately and explicitly recorded as closed.
Do not infer infant policy from: typed-seat pricing; SEATS-S1 acceptance; G4 implementation.
Prepare G22 separately from policy activation.
If policy C is explicitly approved later: any booking containing an infant must become REQUEST_ONLY,
and unresolved cases must not become: automatically confirmed; manually confirmed as a bypass; assigned; dispatchable.
Enforcement proof must cover every applicable path: G4 public form; direct T1; API/intake paths; cart; checkout; manual Ops; assignment; dispatch.
G4-only enforcement is insufficient.
Ops asking about infants is supplementary detection only. It is not enforcement.
Keep infant policy/enforcement outside frozen SEATS-S1.

8. M04 / G06 — FUNCTIONAL PROOF REQUIRED
TYPED_DRIVER_SEAT_PROJECTION being named as a hard launch gate does not close G06.
G06 remains open until the accepted typed-seat requirements reach the actual Wave-1 driver handoff.
Required output must preserve the typed breakdown where applicable: Infant Seat; Child Seat; Booster
Do not silently collapse required typed information into an ambiguous total.
If Wave 1 uses manual WhatsApp driver communication, that approved message flow is part of the evidence.
Require: implementation → tests → independent review → acceptance before G06 closes.

9. M14 CONTINUES IN PARALLEL
Continue M14 within its assigned scope.
Branch existence or admin commits alone do not equal completion.
Acceptance evidence must cover the required minimum operational register behavior for: DRIVER / REP; VEHICLE; SUPPLIER / OPERATOR
including where applicable: schema/migrations; create/update/read behavior; audit trail; M13 read/use interface; UNKNOWN physical capacity handling; fail-closed behavior; tests; independent review.
Do not block SEATS-S1 review on M14.

10. SECURITY WORK CONTINUES WITH SCOPE BOUNDARIES
Continue already-authorized preparation for: F01; F03; F14 evidence closure without Production mutation.
F14 must not be described as universal PASS merely because selected component versions showed no known findings.
Use: NO_KNOWN_FINDINGS_IN_CHECKED_SCOPE and preserve UNKNOWN for unchecked launch-relevant components.

11. NEXT EXECUTION ORDER
Continue safe parallel work: A. Resource inventory / deletion proposal; B. SEATS-S1 independent review; C. M14 build/evidence; D. bounded G4 successor work; E. security package preparation
Critical dependency order remains:
SEATS-S1 ACCEPTED → Phase D final seat pin → MariaDB 11.4.13 rehearsal → Phase D freeze → independent Phase D review → authorized W-RUNTIME → authorized W-RATES → remaining launch gates → final preflight → Owner Production GO → Production activation → post-change smoke → LIVE ACCEPTED or rollback/hold
Do not claim PUBLIC ON or LIVE ACCEPTED before its applicable gates pass.

12. WRITER CAPACITY
Do not add additional writer/test sessions merely for speed while disk and machine capacity remain constrained.
Existing lanes may continue within assigned scope.
New writer capacity may be added only after resource evidence shows it can be supported safely without affecting current review/test integrity.

13. RETURN ONE CONTROL REPORT
TRAVEL HUB — EVIDENCE / RESOURCE / GATE CONTROL REPORT (A–O)
If an action is only prepared and not executed, say exactly: Prepared for Travel OS execution.
No Production write is authorized. No deployment is authorized. No file deletion is authorized. No authentication change is authorized. Do not type Owner GO on the Owner's behalf.
```
