# GO PACKET — W-SEC1-2FA-1 (gate G14, F03 privileged two-factor) — v1 (SUPERSEDED by GO-PACKET-W-SEC1-2FA-1-v2.md)

- **Status.** PREPARED. Prepared for Travel OS execution. NOT AUTHORIZED.
  - The owner directive of 2026-10-08 says: "Do NOT execute either Production security window yet."
  - This window runs only after the owner's own explicit GO message naming W-SEC1-2FA-1, with the owner present. No agent writes that GO.
- **Lane verification.** Items marked TO CONFIRM (SEC-1) are under lane verification: order trig_01Bsyz7oCrGBDV1N4misp4Y2.
- **Records.** No host, user, IP or credential is recorded here.

## 1. Identity

| Item | Value |
|---|---|
| Window ID | W-SEC1-2FA-1 |
| Gate | G14 (SEC1-F03 HIGH: no 2FA for administrator / system-admin accounts) |
| Reviewed candidate | Two Factor plugin 0.17.0 (wordpress.org), zip two-factor.0.17.0.zip, 90,381 B, sha256 4d1b0f8e5d82e24876c2b4e86f119122e28a8dbaf76dfde495173226c3356f37; official checksums 21/21 |
| Enforcement | mu-plugin zz-travelhub-2fa-enforce-v1.php, sha256 9242c6cf2404853d299aa7910ccb8fef75feaff6582000bde03b685065461750 |
| Runbook | sha256 748dc10154b73c4d342559fb97d67b25ccd7cbbce7be3ff7efbb11e2e82698ec |
| Account layer | cPanel account 2FA (owner, option D). This is separate from the WordPress layer |
| Independent review | Lane E sec1-e-review-delta-20261008T033632Z: **REVIEW_GO_CONDITIONAL**. F03-C1 hard gate CONFIRMED on the fixture with the Production internal-login mu-plugin (87ba26db). C2–C6 PASS. Tests 39/39 + 10/10. Conditions W1–W6 |

## 2. Files and settings affected

- **Plugin added:** `wp-content/plugins/two-factor/` (0.17.0), activated.
- **mu-plugin added:** `wp-content/mu-plugins/zz-travelhub-2fa-enforce-v1.php`.
- **Per-user 2FA settings:** each enforced user's meta, written when that user enrolls personally (TOTP + backup codes).
- **Enforcement scope:**
  - an explicit role list (including travelhub_owner_view) plus 21 explicit capabilities, with no wildcard;
  - editor, customer and subscriber are NOT enforced;
  - application passwords are disabled for enforced users;
  - providers are TOTP and backup codes only;
  - WP_CLI is explicitly skipped;
  - there is no grace period.
- **TO CONFIRM (SEC-1):**
  - the exact enforced role list and the privileged-account count (counts only);
  - whether the plugin is installed by file copy or WP-CLI. This matters if F04 defines DISALLOW_FILE_MODS.

## 3. Preflight (read-only)

1. Run the bounded SSH access precheck (G03 rules).
2. Re-check 0.17.0 advisories at window time (WPScan / Patchstack) together with F14 (W5).
3. Confirm `xmlrpc.php` returns 403 (W2). The mu-plugin does not gate XML-RPC.
4. Confirm the internal-login mu-plugin still has sha 87ba26db; any difference means STOP.
5. Inventory front-end features that check privileged capabilities (W3), for example the thc-checkout manage_options check.
6. Count the privileged accounts that must enroll (counts only), and confirm each account holder is available inside the window (W1).
7. Confirm backup-code custody: offline, owner custody.

## 4. Current-state proof

**As of 2026-10-07** (SEC-1 v2 review; REPORTED_NOT_VERIFIED): no 2FA for administrator / system-admin accounts. The Two Factor plugin and the enforcement mu-plugin are absent.

**At the window:** the preflight confirms the current state again.

## 5. Window sequence

The window takes about 30–45 minutes, with the owner present.

1. Install and activate Two Factor 0.17.0, verifying the zip sha first.
2. Each privileged user enrolls personally (TOTP). Backup codes are stored offline in owner custody.
3. Install the enforcement mu-plugin.
4. Close the window only when every enforced user has `using_2fa = true`. Record the count.

New privileged accounts must enroll at creation (W1: trust on first use).

## 6. Rollback / break-glass

The break-glass card lists these in order. The rehearsed cPanel rename comes first (W6).

1. **cPanel:** rename the mu-plugin file, and the plugin directory if needed.
2. **Full SSH:** set the kill constant `TRAVELHUB_2FA_ENFORCE_OFF` in wp-config (an emergency wp-config edit), then deactivate the plugin.
3. **Per-user SSH:** `wp two-factor disable` for a single locked-out user.

**Plain rollback:** remove the mu-plugin, then deactivate the plugin.

If the plugin is absent while the mu-plugin is present, enforced users are refused (403 / 401). The system fails closed and break-glass covers both components. All paths were rehearsed: 10/10 branches.

## 7. Post-change checks (W4)

- An enrolled admin can open the WooCommerce orders screen and wc-admin (REST).
- owner_view reaches the management overview.
- /team/ login goes password → 2FA prompt → validate_2fa → destination; the backup-code path works.
- A wrong code creates no session.
- Customer checkout is unaffected.
- /team/ and wp-login are not cached by LiteSpeed.
- error_log has +0 new fatal lines.

## 8. Expected service impact

- **Privileged staff:** must enrol and then use TOTP at every login.
- **During the window:** a not-yet-enrolled privileged session can reach only its own profile, the 2FA REST routes and logout. wp-admin, admin-ajax and admin-post are refused.
- **Customers and the public site:** no impact expected.
- **Fixture gaps** (REPORTED; post-window checks cover them): WP 7.1.2 vs 7.1.3, PHP built-in server vs LiteSpeed, MariaDB 10.4 vs 11.4.13, no WooCommerce on the fixture.

## 9. Stop conditions

- The access precheck fails.
- The zip sha or the official checksums do not match.
- A new advisory exists against 0.17.0.
- `xmlrpc.php` does not return 403.
- The internal-login mu-plugin sha differs.
- Any enforced user cannot complete enrollment inside the window. In that case, do not install enforcement and do not close the window; record it and go to the owner.
- Any post-check fails. In that case, roll back per §6.

## 10. Owner actions for GO

- **Presence:** you must be present.
- **Enrollment:** personal enrollment by every privileged account holder.
- **Custody:** you hold the backup codes.
- **cPanel:** cPanel account 2FA is your own action (option D).
- **GO:** an explicit GO naming W-SEC1-2FA-1, given in your own message.

**Window order.** No dependency on W-SEC1-CONFIG-1 is recorded. If both run, the controller recommends running W-SEC1-CONFIG-1 first (shorter, scripted) in a separate session. That recommendation is not a decision.
