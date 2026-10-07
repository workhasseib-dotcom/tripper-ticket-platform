# SEC1-F02-IR ORDER v1 — READ-ONLY METADATA INVESTIGATION (owner decision SEC1-F02-IR-1 = A, received ~21:33Z, 2026-10-07)

Owner text, layout only. Executor: SEC-1 read-only lane (replacement session). Successor of SEC1-F02 (contained by W-SEC1-F02-CONTAIN-1;
owner classification C — precautionary treat-as-real, content not inspected). Basis: SEC1-F02-IR-v1.md, SEC-1-RESULT-v1.md,
OWNER-AUTHORIZATION-SEC1-F02-PHASE2-v1.md, OWNER-DECISION-SEC1-F02-CLASSIFY-v1.md.

Decision: A — AUTHORIZE READ-ONLY METADATA INVESTIGATION. Proceed with the SEC-1 lane under a strictly metadata-only scope.

## Authorized questions

1. ORIGIN — determine, using metadata / evidence only:
   - creation / modification / migration timing;
   - likely upload or creation path where evidence supports it;
   - ownership / filesystem metadata where available;
   - whether the evidence is consistent with, inconsistent with, or insufficient to assess a relationship with F01.
   Do NOT state that F01 caused the file unless direct evidence proves causation.
2. EXPOSURE WINDOW — determine:
   - earliest evidenced public availability;
   - known server-migration timing;
   - exact log coverage;
   - uncovered time ranges.
   Do not infer "no access" for periods without logs.
3. OTHER COPIES UNDER OUR CONTROL — check by filename / hash / metadata only for: backups; old host; caches; generated derivatives;
   other controlled storage locations. Do not open or inspect image contents.
4. SIMILAR FILES — search metadata / names only for potentially sensitive passport / ID / visa-like files. Report: counts; opaque IDs;
   storage category / location class; hash relationships where useful. Do not expose filenames, paths, personal names, or document
   contents in shared / dashboard artifacts.

## Hard boundaries

READ ONLY. Do NOT:
- open, preview, display, render, OCR, or inspect image contents;
- copy image bytes;
- rename, delete, move, quarantine, or modify files;
- change Production configuration;
- create public / shared copies;
- expose filenames, paths, IPs, or personal identifiers in dashboard / Control Center;
- assess legal obligations or notification duties;
- classify the image as real or sample.
Private evidence only. If any required question cannot be answered without content inspection: mark it UNKNOWN and STOP that branch.

## Output

A private evidence report containing: VERIFIED facts; UNKNOWNs; uncovered periods; evidence sources; hash-based relationships; counts
only for similar files; whether F01 linkage is SUPPORTED / NOT SUPPORTED / INSUFFICIENT EVIDENCE. Then STOP. Do not start content
inspection. Do not start deletion / remediation. Return to the owner for the next decision.

## Controller execution notes (Travel OS; procedural, within the owner scope)

- Production access: read-only SSH for THIS order only, while production_lock.state = NO_MUTATION_IN_PROGRESS. Zero writes anywhere on
  the server (no temp files on the server either); evidence is written only to the private evidence directory on the operator machine.
- Hashes: sha256 of files in place (as in Phase 1) is allowed. Archives (backups): list members by name / size / mtime only — no
  extraction and no streaming of member bytes. If a hash inside an archive would be needed → UNKNOWN for that item.
- Old host / CDN / external storage: only if already reachable read-only with existing access; otherwise UNKNOWN (no new accounts, no
  credential requests, no third-party contact).
- Access logs: counts and time ranges only; no raw lines and no visitor IPs leave the server session.
- Public URL re-checks: none needed; if one is made, status / headers only (the 17 must stay 403).
- Dashboard event: "sec1-f02-ir-assessment-<UTC>" (workstream core, production_mutation false, production_access READ_ONLY) with
  opaque ids only (F02-01..F02-17 for the known set; S-01.. for similar files; location classes such as UPLOADS / BACKUP / CACHE /
  DERIVATIVE / OLD_HOST), the F01 linkage verdict, UNKNOWN list, uncovered periods, private report sha256 and a SHA256SUMS.
- The lane verifies this document's sha256 (dashboard control_docs mirror "sec1-f02-ir-order-v1") BEFORE any SSH; any mismatch → STOP,
  NO SSH.
