# SEC1-F02-IR FOLLOW-UP ORDER v1 — local dependency check + SEC1-VISA-TRIAGE (read-only)

Authority: OWNER-DECISION-SEC1-F02-IR-FOLLOWUP-v1.md (items 2 and 3). Executor: SEC-1 read-only lane (replacement session).
No Production write is authorized. Production access: read-only, for task T2 only, while production_lock.state = NO_MUTATION_IN_PROGRESS.

## Standing rules (owner, unchanged)

- Never open, preview, display, render, OCR, upload, copy or inspect image contents (F02 set, backups, local copies, visa-named files).
- No rename / delete / move / quarantine / modify of any file; no Production configuration or security-control change (no unblock /
  whitelist, no cPHulk / Imunify360 / firewall / SSH-config change).
- B-01 (server backup) matching entries are POTENTIAL_SENSITIVE_COPY — RETAIN / RESTRICT / DO NOT EXTRACT: do not extract, list again,
  delete or modify it.
- home-snapshot-2026-08-14-pristine stays untouched (temporary historical / evidence reference).
- Dashboard / Control Center: opaque ids and location classes only; no filenames, paths, IPs, usernames or personal identifiers. Private
  evidence on the operator machine only. No legal / notification assessment; no classification of F02 content.

## T1 — home-working dependency check (operator machine only; NO Production access)

Read-only: determine whether home-working is required by any current test, build or development workflow — e.g. references in harness /
e2e / release / runtime-seeding scripts and configs across the canonical repository and its worktrees (including the e2e runtimes that
copy a site mirror), scheduled tasks, environment files. Search text / config files only; never open image files inside it. Do not delete,
move or modify anything. Result: REQUIRED (list the dependent workflows by name) / NOT REQUIRED / UNKNOWN; if NOT REQUIRED, propose a
separate cleanup successor (proposal only — no action).

## T2 — SEC1-VISA-TRIAGE (read-only Production, metadata only)

For S-01..S-18 (18 visa-named PNGs: 17 UPLOADS = 3 originals + 14 variants; 1 WEBROOT_OTHER), per opaque id / group:
Media Library (attachment) references; DB references (posts, postmeta, options, other tables — text search for the base names; published
vs non-published); public page references (published content referencing them, from the DB); file size / type (from metadata, not
content); duplicate / hash relationships (sha256 in place); available access-log counts (counts and time ranges only); and whether they
appear to be active website content or unreferenced uploads.
Return per id / group: NORMAL_SITE_CONTENT / SUSPICIOUS_UNREFERENCED / UNKNOWN, each with its evidence basis (VERIFIED vs INFERRED).
Do NOT block or delete them; do not request the image URLs.

## Connectivity rule (from the SEC1-F02-IR connectivity decision)

At most ONE SSH session for T2. If the handshake fails or is reset: STOP T2, no retries, post "sec1-visa-triage-blocked-<UTC>" (no IPs /
connection details) and report; any security-control change needs a separate owner decision. T1 does not need Production and proceeds
regardless.

## Output

Private evidence (new subfolder) with SHA256SUMS. Dashboard events: "sec1-f02-local-dep-check-<UTC>" (T1) and
"sec1-visa-triage-<UTC>" (T2), workstream core, production_mutation false, opaque ids only. Then STOP and return to the owner.
