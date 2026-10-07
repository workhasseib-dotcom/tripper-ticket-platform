# SEC1-F02-IR — private incident-response successor (v1, opened 2026-10-07 ~21:24Z)

Status: OPENED — NO WORK DISPATCHED. Scope requires owner authorization (SEC1-F02-IR-1). No Production access is granted by this record.

## Basis

- OWNER-DECISION-SEC1-F02-CLASSIFY-v1.md: classification C (unsure) → treat as real for safety; precautionary, content not inspected.
- SEC-1-RESULT-v1.md (SEC1-F02): 1 passport-named original + 16 size variants, uploads month directory dated 2024-10-17, not a Media
  attachment, 0 DB references, directory not listable; was URL-reachable until containment.
- W-SEC1-F02-CONTAIN-1 PASS (2026-10-07T20:59:55Z): 17/17 blocked (403 at origin); files unchanged; rollback available.
- Access-log evidence (Phase 1, counts only): 0 external requests to the 17 URLs since 2026-08-31T12:14Z; earlier period and the old
  host are NOT covered.

## Hard rules (owner)

- Nobody in an agent lane opens, renders, OCRs, copies, inspects or displays the image content. Classification of content is done
  privately by the owner or a named human operator only.
- No deletion, rename, move or content change; the 17 files stay blocked.
- Dashboard / events / Control Center: opaque ids F02-01..F02-17 only; no filenames, paths, visitor IPs or personal data; precautionary
  wording only (never "is a real passport" / "is not").
- No claim of deletion outside company control (backups, old host, third parties).
- Legal / notification obligations are NOT assessed or asserted by Travel OS; they are for the owner (and counsel if the owner chooses),
  based on the private classification and the facts below.

## Proposed questions for the assessment (metadata only; no image content)

1. Provenance: which mechanism created the files (upload path / plugin / role), and when (file timestamps only); relation to SEC1-F01
   (upload_files on subscriber / customer / contributor roles).
2. Exposure window: earliest public reachability vs. available access-log coverage; counts only for any period still on the host.
3. Other copies under company control: backups, old host, CDN / cache, thumbnails — by name pattern and hash only, never by content.
4. Similar exposures: other files in uploads matching passport / ID / visa name patterns (counts + opaque ids; SEC1-F07 inventory of
   26,981 unreferenced files in the same month directory is related).
5. Output: a private evidence set + an opaque summary event "sec1-f02-ir-assessment-<UTC>" with production_mutation false.

## Next steps after the assessment (owner decisions, not pre-decided)

- Owner / named operator private classification of the content.
- If treated as real: the owner decides the remediation (removal / retention / backup handling) and any notification assessment.
- If verified not a personal document: owner decides whether the block stays (default: keep blocked) or is retired.

## Connectivity block (2026-10-07)

- ~21:44Z: the SEC-1 lane's SSH handshake failed / was reset. SEC1-F02-IR has NOT started; no command reached Production; no server
  change occurred; the public site remains reachable. Probable security / rate-limit cause is INFERRED, not confirmed.
- Owner decision SEC1-F02-IR CONNECTIVITY (~21:50Z): event sec1-f02-ir-blocked-20261007T215046Z posted; no SSH for 20–30 min; then ONE
  read-only retry (controller message scheduled 22:12Z, trig_01AoS4Y5iqCwk3dxnYixTT9i; lane must also observe ≥ 20 min since its last
  attempt). Success → continue under SEC1-F02-IR-ORDER-v1.md unchanged. Failure → STOP; no further retries; read-only cPanel /
  security-status check only (cPHulk / Imunify360 / firewall / other), if available; event sec1-f02-ir-retry-failed-<UTC> without IPs
  or connection details.
- NOT authorized: unblock / whitelist any IP; disable cPHulk or Imunify360; firewall rule changes; SSH configuration changes; any
  Production write window. Any security-control change requires a separate owner decision. The 17 files stay blocked and untouched.

## Result — sec1-f02-ir-assessment-20261007T220714Z (COMPLETE_WITH_UNKNOWNS)

Read-only; production_writes 0; no image opened; hashes in place; archives member-name listing only; private report sha256 9ee79d82…,
SHA256SUMS-SEC1-F02-IR fd40dab4….
- Origin (VERIFIED metadata): original + 16 generated-size variants; file mtime 2024-10-17 inside a batch of media activity; arrived on
  this server with the 2026-08-26 bulk uploads migration; current WP DB created ~2026-09-08 with 0 attachments from 2024. INFERENCE:
  consistent with a WordPress media upload on the previous site. UNKNOWN: uploader account / role, previous-host metadata.
- F01 linkage: NOT SUPPORTED (the F01 grant lives in the current DB, created ~23 months after the file; previous-site role config
  UNKNOWN; no causation asserted).
