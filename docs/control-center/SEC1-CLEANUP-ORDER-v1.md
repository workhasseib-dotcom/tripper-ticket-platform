# SEC1 CLEANUP ORDER v1 — PHASE A: READ-ONLY DEPENDENCY CHECK + BACKUP FEASIBILITY (no deletion)

Authority: OWNER-DECISION-SEC1-SENSITIVE-FILE-CLEANUP-v1.md §1, §4, §5. Executor: SEC-1 read-only lane. Extends
SEC1-F02-IR-FOLLOWUP-ORDER-v1.md (T1 / T2 continue; their results feed this phase). NO deletion, rename, move or modification of any file
in this phase — local or Production. No Production write; no security-control change.

## A1 — Classify each exact file / group

Groups: LOCAL-01 / LOCAL-02 (local F02 sets); F02-01..F02-17 (Production, blocked); B-01 matching entries, B-02..B-04 passport-named
members (backups); S-01..S-18 (visa-named, from SEC1-VISA-TRIAGE); P-01..P-06 (6 passport-named 70-byte local test-output PNGs).
For each, prove reference / requirement by: source code; Git-tracked files; build scripts; automated tests / fixtures; deployment /
release tooling; database / Media Library; published pages; current operational workflows (text / config / DB search only; never open image
files). Classify: REQUIRED_BY_SYSTEM / REQUIRED_AS_MINIMUM_EVIDENCE / NOT_REQUIRED / UNKNOWN, each with evidence basis (VERIFIED vs
INFERRED). Note in particular whether any group is the only remaining source for the owner's private human classification
(SEC1-F02-HUMAN-CLASSIFY) — report it; do not decide it.

## A2 — Backup exact-item removal feasibility (read-only)

For B-01..B-04: archive format / compression (from file metadata and the already-recorded member listing — no re-listing of B-01's
sensitive entries, no extraction, no streaming of member bytes); whether exact-member removal is supported without rewriting the whole
archive; integrity / restore-test implications; normal expiry / rotation if a policy is visible read-only (hosting panel / cron) — else
UNKNOWN. Result per archive: EXACT_REMOVAL_SAFE / NOT_SAFE_KEEP_RESTRICTED / UNKNOWN.

## Rules

Connectivity: Production access read-only; at most ONE SSH session for this phase, started ≥ 20 min after the previous session ended;
handshake failure → STOP that part, no retries, event "sec1-cleanup-a-blocked-<UTC>". All events opaque ids / location classes only (no
filenames, paths, IPs, usernames, personal identifiers); private evidence with SHA256SUMS. Never open, OCR, display, upload or copy image
contents.

## Output

Event "sec1-cleanup-a-<UTC>" (workstream core, production_mutation false): per-group classification + basis; A2 result per archive;
proposed exact-file deletion lists (as counts + opaque ids only) for local and Production, NOT executed. Then STOP — deletion waits for
the owner's sequencing answer and, for Production, independent review + owner GO + controller lock.
