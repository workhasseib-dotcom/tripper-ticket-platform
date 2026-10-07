# SEC-1-READONLY-REVIEW-ORDER-v2 — owner-authorized

Delivery: first dispatch 17:29Z (routine text only) STOPPED by the lane — no durable provenance. Re-dispatched with repo / commit /
path / sha256 provenance (see SEC-1-PROVENANCE-v1.md). The lane verifies this file's sha256 before any Production SSH access.

Authority: OWNER-DECISIONS-D-AGREE-SEC1-v1.md §2 (SEC-1-ORDER Option A, 2026-10-07 ~17:25Z). Supersedes v1 (f4cd814, never sent):
v1 items kept as Part A; owner scope added as Part B. Target: read-only lane (not Lane E). Independent; does not delay
PI / REGION-S1 / A2 unless a genuine critical safety blocker is found.

## Authorized boundaries (owner, verbatim lists; provenance correction 2026-10-07 ~17:48Z)

ALLOWED:
- read-only Production inspection over SSH
- security controls
- authorization / capability boundaries
- exposed endpoints
- secret-handling patterns
- PII / privacy boundaries
- logging / audit behavior
- deployment / runtime security assumptions
- A1–A5 / B1–B8 checks
- upload_files subscriber / customer check
- findings, severity and Public Booking blockers
- one Control Center / dashboard event after completion

NOT AUTHORIZED:
- Production writes
- configuration changes
- secret rotation
- permission changes
- firewall / server changes
- plugin install / remove
- destructive testing
- remediation implementation
- printing secrets or personal data

Anything that cannot be verified read-only is reported as NOT VERIFIED.

## Order text

```
OWNER-AUTHORIZED — SEC-1 READ-ONLY SECURITY REVIEW (v2). EVIDENCE GATHERING AND ASSESSMENT ONLY.
NOT AUTHORIZED: Production configuration changes; secret rotation; permission / role / capability changes; firewall / server
changes; plugin install / remove / activate / deactivate; destructive testing; ANY Production write (no test uploads, no account
creation, no option writes, no wp eval, no server-side file creation, no cron changes); remediation implementation.
Read-only means: read files, read settings / options, list users by COUNT and role only, read HTTP responses with GET/HEAD.
NEVER print a secret value, key, token, password hash, salt, cookie, or any person's personal data — names of secrets / options /
files, counts, role names, capability names, paths, permissions (mode/owner) and sha256 only. Order #457: do not touch.
Passport images: confirm only where they are and are not allowed to go; never open or list passport files.

PART A (from v1, upload_files on subscriber / customer)
A1 Grant source (DB role definition vs code; file + line + sha256 if code; when, if determinable).
A2 Account exposure: user counts per role subscriber / customer; whether accounts can be created publicly (WP registration,
   WooCommerce checkout / my-account settings) — setting values only.
A3 Upload reachability for those roles (async-upload.php, wp/v2/media) per code + settings; allowed MIME list (upload_mimes,
   webp / avif / heic / svg). Do NOT upload.
A4 Existing media authored by non-administrators: count + roles only.
A5 Business dependency on customer uploads (code path). Passport images must never go to ordinary Media (owner G5 rule).

PART B (owner scope)
B1 Security controls in place (WAF / security plugins, login protection, 2FA for admins, XML-RPC, REST user enumeration,
   file editing disabled, debug display off) — current values only.
B2 Authorization / capability boundaries: roles with elevated capabilities, admin count, custom caps from Travel Hub mu-plugins /
   plugins, REST routes registered by Travel Hub code and their permission_callback (flag any __return_true on a write route).
B3 Exposed endpoints and operational surfaces: public Travel Hub routes (transfer-booking, T1/T2 handlers, booking-status,
   proxy product 458, admin-ajax actions with nopriv), directory listing, exposed backups / .git / logs / phpinfo, release dirs
   under web root.
B4 Secrets-handling patterns: where secrets live (wp-config constants, options, env, files) by NAME and file mode only;
   any secret in a web-readable path, in Git, or in logs (report location + type, never the value).
B5 PII / privacy boundaries: where passenger / customer data is stored (tables / meta keys by name), who can read it, whether
   any PII reaches logs, public URLs, Media, or error output; passport-handling rule compliance (WhatsApp / email inbound only,
   never Media / notes / CRM / logs / public URLs).
B6 Logging / audit: what is logged for bookings, admin actions, Production windows; retention as configured (report values,
   do not decide retention); log file permissions.
B7 Deployment / runtime assumptions: file ownership / permissions of mu-plugins, plugins, wp-config, release dirs; PHP / WP /
   plugin versions vs known-vulnerable (report, no update); backup locations reachable from the web.
B8 Public Booking ON prerequisites: list the security items that must be resolved before Public Booking ON, with severity.

OUTPUT: report file (outside Git if it names server paths) + ONE dashboard event "sec-1-readonly-review-<UTC>" (workstream
core, production_mutation false, production_access READ_ONLY) with: verdict per part, findings table (id, area, severity
CRITICAL / HIGH / MEDIUM / LOW, evidence by path / setting name, recommended remediation as a separate reviewed successor),
LAUNCH_BLOCKING items for Public Booking ON, and "critical safety blocker for PI / REGION-S1 / A2: yes/no". Stamp from date -u.
If anything requires a write to verify, STOP that item and report it as NOT VERIFIED. Then STOP.
```
