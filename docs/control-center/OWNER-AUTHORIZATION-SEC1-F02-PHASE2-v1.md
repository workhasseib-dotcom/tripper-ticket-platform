# OWNER AUTHORIZATION — SEC1-F02 PHASE 2 — CONDITIONAL GO (received ~20:25Z, 2026-10-07)

Owner text, layout only. Authoritative state at receipt: the 17 files are still publicly reachable; no Production change has occurred;
the replacement SEC-1 session must complete and durably record Phase 1 first; the earlier archived session is not the plan record.

Preconditions (all must pass, else STOP / NO WRITE / return the difference):
1. Replacement SEC-1 session completes Phase 1.
2. It reproduces the same 17-file set exactly.
3. It records the exact rule and rollback durably.
4. Independent reviewer verifies: exact-match scope = 17 files only; no directory-wide deny; no wildcard that can match unrelated
   files; rollback exact and immediate; rule syntax valid for this LiteSpeed environment.
5. Immediately before the write: target month folder still has no .htaccess; all 17 URLs still return the expected pre-state;
   control files / homepage / transfer-booking baseline confirmed; Production lock acquired for SEC1-F02 only.

Authorized write: create ONE new .htaccess in the exact target month folder containing only the independently reviewed marked block
that denies the 17 files. No other Production file may be modified. Do not: delete / rename images; copy image bytes; change image
contents; alter parent .htaccess files; add a directory-wide block; change WordPress / plugin / server configuration; inspect or
display image contents.

Post-write acceptance (PASS only if all): 17 URLs blocked; 5 controls keep previous status; homepage 200; /transfer-booking/ 200;
17 sha256 unchanged; no target timestamp change; error_log no new relevant errors; new .htaccess hash = reviewed rule. Any failure →
roll back immediately by removing the new .htaccess, verify restoration, report STOPPED / ROLLED BACK.

Evidence: dashboard / events use only F02-01..F02-17; real filenames, paths and access-log-sensitive evidence stay in the private
evidence location; no visitor IPs in the dashboard or Control Center.

After PASS: stop; delete nothing; no automatic classification; owner classifies privately afterwards. This authorization is only
for SEC1-F02 containment and grants no broader Production permission.

## Gate status (Travel OS, 20:26Z)

- P1 PASS — sec1-f02-contain-plan-20261007T201620Z by the replacement session session_01DcUwzYnnPeFiyA5caC6VqG (PLAN_READY).
- P2 PASS — same_as_sec1 = true; 17 = 1 original + 16 variants; per-file sha256 + sizes recorded (opaque ids).
- P3 PASS — block sha256 35e7f7ed… (11 lines, 1,824 bytes) + rollback recorded; text private (contains filenames) under the private
  evidence directory with SHA256SUMS-F02-P1 146aaaf7…; plan-event report sha256 a5a120fc….
- P4 PENDING — independent check by Lane E (can read the private evidence on the same host without printing names):
  trig_01B2NPP6wPbmHLZrcvDyT2hY → event "sec1-f02-rule-review-<UTC>".
- P5 — performed by the lane immediately before the write (Phase 2 order).
- Notes from Phase 1: month dir / uploads / wp-content / year dir have no .htaccess (docroot has one, no deny rules); LiteSpeed honours
  per-directory .htaccess (3 working examples); logs since 2026-08-31T12:14Z show 0 external requests to the 17 URLs (only our own
  probes; earlier period / old host not covered); access-log mode = counts only (owner choice in the lane chat; raw lines not kept).
  Residual risk: FilesMatch + nested IfModule not yet proven on this host (worst case: 17 stay 200 → rollback).
