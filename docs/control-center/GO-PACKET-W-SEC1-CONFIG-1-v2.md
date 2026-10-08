# GO PACKET — W-SEC1-CONFIG-1 (gates G12 F01 + F04 + F11) — v2 (supersedes v1)

- **Status.** PREPARED. Prepared for Travel OS execution. NOT AUTHORIZED.
  - The owner directive of 2026-10-08 says: "Do NOT execute either Production security window yet."
  - This window runs only after the owner's own explicit GO message naming W-SEC1-CONFIG-1. No agent writes that GO.
- **Lane verification.** v2 applies the SEC-1 verification sec1-go-packets-verified-20261008T041502Z (VERIFIED_WITH_CORRECTIONS; report 7d187aa3…; SUMS e324fce3…), recorded 2026-10-08T04:22:16Z. Items it confirmed or corrected are
  marked [SEC-1 CONFIRMED] / [SEC-1 CORRECTED].
- **Evidence labels.** REVIEWED = Lane E delta review. REPORTED_NOT_VERIFIED = lane-reported. UNKNOWN = not yet established.
- **Records.** No host, user, IP or credential is recorded here.

## 1. Identity

| Item | Value |
|---|---|
| Window ID | W-SEC1-CONFIG-1 |
| Gate | G12 (F01). F04 and F11 are bundled into this window (OWNER-QUESTIONS-BATCH-LIVE-2: the bundling is decided with the window GO) |
| Findings closed | SEC1-F01 HIGH (upload_files held by subscriber / customer / contributor), SEC1-F04 MEDIUM (file-editing constants undefined), SEC1-F11 LOW (wp-config mode 644) |
| Reviewed candidate | Script W-SEC1-CONFIG-1.sh sha256 8b957edef738d92c2cf30d4f2ca5a10f35aaa48805af6d7db3c8f3b89e6e4950 (REVIEWED) |
| Evidence set | SHA256SUMS-SEC1-CONFIG1-F03 52830821b27dab172a76a64edc8f989f9902ada11f676a28dd56be93ae2df367 (24/24 OK per Lane E); rehearsal output dd699e9f…; build report b04260cc… |
| Modes | PREFLIGHT (read-only; records the wp-config sha) / APPLY (requires EXPECT_WPCONFIG_SHA) / ROLLBACK |
| Independent review | Lane E sec1-e-review-delta-20261008T033632Z: **REVIEW_GO_CONDITIONAL** (report a877ae85…). F01-C1, F01-C2, CFG-C1, CFG-C2, CFG-C3 PASS. Conditions K1, K2, K3, L1 |

## 2. Files and settings affected

| Step | Change | Reference |
|---|---|---|
| F01 | Remove `upload_files` from exactly **subscriber, customer, contributor** (script l.96; rollback l.71). All other roles are unchanged: administrator, author, editor, shop_manager and operations_manager keep upload_files. [SEC-1 CONFIRMED] | SEC-1 baseline a2230428 (roles option) |
| F04 | Define **DISALLOW_FILE_EDIT only** (l.19) in wp-config.php, as a byte-preserving +2 / -0 insert at one anchor: the stop-editing marker (count 1), or, if there is no marker, before the require of wp-settings (count 1) (l.53). DISALLOW_FILE_MODS is NOT set, so plugin installs and updates are not blocked and there is no conflict with W-SEC1-2FA-1. [SEC-1 CONFIRMED / CORRECTED anchor rule] | CFG-C1 |
| F11 | `chmod 640` on **wp-config.php only** (l.122), guarded by the CFG-C2 owner checks. Auto-rollback to 644 if the HTTP or error_log checks fail. No readme / license removal. [SEC-1 CONFIRMED] If the PREFLIGHT cannot prove the PHP user (no PHP-written file in uploads newer than wp-includes/version.php), it STOPs with F11_PHP_USER_NOT_PROVEN. The owner then decides whether to run F01 + F04 without F11. | CFG-C2 |

Nothing else. No plugin, theme, content or customer data is changed. Order #457 is not touched.

## 3. Preflight (all read-only)

1. **Access precheck.** A bounded SSH precheck under the G03 rules:
   - public-key only, sessions spaced by 1 minute (PROVISIONAL_MITIGATION);
   - STOP on any banner timeout after one spaced retry.
2. **`MODE=PREFLIGHT` on Production** (Lane E K1). The output must show:
   - baseline match YES against a2230428;
   - F01 upload_files count `1 1 1` [SEC-1 CORRECTED: this triple is the F01 count, not the anchor count];
   - roles sha a2230428… baseline_match YES; per-user grants 0;
   - users_by_capabilities: administrator 1, travelhub_owner_view 1, travelhub_system_admin 1;
   - F04 already_defined 0 / 0 / UNDEFINED; lint OK;
   - F11 mode 644, owner = hosting-account user = CLI user;
   - HTTP: / 200, /transfer-booking/ 200, /wp-admin/ 302, /team/ UNKNOWN (expected 200);
   - DISALLOW_FILE_EDIT not defined in wp-config, mu-plugins or WP-CLI;
   - CFG-C2 owner identities: wp-config owner = CLI user = owner of a PHP-written file (wc-logs) = visible lsphp / php-fpm users.
