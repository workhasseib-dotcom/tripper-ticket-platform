# OWNER DIRECTIVE — MACHINE RECONNECTED: VERIFY ACCESS AND RESUME CRITICAL PATH (verbatim)

Recorded by the controller (Travel OS). Received in the controller chat, 2026-10-08 (about 16:42Z).
The owner first sent a shorter version, interrupted it, and then sent the full directive. Both parts are kept below.

## Part 1 (interrupted)

Before resuming review, verify and report:

- exact resolved candidate/review worktree path;
- full candidate commit SHA;
- that 10ee79e2 uniquely resolves to that commit in the intended repository;
- current HEAD;
- that candidate files used for inspection and testing match the frozen commit;
- frozen-candidate identity and freeze-record reference;
- location and integrity of the Phase D evidence pack;
- last verified Lane E review checkpoint, if available.

Identify tracked changes and untracked files separately. Unrelated test outputs
outside the frozen candidate are not automatically blockers, but they must not
affect candidate identity or test reproducibility.

Do not checkout, reset, clean, or otherwise alter a shared or active worktree.

If access, candidate identity, freeze provenance, or required evidence integrity
cannot be established, return REVIEW_INCOMPLETE with the exact blocker.
Do not claim the review resumed.

If no reliable checkpoint exists, state CHECKPOINT_NOT_VERIFIED and begin with
the earliest required check not supported by valid evidence. Preserve and reuse
any completed checks whose evidence remains valid.

## Part 2 (full directive)

MACHINE RECONNECTED — VERIFY ACCESS AND RESUME CRITICAL PATH

The local Travel Hub machine has been reconnected. Verify Lane E's actual access before claiming the review resumed.

### 1. VERIFY ACCESS AND CANDIDATE IDENTITY

Locate the existing review environment for the frozen Phase D candidate: 10ee79e2

Verify and report:
- exact resolved candidate/review worktree path;
- full candidate commit SHA;
- that 10ee79e2 uniquely resolves to that commit in the intended repository;
- current HEAD;
- that candidate files used for inspection and testing match the frozen commit;
- frozen-candidate identity and freeze-record reference;
- location and integrity of the Phase D evidence pack;
- last verified Lane E review checkpoint, if available.

Identify tracked changes and untracked files separately.

Unrelated test outputs outside the frozen candidate are not automatically blockers, but they must not affect candidate identity or test reproducibility.

Do not checkout, reset, clean, or otherwise alter a shared or active worktree.

If access, candidate identity, freeze provenance, or required evidence integrity cannot be established:
Return REVIEW_INCOMPLETE with the exact blocker.
Do not claim the review resumed.

### 2. RESUME THE EXISTING INDEPENDENT REVIEW

Resume Lane E's pending review from its last VERIFIED checkpoint.

Before executing checks, classify them as:
COMPLETED_AND_STILL_VALID
REQUIRES_RERUN
NOT_YET_RUN

Run only:
- remaining required checks;
- checks whose prior evidence became invalid;
- checks affected by environment or resource changes.

Document why each rerun is necessary.

If no reliable checkpoint exists, state CHECKPOINT_NOT_VERIFIED and begin with the earliest required check not supported by valid evidence. Preserve and reuse completed checks whose evidence remains valid.

Use the existing exclusive test-server slot mechanism before starting any runtime or database tests. Reconfirm ownership of the slot after reconnection.

Do not modify the frozen candidate.

Any required code correction must become a separate successor:
WRITE → TEST → FREEZE → INDEPENDENT REVIEW

Preserve the original candidate and review findings.

### 3. PHASE D VERDICT

Review the exact frozen Phase D candidate only.

Return one of:
REVIEW_GO
REVIEW_GO_CONDITIONAL
REVIEW_STOP
REVIEW_INCOMPLETE

A conditional verdict does not mean ACCEPTED until all mandatory conditions are closed and acceptance is recorded through the applicable authority.

If the review cannot finish, return REVIEW_INCOMPLETE with:
- exact completed checks;
- exact remaining checks;
- blocker;
- evidence/checkpoint from which the review can safely resume.

### 4. RECONCILE THE DELIVERY STATE

After the verdict, reconcile all active Travel Hub lanes against their latest actual evidence. If the review is blocked, report the accessible evidence and identify what could not be reconciled.

Travel OS / Control Center remains the operational control authority.

If independently verified newer evidence differs from the Control Center state:
- preserve the discrepancy;
- report evidence references and timestamps;
- reconcile it explicitly through authorized mechanisms;
- preserve historical records;
- do not silently prefer an older controller record.

Report two separate dimensions:
EVIDENCE_STATE: VERIFIED | REPORTED_NOT_VERIFIED | UNKNOWN
ACCEPTANCE_STATE: ACCEPTED | NOT_ACCEPTED | ACCEPTANCE_UNKNOWN

VERIFIED does not automatically mean ACCEPTED.

### 5. RETURN ONLY

1. PHASE D VERDICT
   - exact full candidate SHA;
   - worktree and evidence references;
   - completed and remaining checks, if incomplete;
   - findings;
   - outstanding conditions;
   - evidence state;
   - acceptance state.
2. W-RUNTIME BLOCKERS
3. W-RATES BLOCKERS
4. PUBLIC ON BLOCKERS
5. GENUINE OWNER DECISIONS / DATA INPUTS REQUIRED
   - exact decision or input;
   - affected gate;
   - why it is required;
   - whether existing authorization already covers the action.
6. NEXT EXECUTABLE GATE
   - responsible lane;
   - prerequisites;
   - whether Owner authorization is actually required;
   - exact governing requirement if authorization is still missing.

### 6. EXECUTION BOUNDARIES

Do not start W-RUNTIME merely because Phase D receives REVIEW_GO.

This directive authorizes verification, review and reconciliation only. REVIEW_GO permits identification of the next gate and preparation of its execution packet; it does not grant a Production window GO.

Do not restart completed valid work.
Do not open duplicate writers.
Do not modify Production.
Do not deploy.
Do not infer or issue Owner GO.
Do not alter frozen candidates.
Do not bypass the exclusive test-server slot.

Claim execution only when actually performed through an authorized connected tool with verifiable evidence.

When execution has only been prepared, say:
"Prepared for Travel OS execution."
