# OWNER DECISIONS / NEXT-GATE CONTROL — 2026-10-08

- Received ~2026-10-08T04:04:09Z (receipt time REPORTED_NOT_VERIFIED). Verbatim text follows.
- NOT a Production GO and NOT a security-window GO. It approves ONLY the MariaDB 11.4.13 download for local Phase D rehearsal.
- INFANT-RESTRAINT-1 and PAY-W1 remain OPEN.

```
TRAVEL HUB — OWNER DECISIONS / NEXT-GATE CONTROL
2026-10-08

1. MARIADB 11.4.13 DOWNLOAD — APPROVED

Authorize the official MariaDB 11.4.13 download for the local Phase D rehearsal only.

Requirements:

- official source only;
- verify the published checksum before use;
- confirm sufficient disk capacity for download, extraction, database,
  temporary files, rehearsal output and safe working headroom;
- keep it isolated from any system/Production MariaDB installation;
- no global PATH/service replacement;
- no Production changes.

This approval covers the download and local rehearsal preparation only.
It is NOT a Phase D acceptance and NOT a Production authorization.

2. D:\tr INCIDENT — VERIFY FIRST

I confirm that I personally removed D:\tr. Do not attribute that deletion to any lane.

Verify:

- whether D:\tr currently exists;
- what exact paths are missing, if any;
- whether any frozen candidate, unique evidence, rollback data,
  active worktree, test fixture or current dependency was affected;
- whether retained copies/evidence exist elsewhere and their integrity.

Preserve the historical record.

Do not attribute the deletion to any lane or to me without evidence.

I will separately confirm whether I personally removed D:\tr.

No further file deletion is authorized.

3. SECURITY WINDOWS — PREPARE, DO NOT EXECUTE

Do NOT execute either Production security window yet.

Prepare each window separately for my final GO.

For each provide:

- exact gate/window ID;
- exact reviewed script/candidate;
- files/settings affected;
- preflight;
- current-state proof;
- rollback procedure;
- post-change checks;
- expected service impact;
- explicit stop conditions;
- independent review verdict.

Return them as two separate GO packets.

This message is NOT a GO for either security Production window.

4. INFANT-RESTRAINT-1 — OPEN

INFANT-RESTRAINT-1 remains undecided.

Do not infer Option C or any other policy from previous preparation,
G4 behavior or typed-seat work.

Independent technical preparation may continue,
but policy activation requires an explicit Owner decision.

5. PAY-W1 — OPEN

PAY-W1 remains undecided.

Do not infer cash-only, online payment or any other commercial policy.

Technical preparation may continue without selecting the commercial policy.

6. G4 — CONTINUE, NOT ACCEPTED

Continue the selected G4 successor work.

G4 remains UNACCEPTED until required evidence exists.

At minimum:

- valid e2e preview/order total equivalence;
- accepted backend contract lineage;
- typed-seat behavior based on the accepted seats candidate;
- luggage propagation/validation;
- Marsa North/South correctness;
- fail-closed behavior for missing required evidence;
- infant behavior consistent with the eventual approved policy;
- independent review;
- public acceptance / SHADOW evidence.

Do not treat unit-level success as final acceptance.

7. ARABIC / RTL

Prepare the Arabic public-booking copy for review.

Do not mark AR/RTL complete while the approved Arabic copy or required
journey evidence is missing.

Arabic/RTL remains first-class launch scope.

8. M14

Continue M14.

Complete the missing contract ownership rows and the assigned operational
register scope.

M14 acceptance requires:

- driver/rep records;
- vehicle records;
- supplier/operator records;
- audit trail;
- M13 consumption/interface;
- UNKNOWN-capacity handling;
- tests;
- independent acceptance.

Branch/commit existence alone is not acceptance.

9. M04 / G06

Continue according to the accepted seats lineage.

G06 remains OPEN until the typed breakdown:

- Infant Seat
- Child Seat
- Booster

is proven in the actual approved Wave-1 driver/Ops handoff.

A documented gate name or ambiguous total is insufficient.

10. TEST EVIDENCE / CONCURRENCY

Any test run performed in violation of the active single-test-server
concurrency rule is INVALID as acceptance evidence.

Re-run affected evidence under the approved test slot before relying on it.

Do not open additional test runtimes merely for speed.

11. SEATS-S1 / PHASE D

Preserve frozen candidates.

SEATS-S1 acceptance remains the prerequisite for the Phase D final seat pin.

Phase D final compatibility evidence must use MariaDB 11.4.13.

Preparation may continue safely in parallel.

12. REPORTING

Report only verified outcomes and exact blockers requiring Owner action.

Keep distinct:

PREPARED
SENT
SCHEDULED
SCHEDULER_FIRED
LANE_RECEIVED
STARTED
RESULT_POSTED
VERIFIED
ACCEPTED

Scheduler delivery alone does not prove that a lane read or executed an order.

No Production deployment is authorized.
No security window is authorized.
No further file deletion is authorized.
Do not infer INFANT-RESTRAINT-1 or PAY-W1.
Do not type Owner GO on my behalf.
```