3. **Review the PREFLIGHT output** (controller + Lane E) before APPLY. EXPECT_WPCONFIG_SHA is taken from this output, never typed from memory.
4. **Confirm `xmlrpc.php` returns 403.** This check is shared with the 2FA window (W2).

## 4. Current-state proof

**As of 2026-10-07** (read-only SEC-1 v2 review, sec-1-readonly-review-20261007T194250Z; REPORTED_NOT_VERIFIED; report a81850ac…):
- F01: subscriber / customer / contributor hold upload_files.
- F04: the constants are undefined.
- F11: wp-config is 644.
- Versions: WP 7.1.3, WC 11.1.2, PHP 8.2.34, MariaDB 11.4.13.

**At the window:** this snapshot is superseded by the step-3.2 PREFLIGHT output. If the PREFLIGHT output differs from the baseline, the window STOPS. That decision goes to the owner.

## 5. Rollback

- **Operator steps.** The access precheck and the K2 check are operator / window steps; they are not in the script [SEC-1 CORRECTED]. The script's own ROLLBACK precondition is that the REL evidence is present (l.83). Set `REL=$HOME/releases/W-SEC1-CONFIG-1-<UTC>` at invocation and reuse it for ROLLBACK (the default name is fixed, l.14).
- **Automatic.** Any failed post-check after F01, F04 or F11 triggers a full reverse rollback F11 → F04 → F01. This was rehearsed at all three points (R5).
- **Manual `MODE=ROLLBACK`.** It restores the exact pre-change wp-config by sha and the role lists.
  - Before running it, confirm that the live wp-config sha equals the APPLY FINAL sha (K2). If not, STOP; that is an owner decision.
  - Write the confirmation into the window record.
- **L1.** `full_rollback` exits 0 even on failure, so the operator must read the RESULT line.
- **K3.** The `wp-config.pre` backup holds DB credentials and salts (mode 600 in a 700 directory outside the docroot).
  - It is never copied off the server and never put into evidence.
  - It is deleted only after owner acceptance once rollback is no longer needed; that deletion is a separate owner decision.

## 6. Post-change checks

**Script post-checks:**
- the wp-config sha matches the expected result;
- `php -l` passes;
- the constant is active;
- HTTP codes for /, /team/, /wp-admin/ and /transfer-booking/ are unchanged against the window baseline (l.29, l.66) [SEC-1 CORRECTED]. wp-login and the REST root are not in the script; check them manually if wanted;
- error_log has +0 new fatal or parse lines;
- the role lists equal the expected post-state;
- the mode is 640 and the site still serves.

**Manual checks:**
- an admin can log in;
- the theme / plugin editor is unavailable;
- customer media upload refusal is NOT tested live: there are 0 customer accounts, and creating a test account would be a separate owner decision. The capability-removal checks cover it [SEC-1 CORRECTED].

**Checkout.** Not changed by this window. It is checked as a smoke test only.

## 7. Expected service impact

- **Public site and checkout:** none expected (REPORTED_NOT_VERIFIED).
- **Admins:** lose the in-dashboard theme / plugin file editor (F04).
- **Low-privilege roles:** lose upload ability. There are 0 accounts in those roles per SEC-1, and public registration is off.
- **Duration:** minutes. No downtime is planned.
- **Duration estimate:** 20–30 minutes in total, including PREFLIGHT, the review pause, APPLY, manual checks and SSH spacing. Fixture timings: APPLY 1m39s, ROLLBACK 51s. No planned downtime (atomic mv) [SEC-1].

## 8. Stop conditions

STOP with no change, or auto-rollback, on any of these:
- the access precheck fails;
- the PREFLIGHT baseline does not match;
- the EXPECT_WPCONFIG_SHA does not match;
- the anchor count is not exactly 1;
- the constant is already defined;
- the CFG-C2 owner identities do not match;
- the diff gate fails, or there is any CR / byte drift;
- lint fails;
- the HTTP code changes;
- a new fatal error appears in error_log;
- the role list differs from expected;
- the ROLLBACK precondition fails (K2);
- F11_PHP_USER_NOT_PROVEN (F11 only; owner decides).

The script has 13 named STOPs (l.42–66 + l.90). Every path exits 0, so the operator reads the RESULT line: PASS / ROLLED_BACK / STOPPED_PRE_CHANGE / PREFLIGHT_ONLY / "STOP no REL evidence"; PREFLIGHT_RESULT PASS|STOP (l.68) [SEC-1 CONFIRMED].

## 9. Independent review verdict

- **Verdict:** REVIEW_GO_CONDITIONAL (Lane E, 2026-10-08T03:36:32Z). Blocking 0. Conditions K1–K3 are window-procedure items and need no script change.
- **Recommended, not required:** a short Linux logic rehearsal of the CFG-C2 mismatch branches.
- **Gaps:** chmod 640 semantics on NTFS, and the CFG-C2 mismatch branches, were verified by logic only.

## 10. Owner actions for GO

- Be present or reachable for the window.
- Give an explicit GO naming W-SEC1-CONFIG-1 in your own message.

On GO, the controller sets production_lock for the window only, and releases it after the post-checks.

## 11. Still UNKNOWN until PREFLIGHT (SEC-1)

- the Production wp-config sha and anchor shape;
- the F11 PHP-user proof;
- whether the lsphp / php-fpm process user is visible on the shared host;
- the /team/ HTTP baseline;
- the web PHP SAPI version.
