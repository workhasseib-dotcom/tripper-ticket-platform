# GO PACKET — W-SEC1-CONFIG-1 (gates G12 F01 + F04 + F11) — v1 (SUPERSEDED by GO-PACKET-W-SEC1-CONFIG-1-v2.md)

- **Status.** PREPARED. Prepared for Travel OS execution. NOT AUTHORIZED.
  - The owner directive of 2026-10-08 says: "Do NOT execute either Production security window yet."
  - This window runs only after the owner's own explicit GO message naming W-SEC1-CONFIG-1. No agent writes that GO.
- **Lane verification.** Items marked TO CONFIRM (SEC-1) are under lane verification: order trig_01Bsyz7oCrGBDV1N4misp4Y2,
  expected event sec1-go-packets-verified-*.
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
| F01 | Remove the `upload_files` capability from the roles that should not hold it, in the WordPress roles option (DB). Lane E confirmed: sorted per-role capability lists are binding (22 roles) and the option sha is informational. **TO CONFIRM (SEC-1):** the exact roles and capabilities changed. | SEC-1 baseline a2230428 (roles option) |
| F04 | Insert into wp-config.php, at one anchor: a byte-preserving insert of +2 / -0 lines that defines DISALLOW_FILE_EDIT. **TO CONFIRM (SEC-1):** whether DISALLOW_FILE_MODS is also defined. It would also block plugin installs and updates from wp-admin, which matters for the F03 window. | CFG-C1 |
| F11 | Change wp-config.php mode 644 → 640, guarded by the CFG-C2 owner checks. Auto-rollback to 644 if HTTP or error_log checks fail. **TO CONFIRM (SEC-1):** that F11 is the chmod only. Removing readme / license is NOT in this window; any file removal needs a separate owner decision. | CFG-C2 |

Nothing else. No plugin, theme, content or customer data is changed. Order #457 is not touched.

## 3. Preflight (all read-only)

1. **Access precheck.** A bounded SSH precheck under the G03 rules:
   - public-key only, sessions spaced by 1 minute (PROVISIONAL_MITIGATION);
   - STOP on any banner timeout after one spaced retry.
2. **`MODE=PREFLIGHT` on Production** (Lane E K1). The output must show:
   - baseline match YES against a2230428;
   - anchor counts `1 1 1`;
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
- HTTP codes are unchanged for the home page, wp-login, wp-admin and the REST root;
- error_log has +0 new fatal or parse lines;
- the role lists equal the expected post-state;
- the mode is 640 and the site still serves.

**Manual checks:**
- an admin can log in;
- the theme / plugin editor is unavailable;
- customers can no longer upload media (REST `POST wp/v2/media` refused for customer).

**Checkout.** Not changed by this window. It is checked as a smoke test only.

## 7. Expected service impact

- **Public site and checkout:** none expected (REPORTED_NOT_VERIFIED).
- **Admins:** lose the in-dashboard theme / plugin file editor (F04).
- **Low-privilege roles:** lose upload ability. There are 0 accounts in those roles per SEC-1, and public registration is off.
- **Duration:** minutes. No downtime is planned.
- **TO CONFIRM (SEC-1):** the window duration estimate.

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
- the ROLLBACK precondition fails (K2).

## 9. Independent review verdict

- **Verdict:** REVIEW_GO_CONDITIONAL (Lane E, 2026-10-08T03:36:32Z). Blocking 0. Conditions K1–K3 are window-procedure items and need no script change.
- **Recommended, not required:** a short Linux logic rehearsal of the CFG-C2 mismatch branches.
- **Gaps:** chmod 640 semantics on NTFS, and the CFG-C2 mismatch branches, were verified by logic only.

## 10. Owner actions for GO

- Be present or reachable for the window.
- Give an explicit GO naming W-SEC1-CONFIG-1 in your own message.

On GO, the controller sets production_lock for the window only, and releases it after the post-checks.
