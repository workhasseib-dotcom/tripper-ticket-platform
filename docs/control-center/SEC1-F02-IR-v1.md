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
