# SEC-1 READ-ONLY SECURITY REVIEW v2 — RESULT (sec-1-readonly-review-20261007T194250Z)

Order verified via the dashboard control_docs mirror (commit 735d7861; order sha256 c445edaf…, decision sha256 7a439b2c…); owner typed
"GO SEC-1 v2" in the lane chat. Read-only SSH 19:32:52–19:39:50Z (stat / grep / sha256, SELECT only, HEAD codes) + public GET / HEAD;
0 writes; error_log +0; #457 not queried; passport-named files never opened or listed; no secrets / PII printed. Evidence (lane host):
D:\travelhub-production-gates\sec1-readonly-review-20261007\ (SHA256SUMS-SEC1 16e209e3…); report sha256 a81850ac….

Verdict: 14 findings — 0 confirmed CRITICAL, 2 HIGH, 1 NOT VERIFIED (CRITICAL if real), 4 MEDIUM, 6 LOW, 1 INFO.
Critical safety blocker for PI / REGION-S1 / A2: **NO**.

| id | severity | area | finding (summary) | launch-blocking (Public Booking ON) | remediation (separate reviewed successor) |
|---|---|---|---|---|---|
| SEC1-F01 | HIGH | upload_files | subscriber / customer (+ contributor) hold upload_files in the DB role definitions; async-upload + POST wp/v2/media reachable for those roles; 0 accounts in those roles; public registration off | YES | remove the capability from those roles (before / after role record) + preflight assertion |
| SEC1-F02 | NOT VERIFIED — CRITICAL if real | passport rule | 1 passport-named original + 16 size variants (2024-10-17) under uploads/2024/<month>, publicly reachable by URL (HEAD 200), not a Media attachment, 0 DB references, directory not listable | YES | owner private classification; if real: contain / remove + incident + backup check; if stock: rename / retire |
| SEC1-F03 | HIGH | admin 2FA | no 2FA for administrator / system-admin accounts | YES | 2FA successor |
| SEC1-F04 | MEDIUM | file editing | DISALLOW_FILE_EDIT / _MODS undefined | no | define (owner window) |
| SEC1-F05 | MEDIUM | user enumeration | /wp-json/wp/v2/users public; author-id redirect | no | restrict |
| SEC1-F06 | MEDIUM | headers | no HSTS / XFO / CSP / nosniff / Referrer-Policy | no | add headers |
| SEC1-F07 | MEDIUM (NOT VERIFIED) | legacy media | 26,981 files in uploads/2024/<month>, 0 attachment records, URL-reachable, content unreviewed | no | inventory / classification successor |
| SEC1-F08 | LOW | public POST REST | thtour commerce (no nonce) / hotel quote | no | optional rate limits |
| SEC1-F09 | LOW | health route | thc/v1/health open | no | allow-list or accept |
| SEC1-F10 | LOW | mu-plugins | 48 neutralized stubs; 5 files without early ABSPATH guard | no | cleanup |
| SEC1-F11 | LOW | leftovers | readme / license public; wp-config 644 | no | cleanup; 640 / 600 |
| SEC1-F12 | LOW | secrets in Git | tools/release/prepare-fresh-site.php: literal scratch-DB defines | no | generate at runtime; confirm not Production values |
| SEC1-F13 | LOW | logging | error_log 9.4 MB (20 fatal / 31 parse); no admin activity log; WC retention unset | no | rotation + audit-log decision (owner sets retention) |
| SEC1-F14 | INFO | versions | WP 7.1.3, WC 11.1.2, PHP 8.2.34, MariaDB 11.4.13; vuln feed not consulted | no | feed lookup |

NOT VERIFIED (by design): passport-named image content; legacy 2024 media content; web SAPI display_errors; known-vulnerable
versions; direct execution of unguarded mu-plugin files; **672 error_log lines with 11–15-digit tokens** (could be phone / reference /
card-like numbers — classification needed).

Public Booking ON prerequisites added: SEC1-F01, SEC1-F02, SEC1-F03 (plus the existing COMPLIANCE-INFANT-RESTRAINT etc.).
Note: Production MariaDB is 11.4.13 (earlier lane notes said 11.4.12) — the Phase D compatibility check uses the observed 11.4.13.
