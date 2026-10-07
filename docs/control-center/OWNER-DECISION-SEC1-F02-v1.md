# OWNER DECISION — SEC1-F02 — OPTION A: CONTAIN NOW, CLASSIFY SECOND (received ~20:00Z, 2026-10-07)

Owner text, layout only. Authorizes ONE narrow, reversible Production containment window for exactly the 17 identified files (the
original passport-named image + its 16 WordPress-generated derivatives). No broader Production authorization is implied.

Before any change: (1) record exact paths / filenames; (2) SHA256 for all 17; (3) size + filesystem timestamps; (4) preserve relevant
web / access-log evidence without copying personal content; (5) a backup sufficient to restore the 17 files and the access-control
change. Do NOT open, render, OCR, copy or inspect the image contents.

Containment: block direct public HTTP access to exactly those 17 files — no deletion; no rename; no directory-wide blanket rule unless
exact-file blocking is technically impossible and separately reviewed; no Media Library import; no move into another public path; no
modification of image contents; reversible access-control change only. Expected: every one of the 17 URLs = PUBLIC ACCESS BLOCKED, files
preserved on disk.

Verify: before = direct URL access reachable; after = all 17 blocked; unrelated files in the same uploads directory behave normally.
Record the exact containment method and the rollback method. Do not expose the filenames in dashboard / event text if they contain
personal data.

Classification after containment: owner classifies privately (REAL PERSONAL DOCUMENT or SAMPLE / STOCK / NON-PERSONAL) through a
private / local or authenticated non-public path; never temporarily reopen the public URL.
If REAL: no immediate deletion in this window; a separate incident-response successor (permanent removal / quarantine; derivatives;
backup copies; access-log scope; similar files; origin / upload path; affected person / data scope; legal / privacy notification
assessment); preserve evidence without reproducing passport content.
If SAMPLE / STOCK: keep blocked; cleanup later as a reviewed hygiene change.

SEC-1: containment does not block A2 / R74-HARDENING / A3 / typed seats unless new evidence shows a direct security dependency.
F01 (remove upload_files from subscriber / customer / contributor unless explicitly required and reviewed) and F03 (reviewed MFA / 2FA
for administrator / system-admin) remain mandatory before PUBLIC BOOKING ON.

## Controller execution plan (Travel OS)

- Window id W-SEC1-F02-CONTAIN-1; executor = the SEC-1 read-only lane (SSH access, context of the finding) in an explicit containment
  mode; operator = named operator (owner-confirmed; identity in owner records).
- Phase 1 (read-only): fresh baseline (T2 / maintenance / proxy / public 200), 17-file inventory (paths only in private evidence on the
  lane host; dashboard uses opaque ids F02-01..17), sha256 / size / mtime / ctime, access-log lines for the 17 URLs preserved privately
  (not printed), existing .htaccess state of the directory, BEFORE HEAD codes (17 + 5 unrelated control files), proposed exact-file
  rule + rollback, backup plan. Posts event "sec1-f02-contain-plan-<UTC>". No write.
- Independent check of the exact rule / rollback (controller-run reviewer) → controller sets production_lock for the window → Phase 2.
- Phase 2 (write): backup of the pre-change access-control file (or record its absence); add one marked exact-file deny block; AFTER
  HEAD: 17 → 403, 5 controls unchanged, public / 200; 17 sha256 unchanged; error_log unchanged; rollback = restore the pre-change file
  byte-exact (or remove the marked block). Posts "sec1-f02-contain-result-<UTC>". Controller closes the window.
- Backup interpretation: the 17 files are never modified, moved or copied (sha256 before / after proves it), so "sufficient to
  restore" = the pre-change access-control file + the file hashes; the images themselves are NOT copied (owner: do not copy). If the
  owner wants a byte copy of the images held somewhere, that is a separate instruction.
