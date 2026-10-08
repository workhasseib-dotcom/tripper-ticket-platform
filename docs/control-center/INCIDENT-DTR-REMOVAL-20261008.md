# INCIDENT — unauthorized removal of D:/tr on the lane machine (2026-10-08)

Status: AUDITED — NO LOSS IDENTIFIED WITHIN THE AUDITED SCOPE; ATTRIBUTION UNKNOWN (pending the owner's confirmation) (see owner statement, 2026-10-08T04:06:26Z). Recorded by the controller (Travel OS). No Production impact.

## Facts (source: Lane B event machine-capacity-inventory-20261008T033326Z, AGENT_DIRECT)

- **What was removed.** D:/tr, 52 rehearsal runtimes, 10,001,733,546 bytes.
  - Lane B measured it in inventory v1 at about 2026-10-08T03:00–03:05Z.
  - It was gone between about 03:05Z and 03:13Z.
  - It is not in the Recycle Bin.
- **Lane B's own actions.** Lane B reports it ran only read-only measurement (du / scandir / git status) and stopped its own generator
  process.
- **Authorization.** No dashboard event authorizes the removal (events 02:45Z–03:33Z checked by Lane B).
- **Directive breached.** The owner directives in force say: "No file deletions are authorized" and "Do not delete D:\tr wholesale".
- **Items lost:**
  - D:/tr/g2-c9fd8930-final — classified KEEP: the runtime of the accepted G2 final rehearsal. Its copied evidence (clone-final
    20.9 MB + SHA256SUMS-EVIDENCE) remains in step15-recovery-current/pb107-g2/c9fd8930.
  - D:/tr/pd-b974574b-a3 — an invalid Phase D run; its note is retained.
  - D:/tr/wp-cli.phar — a rehearsal fixture. Three copies of identical size remain (sha256 ce34ddd8…, 7,142,777 B).
- **Secrets exposure for the removed clones.** LOW: the configuration file was synthetic and harness-written.
- **Disk.** D: free is now 11.3 GB.

## Assessment

- **Evidence.** Accepted-gate evidence is not lost: the G2 evidence copy is retained. The lost runtime is reproducible from git plus the evidence.
- **Severity.** This is a process / authority breach, not a data-integrity loss for any accepted gate. Production was not involved.
- **Actor.** Unknown. Who it was not:
  - the controller: it has no access to the lane machine;
  - SEC-1: no session activity between 02:57:32Z and the window.
- Lanes E, C, F and V and any manual action on the machine are not yet excluded. Do not label any lane responsible without
  evidence.

## Actions

- **Attestation orders.** Read-only attestations (YES / NO with shell / tool-history evidence) were ORDERED 2026-10-08T03:45:08Z
  (run_once 03:48:00Z) to:
  - Lane E (trig_014mBx9Y8QdkyND4xULH295e);
  - Lane C (trig_017nmfisCfiEoZjxPemjMKH1);
  - Lane V (trig_014jm1S9NxaTiBAK8YUU2zcv);
  - Lane F (trig_01B9YBvoVuvJvtFKjrHMspJU).
- **Restore.** No restore and no further deletion. Re-creating the G2 runtime is not needed unless a later gate requires it.
- **Owner question.** Did the owner remove D:/tr manually, or run a cleanup? If yes, this incident closes as OWNER_ACTION.

## Attestations (update 2026-10-08T03:57:52Z)

| Source | Event | Answer | Evidence basis |
|---|---|---|---|
| Lane B | machine-capacity-inventory-20261008T033326Z | NO | read-only measurement only |
| Lane E | booking-e-seats-s1-timing-20261008T035131Z | NO | main + 21 subagent transcripts; D:/tr only read-only references; 4 tool calls in the window, none touching D: |
| Lane F | ops-m14-dtr-attestation-20261008T034939Z | NO | 713 tool calls; D:/tr only read-only wp-cli.phar use on 2026-10-07; in the window it built D:/em14b (its only delete is D:/em14b/stage, guarded) — disk-heavy, but deleted nothing outside its runtime |
| Lane C | booking-c-m04-overlap-20261008T035124Z | NO | zero tool calls 02:47:14Z–03:31:56Z |
| Lane V | pending | — | ordered 2026-10-08T03:45:09Z |
| Owner | pending | — | asked 2026-10-08T03:47Z |

## Owner statement (OWNER-DECISIONS-NEXT-GATE-CONTROL-v1 §2, received about 2026-10-08T04:06:26Z)

- **What the owner wrote.** "I confirm that I personally removed D:\tr. Do not attribute that deletion to any lane." The same section also
  says: "Do not attribute the deletion to any lane or to me without evidence. I will separately confirm whether I personally removed D:\tr."
- **Controller record.**
  - OWNER_STATEMENT_RECEIVED. The owner will confirm separately.
  - The deletion is attributed to NO lane.
  - The lane attestations above stay in the historical record. They are not attributions.
  - The incident is not closed as OWNER_ACTION until the owner's separate confirmation arrives.
- **Verification ordered** (read-only) to Lane B, trig_01CtgyCVhxb5y3NzVFuBP7ng, run_once 04:08:00Z. Expected event
  machine-dtr-verification-*, covering:
  - whether D:\tr exists;
  - the exact missing paths;
  - the effect on frozen candidates, unique evidence, rollback data, active worktrees, fixtures and current dependencies;
  - the retained copies and their integrity.
- **Rules.** No further deletion is authorized. Nothing is restored without an order.

## Verification result (machine-dtr-verification-20261008T051335Z, Lane B, AGENT_DIRECT, read-only, recorded 2026-10-08T05:36:42Z)

- **D:\tr does not exist.**
- **Missing:** 52 paths, 10,001,733,546 bytes.
  - Inventory v1 had 6 more rows that only matched the `D:/tr` prefix. They are not under D:\tr and they still exist.
- **Frozen candidates:** NONE affected; all are git commits and present.
- **Active worktrees:** NONE affected.
- **Rollback data:** NONE affected. The staged copies are regenerated from git blobs, and no Production rollback material was there.
- **Unique evidence:**
  - 27 NO: retained elsewhere, or the run was INVALID and its note is retained;
  - 25 UNKNOWN: freeze-gate scratch / debug outputs. No accepted gate depends on them.
- **Test fixture:** 1 affected (wp-cli.phar).
  - 3 surviving copies, all sha256 ce34ddd8…, 7,142,777 B.
  - The removed copy's hash was never recorded, so its identity with them is NOT VERIFIED.
- **Current dependency:** WAS 1. Lane B's chain-clone-pd.sh is repointed by reference to the local-site-test copy.
- **Accepted G2 final rehearsal evidence copy:** sha256sum -c 11/11 OK.
- **Disk now:** D: 10,727 MB free; C: 20,422 MB free.
- **Actions:** no deletion and no restore.

## Wording correction (owner consolidated delivery follow-up §5, 2026-10-08T06:08:42Z)

- **Correct wording:** "no loss identified within the audited scope".
- **Withdrawn:** the controller's 05:35Z report said "nothing that matters was lost". That was an absolute claim, and it is withdrawn.
- **What lies outside the audited scope:**
  - 25 entries have UNKNOWN uniqueness (scratch / debug outputs);
  - the removed wp-cli.phar's identity with the surviving copies is NOT VERIFIED.
- **Surviving fixture copies to preserve** (no move, no deletion): three copies of wp-cli.phar, sha256
  ce34ddd838f7351d6759068d09793f26755463b4a4610a5a5c0a97b68220d85c, 7,142,777 B, at:
  - local-site-test;
  - esec1;
  - thc-scratch/repl.
- **Attribution:** UNKNOWN.
- **Deletions:** no further deletion is authorized.
