# OWNER DECISION — SEC1 SENSITIVE FILE CLEANUP (received ~22:31Z, 2026-10-07)

Owner text, layout only. Supersedes OWNER-DECISION-SEC1-F02-IR-FOLLOWUP-v1.md item 2 ("keep home-snapshot-2026-08-14-pristine
untouched") and refines item 1 (backups) where they conflict; all other follow-up items stay in force.

Policy: If an F02-related or similar sensitive file has NO required relationship to: application runtime; source code; automated tests;
build / release process; active website content; required operational workflow; minimum necessary incident evidence — then DELETE it.
Data minimization takes priority over retaining unnecessary sensitive copies.

1. FIRST — READ-ONLY DEPENDENCY CHECK. Before deleting any file, prove whether it is referenced or required by: source code; Git-tracked
   files; build scripts; automated tests / fixtures; deployment / release tooling; database / Media Library; published pages; current
   operational workflows. Classify each exact file / group: REQUIRED_BY_SYSTEM / REQUIRED_AS_MINIMUM_EVIDENCE / NOT_REQUIRED / UNKNOWN.
   Do not delete UNKNOWN.
2. LOCAL F02 COPIES — for the two local 17-file sets in home-snapshot-2026-08-14-pristine and home-working: if the exact image files are
   NOT_REQUIRED, delete the image files. Do NOT delete the containing folders or unrelated snapshot / application files. Preserve only
   metadata needed for the incident record: opaque ID; former location class; SHA-256; size; relevant timestamps; deletion timestamp. Do
   not preserve another image-byte copy as evidence.
3. PRODUCTION F02 FILES — the currently blocked 17 Production files remain blocked during the dependency check. If they are unreferenced
   by WordPress / database / pages, not required by runtime, not required by any current workflow, then prepare an exact-file deletion
   successor. Do not remove the containment rule until deletion has been independently verified. After deletion: verify all 17 are absent
   and unrelated files remain unchanged.
4. BACKUPS — do NOT delete an entire backup archive merely because it contains an F02-related entry. Determine whether exact-item removal
   is safely supported without damaging backup integrity. If not, keep the archive restricted until normal backup expiry / rotation and
   record that it contains a potential sensitive copy. Do not extract the sensitive file.
5. VISA / OTHER SIMILAR FILES — do not delete solely because a filename contains "visa", "passport", or "ID". Complete metadata /
   reference triage first. If a file is unreferenced, non-system, non-content, and unnecessary: delete it through a reviewed cleanup
   successor. If it is legitimate site content: keep it.
6. SAFETY — no bulk wildcard deletion. Exact files only. Independent review before any Production deletion. Rollback is required for code /
   system files, but unnecessary sensitive image bytes must not be duplicated merely to create rollback copies. If deletion would destroy
   legally or operationally required evidence: STOP and return to Owner.

RESULT — Goal: MINIMUM NECESSARY DATA ONLY. No unnecessary passport / document-like files should remain merely because they existed
historically.

## Controller notes (Travel OS)

- Execution order: (a) read-only dependency / reference check and classification of every exact file / group (local F02 sets, Production
  F02 set, B-01..B-04 backup entries, S-01..S-18 visa-named files, the 6 passport-named 70-byte local test placeholders); (b) backup
  exact-item-removal feasibility analysis (read-only; no extraction, no modification); (c) deletions only after (a) per the gates below.
- Gate for ALL deletions (local and Production): the sequencing question SEC1-CLEANUP-SEQ-1 below is answered by the owner, because the
  open owner action SEC1-F02-HUMAN-CLASSIFY needs ONE representative original to exist, and §6 says to STOP if deletion would destroy
  required evidence.
- Production deletion: exact-file plan → independent review (Lane E) → owner GO + controller Production lock (as for W-SEC1-F02-CONTAIN-1)
  → delete → verify 17 absent + unrelated files unchanged → independent verification → only then a separate step to remove the
  containment rule. No image-byte rollback copy.
- Local deletion: exact files only (by sha256 match to the F02 inventory), metadata record kept per §2; no folder deletion; no other
  files touched; executed by the SEC-1 lane on the operator machine after the gate; result verified by a re-hash scan.