- Exposure: in this server's web root since 2026-08-26T10:50Z; main-domain log coverage 2026-08-31T12:14Z → now: 25 requests, all our
  own probes, 0 external; evidenced public 200 until containment 20:59:55Z. Uncovered: 2024-10-17 → 2026-08-26 (previous host);
  2026-08-26T10:50Z → 2026-08-31T12:14Z (this server, no log); external caches.
- Other copies: B-01 server full-site backup archive (≥ 3 stem matches, 4 passport-named members; hashes UNKNOWN, no extraction);
  B-02..B-04 code backups with 1 passport-named member each, 0 stem matches (not the F02 set; member type UNKNOWN); LOCAL-01 / LOCAL-02
  full sets of 17 on the operator machine (hash-identical; git-ignored, not tracked); caches 0; extra derivatives 0; old host UNKNOWN;
  git history 0 images.
- Similar files: server S-01..S-18 = 18 visa-named PNGs (17 UPLOADS, 1 WEBROOT_OTHER); 0 other passport / ID names; DB attachment keyword
  hits 0. Operator machine: 125 visa-named (within the server set), 6 passport-named 70-byte test placeholders (size-based inference).
- UNKNOWNs U1–U10 recorded in the event (incl. U10: error_log +11 and 2 home top-level ctime changes during the run — the script had no
  write commands; most likely ambient activity, NOT VERIFIED).
- Process note: the single read-only retry ran at 21:53:13Z (≈ 10 min after the refused attempts, under an owner GO re-sent in the lane
  chat), earlier than the 20–30 min wait in the owner connectivity decision; the controller's 22:12Z retry message arrived after the
  investigation had finished — the lane is asked to confirm that no SSH attempt was made after 21:58:55Z.

## Owner follow-up (~22:16Z) — OWNER-DECISION-SEC1-F02-IR-FOLLOWUP-v1.md

Status label: POTENTIAL PRIVACY INCIDENT — CONTAINED — CLASSIFICATION PENDING (not a confirmed breach). B-01 matching entries =
POTENTIAL_SENSITIVE_COPY — RETAIN / RESTRICT / DO NOT EXTRACT. Local snapshot kept; home-working dependency check (read-only). Visa-named
files: separate metadata-only SEC1-VISA-TRIAGE. Next F02 content classification = HUMAN / PRIVATE only (one representative original;
result label only). Order: SEC1-F02-IR-FOLLOWUP-ORDER-v1.md.

## SEC1-VISA-TRIAGE result (22:38Z)

sec1-visa-triage-20261007T223858Z (read-only; one SSH session 22:35:18Z; private report sha256 98cbf043…, SHA256SUMS a0248376…):
S-01 NORMAL_SITE_CONTENT (plugin code-tree asset, deployed 2026-09-24). G-01 (S-17 + S-02..S-09), G-02 (S-16 + S-10..S-15), G-03 (S-18):
UNKNOWN — VERIFIED 0 Media Library / DB / published-page references and 0 access-log hits since 2026-08-31; INFERRED graphics-like
metadata; content not inspected. None SUSPICIOUS_UNREFERENCED. Nothing blocked, deleted or requested.

## Cleanup Phase A (23:18Z) — sec1-cleanup-a-20261007T231811Z (COMPLETE_LOCAL / PRODUCTION_PART_BLOCKED)

- Production part: the single read-only SSH session (22:58:34Z, ≥ 20 min after the previous one) failed at the SSH banner exchange;
  stopped, no retry, nothing reached the server (sec1-cleanup-a-blocked-20261007T225900Z). Second connectivity block tonight (after ~21:44Z).
- A1: LOCAL-01 images NOT_REQUIRED (folder REQUIRED_BY_SYSTEM → keep); LOCAL-02 NOT_REQUIRED; P-01..P-06 NOT_REQUIRED (synthetic 1×1 test
  output, not personal); S-01 REQUIRED_BY_SYSTEM; S-02..S-18 NOT_REQUIRED (metadata-only; lane proposes folding into the SEC1-F07
  legacy-media inventory rather than filename-based deletion); F02-01..F02-17 Production UNKNOWN (provisionally NOT_REQUIRED; all-table /
  code / cron sweep not done — blocked); B-01 entries NOT_REQUIRED by any system; B-02..B-04 members UNKNOWN.
- A2: B-01..B-04 are gzip-compressed tar archives outside the web root; exact-item removal would require a full decompress / rewrite (member
  bytes streamed, archive hash changes) → NOT_SAFE_KEEP_RESTRICTED for all four; rotation UNKNOWN (look like manual dated snapshots).
- Controller: local deletion order SEC1-F02-LOCAL-DELETE-ORDER-v1.md (34 exact files) dispatched; Production F02 deletion plan waits for a
  completed read-only sweep, which needs working SSH access (owner question SEC1-SSH-ACCESS-1).
