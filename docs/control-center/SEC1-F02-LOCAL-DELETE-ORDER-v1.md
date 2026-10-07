# SEC1-F02 LOCAL DELETE ORDER v1 — exact-file deletion of the two local F02 sets (operator machine only)

Authority: OWNER-DECISION-SEC1-SENSITIVE-FILE-CLEANUP-v1.md §1, §2, §6 + OWNER-STATE-RECONCILIATION-SEC1-v1.md (delete F02 exact-file copies
after the read-only dependency check proves them NOT_REQUIRED). Basis: sec1-cleanup-a-20261007T231811Z (private report sha256 54a85d21…,
SHA256SUMS-SEC1-CLEANUP-A 7ad7a482…) — controller-checked: LOCAL-01 images NOT_REQUIRED (VERIFIED: 0 stem references across 1,089,963
local text files, untracked, no git history; the containing mirror folder is REQUIRED_BY_SYSTEM because 2 tracked tests read a plugin
subtree inside it → keep the folder); LOCAL-02 NOT_REQUIRED (VERIFIED: 0 workflow / stem references). Executor: SEC-1 lane on the operator
machine. NO Production access of any kind in this order.

## Scope (exact files only)

- Exactly 34 files: in location class LOCAL-01, the 17 files whose sha256 equals F02-01..F02-17; in LOCAL-02, the 17 files whose sha256
  equals F02-01..F02-17 (hashes from the private F02 inventory).
- Never a folder, never a wildcard, never any other file (including unrelated snapshot / application files, P-01..P-06, S-files, backups).

## Preconditions (all must hold, else STOP — no deletion — report the difference)

1. Re-hash the candidate set: exactly 17 + 17 matches; any count or hash difference → STOP.
2. Cloud-sync / versioning check (read-only): if either containing folder lies under a cloud-sync root (OneDrive / Dropbox / Google Drive
   or similar) or a versioning / backup tool that would retain a copy on delete → STOP and report (the owner decides; deleting there
   would leave copies in the provider's recycle / version history).
3. No process holds the files open (report if one does → STOP).

## Deletion

- Permanent deletion of each exact file (NOT moved to the Recycle Bin), one file at a time by full path from the verified list.
- No copy, no image open / render / OCR, no byte duplication of any kind (no rollback copy — owner §6).
- This is a standard file-system deletion, not a forensic wipe; record that. Residual copies outside these 34 files (e.g. Windows
  shadow copies / File History, if enabled) are reported as residual, not touched.

## Record (metadata only)

Per file: opaque ID (F02-xx), former location class (LOCAL-01 / LOCAL-02), sha256, size, relevant timestamps (mtime / ctime), deletion
timestamp (UTC). Private evidence + SHA256SUMS. Never filenames / paths in the dashboard or Control Center.

## Verification

After deletion: re-scan both location classes by hash → 0 matches for F02-01..F02-17; the containing folders still exist; a sample of
unrelated files in each folder unchanged (count + hash spot-check); the 2 tracked tests that read the LOCAL-01 plugin subtree still pass.

## Output

Event "sec1-f02-local-delete-<UTC>" (workstream core, production_mutation false, production_access NONE): files deleted (34 expected),
verification results, residuals, private report sha256 + SHA256SUMS. Then STOP. Production F02 and backups are NOT in this order.
