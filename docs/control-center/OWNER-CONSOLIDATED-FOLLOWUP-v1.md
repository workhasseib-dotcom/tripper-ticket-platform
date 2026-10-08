# OWNER CONSOLIDATED FOLLOW-UP (current owner directive) — 2026-10-08

- Received ~2026-10-08T03:25:13Z (receipt time REPORTED_NOT_VERIFIED).
- The verbatim text follows; "=====" lines are omitted and list items are joined with ";".
- NOT a Production GO. It does not approve deletion, deployment, authentication changes, the MariaDB download, INFANT-RESTRAINT-1 or PAY-W1.

```
TRAVEL HUB — CONSOLIDATED OWNER FOLLOW-UP 2026-10-08
This is the current Owner directive. Continue already-authorized engineering work.
Immediate priorities remain: 1. Lane E independent verdict on SEATS-S1. 2. Lane B resource / disk inventory and MariaDB 11.4.13 capacity preparation. 3. M14, bounded G4 and security work may continue safely in parallel.
This message is NOT a Production GO. It does NOT approve deletion, deployment, authentication changes, the MariaDB download, INFANT-RESTRAINT-1 or PAY-W1.
1. EXECUTION / DELIVERY EVIDENCE
Keep these states distinct: PREPARED → SENT → SCHEDULED → SCHEDULER_FIRED → LANE_RECEIVED → STARTED → RESULT_POSTED → VERIFIED → ACCEPTED
A scheduler fired_at proves the scheduler triggered the delivery mechanism. Unless the scheduler contract explicitly proves successful lane receipt, do not automatically equate: SCHEDULER_FIRED = LANE_RECEIVED. Neither state proves execution started.
Provide accessible evidence references for: dispatches; pushes; dashboard writes; freezes; reviews; result events. Unsupported claims remain: REPORTED_NOT_VERIFIED. Unavailable facts remain: UNKNOWN. Do not overwrite earlier incorrect records. Preserve history and record corrections.
2. SEATS-S1 — CURRENT NEXT GATE
Review exactly: 951fad32a178979db932ecd5f79c564e432870fb. The candidate is frozen and immutable.
Lane E must verify: ancestry including ad3eab6c; clean-tree evidence; exact changed-file inventory and hashes; candidate-specific test evidence; R7 closure; R12 closure; all relevant prior findings; SEATS-OQ-1 behavior; TYPED_DRIVER_SEAT_PROJECTION remains a hard launch gate; in-flight/open-cart switch-over condition; W-RUNTIME runbook treatment.
Do not rush the verdict because the previous time estimate was missed.
If resource or usage limits threaten completion: checkpoint the review with: completed checks; pending checks; reproducible evidence; remaining work.
An incomplete review must never become REVIEW_GO.
Return: REVIEW_GO / REVIEW_GO_CONDITIONAL / or REVIEW_STOP. Any required code change creates a successor candidate. Do not modify 951fad32.
Security delta reviews remain queued behind the SEATS-S1 review.
Phase D may prepare but must not: final-pin seats; freeze its final candidate; claim final compatibility acceptance until SEATS-S1 is accepted.
3. RESOURCE RECOVERY
Lane B must return the deletion inventory before asking for deletion approval.
For every proposed target provide: exact absolute path; measured size; associated lane/unit/candidate; active process dependency; active task/test dependency; git worktree dependency; unique/uncommitted code status; recovery/rollback data status; retained evidence location; retained evidence integrity proof; recovery/reproduction method; exact proposed deletion scope; recommendation: KEEP / ARCHIVE / DELETE_CANDIDATE
Do not delete D:\tr wholesale. Do not remove frozen candidates, active worktrees, unique evidence, rollback material or recovery evidence. No deletion is authorized by this message.
4. MARIADB 11.4.13
Prepare the compatibility rehearsal capacity plan for: MariaDB 11.4.13
Include: official source; package identity; expected checksum; checksum verification method; download size; extraction size; database requirement; temporary-file requirement; rehearsal output requirement; safe working headroom; total required free space.
A fixed 2 GB threshold alone is not sufficient proof of safe capacity.
This message does NOT approve the currently pending MariaDB download.
If execution is blocked by a permission prompt, report: exact operation; why permission is required; whether equivalent authorization already exists.
Do not invent another Owner gate. Final Phase D compatibility evidence must use MariaDB 11.4.13.
5. MACHINE / USAGE CAPACITY
Treat the weekly usage-limit warning as a risk signal only. Do not infer imminent exhaustion unless an authorized usage-status source confirms it.
If remaining allowance cannot be verified: USAGE_HEADROOM = UNKNOWN.
Checkpoint active work so a usage interruption does not destroy review or build state.
Do not open extra sessions merely to bypass an account usage limit.
Until resource evidence supports more concurrency: GLOBAL LOCAL TEST-SERVER CONCURRENCY = 1.
Do not stop another lane's server unless it is confirmed idle.
6. G4 — BOUNDED IMPLEMENTATION
Record the comparison conclusion as: "T1 in its current state has not demonstrated compliance with the required public acceptance criteria."
G4 is the currently selected Wave-1 successor path. Do not claim it is the only technically possible solution.
G4 must consume accepted canonical backend contracts for: pricing; regions; vehicle category; passenger capacity; luggage; typed seats; Marsa mapping. Do not create a second frontend authority for these rules.
The approved capacity model does not replace missing real fleet evidence. UNKNOWN physical fleet evidence must remain UNKNOWN and follow the approved fail-closed / REQUEST_ONLY behavior.
G4 must ultimately prove: preview total = confirmed/order total; required inputs reach backend correctly; accepted typed-seat behavior; luggage behavior; correct Marsa North/South handling; missing fleet evidence fails closed; correct vehicle-category preview; malformed/missing input rejection; EN journey; AR/RTL journey; understandable errors / REQUEST_ONLY outcomes; independent review; SHADOW acceptance.
Do not final-accept G4 against an unaccepted seats lineage.
7. INFANT-RESTRAINT
INFANT-RESTRAINT-1 remains OPEN. Do not interpret this message as approving policy C or any other option.
Keep infant policy separate from: seat pricing; SEATS-S1; G4. G22 enforcement preparation may continue separately.
If policy C is explicitly approved later, enforcement must prove that an unresolved infant booking cannot become: automatically confirmed; manually confirmed as a bypass; assigned; dispatchable.
Coverage must include all applicable: public/G4; direct T1; API/intake; cart; checkout; manual Ops; assignment; dispatch paths. G4-only enforcement is insufficient.
8. M04 / G06
Naming TYPED_DRIVER_SEAT_PROJECTION in a contract does not close G06. Prepare M04 while Lane C is idle.
Candidate-dependent implementation begins only after the accepted seats reference exists and overlap checks pass.
G06 closes only when the actual Wave-1 driver handoff preserves the typed breakdown: Infant Seat; Child Seat; Booster. An ambiguous total is insufficient.
Require: implementation → tests → independent review → acceptance.
9. M14
M14 may continue. Do not equate branch/commit existence with completion.
Acceptance requires the assigned register scope including: DRIVER / REP; VEHICLE; SUPPLIER / OPERATOR with: schema/migrations; create/read/update behavior; audit trail; M13 read/use interface; UNKNOWN capacity handling; fail-closed behavior; tests; independent review.
10. SSH / SECURITY
SSH: CONNECTIVITY = supported by successful probe evidence; PUBLIC-KEY AUTHENTICATION = supported; SESSION STABILITY = unresolved / conditional; ROOT CAUSE = UNKNOWN
Do not call rate limiting proven. Do not claim password login succeeded merely because password authentication is advertised by the server.
F01/F03 being ready for review does not mean accepted or deployed.
F14 must state: exact checked scope; exact sources/date; exact unresolved components. Use: NO_KNOWN_FINDINGS_IN_CHECKED_SCOPE where appropriate.
11. NEXT REPORT
Do not generate repetitive status reports. Maintain the existing schedule without increasing polling frequency.
Report meaningful changes only: 1. SEATS-S1 verdict + evidence. 2. Disk inventory + MariaDB capacity requirement. 3. M14 frozen/review result if available. 4. G4 frozen/review result if available. 5. A verified blocker requiring Owner action. 6. Any Production write or unexpected state change.
If nothing materially changed, report that briefly.
Owner decisions still OPEN: INFANT-RESTRAINT-1; PAY-W1. Operational data still required remains separate from Owner decisions.
Do not infer decisions or type Owner approval on my behalf.
CURRENT EXECUTION PRIORITY
SEATS-S1 independent acceptance → Phase D final pin → MariaDB 11.4.13 rehearsal → Phase D freeze/review → authorized W-RUNTIME → authorized W-RATES → remaining launch gates → final preflight → Owner Production GO → Production activation → post-change smoke → LIVE ACCEPTED or rollback/hold.
Travel OS / Control Center remains the operational source of truth. Execution claims require verifiable evidence.
If execution has only been prepared, say: Prepared for Travel OS execution.
No Production writes are authorized. No deployments are authorized. No file deletions are authorized. No pending downloads are authorized. No authentication changes are authorized.
```
