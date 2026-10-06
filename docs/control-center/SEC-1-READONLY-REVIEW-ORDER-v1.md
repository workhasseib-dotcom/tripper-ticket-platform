# SEC-1-READONLY-REVIEW-ORDER-v1 — prepared owner-direct text (NOT SENT)

Prepared: 2026-10-06T22:35Z (UTC) · Controller · Authority: owner Q-T1 APPROVED (SEC-1 read-only review before Public Booking ON;
non-blocking unless a genuine launch-blocking issue is found; any fix separately gated). Prepared because the W-RUNTIME prep
baseline is COMPLETE / CLEAN. The owner decides when to send it (read-only lane session_017EQeYESCoWwjS5GiXUHuad).
Note: SEC-1-UPLOAD-FILES-v1 item 4 still says "DocumentVault" — superseded by OWNER-INPUT-G5-OPERATING-FLOW-v1
(DocumentVault does not provide passport storage; dependency SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED).

```
OWNER DIRECT — SEC-1 READ-ONLY SECURITY REVIEW (upload_files on subscriber / customer). READ-ONLY. No fix, no role / capability /
option / plugin change, no test uploads, no account creation, no wp eval, no server-side file creation. Do not print secrets or
any user's personal data — counts, role names, capability names, file paths and hashes only. Dashboard event: YES, one.

1. Grant source: where upload_files is granted to `subscriber` and `customer` (role definition stored in the DB vs code adding it at
   runtime) — plugin / mu-plugin file + line + sha256 if code; when it appeared if determinable.
2. Account exposure: count of users with role subscriber / customer (count only); whether accounts can be created publicly
   (WooCommerce "create account at checkout" / my-account registration / WP registration setting) — settings values only.
3. Upload reachability for those roles: async-upload.php / media REST (wp/v2/media) reachable for them per current code and settings
   (read code and settings; do NOT perform an upload); allowed MIME list (upload_mimes filters, incl. webp / avif / heic; svg?).
4. Existing media: count of attachments whose author is not an administrator (count + roles only; no file names that could carry PII).
5. Business dependency: does any current Travel Hub feature rely on customers uploading files (e.g. documents)? Name the code path.
   Passport images must NOT go to ordinary Media (owner G5 rule); secure passport storage is a separate pending capability.
6. Verdict: LAUNCH_BLOCKING / NOT_LAUNCH_BLOCKING with reasons, and a recommended owner-gated fix (scope, backup, rollback,
   #457 v2 before / after) — recommendation only.
Post one event "sec-1-readonly-review-<UTC>" (workstream booking, production_mutation false). Then STOP.
```
