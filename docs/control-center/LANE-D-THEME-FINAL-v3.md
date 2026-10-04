# LANE-D-THEME-FINAL-v3 — Final Travel Hub theme candidate (FULL directive; supersedes v1 and v2)

Authority: OWNER — LANE D FINAL THEME AGENT (2026-10-04) + OWNER — THEME LANE CONTROL DELIVERY FIX. Executor: Theme Agent
(Lane D). Transfers remain the Production critical path. Production writes = 0. Theme Production deployment happens only
later, in its own owner-approved window after the Transfer/Core gates (unless the owner explicitly approves a tiny theme-only
change required for Transfer go-live).

## 1. Source repository / worktree (pinned)
The Theme / inquiry repository already used by the Theme Agent — the repository that contains branch
`claude/theme-reskin-v1` and commit `88e3b6d3` (recorded in the Control Center as the TR-B25 remediation commit,
owner verdict PASS WITH FIXES; R5-d commit f9a890d2). Use a NEW, separate git worktree for Lane D. In the ACK, report the
absolute repo path, the new worktree path and `git remote -v` (no credentials).

## 2–3. Base branch and base commit (controller decision)
- The base proposed by Lane D, `claude/theme-reskin-v1 @ 75f54570`, is NOT approved: 75f54570 does not appear in any
  controller record, so it cannot be confirmed.
- Pinned base now: branch `claude/theme-reskin-v1`, commit `88e3b6d3` (the last controller-recorded, owner-verdicted theme
  commit).
- STEP 0 (read-only, before any commit) — BASE CHECK. Report in one event THEME_BASE_CHECK:
  `git cat-file -t 88e3b6d3`; full 40-char SHAs of 88e3b6d3 and 75f54570; `git merge-base --is-ancestor 88e3b6d3 75f54570`
  (exit code); `git log --oneline 88e3b6d3..75f54570`; `git diff --stat 88e3b6d3 75f54570`; and for every commit in that range:
  which files it touches and whether any path is outside the theme directory.
- Controller rule applied to the BASE CHECK result:
  * 88e3b6d3 missing from the repo → STOP (controller returns to the owner).
  * 75f54570 is a descendant of 88e3b6d3 AND every commit in the range touches only theme files → the controller will
    re-pin the base to 75f54570 explicitly (control/lane-d-theme-final-v3 amendment + event). Until that amendment exists,
    use 88e3b6d3.
  * any commit in the range touches non-theme files (plugins, mu-plugins, inquiry, transfer, tools) → base stays 88e3b6d3;
    those commits are NOT part of Lane D.
- 6. Lane D CREATES `theme/final-v1` itself from the pinned base (new worktree), after STEP 0.

## 4. Allowed file ownership (Lane D may edit ONLY)
- The active Travel Hub theme directory (`wp-content/themes/<travelhub theme slug>/**` — report the exact slug in the ACK):
  templates, template parts, header/footer, navigation markup, CSS/SCSS, theme JS, theme assets, theme translation files
  (EN/AR), theme-level tests/QA tooling and QA evidence.
- Hajj / Umrah link `https://hajj.umrah.travelhubegypt.com/` in header + footer ONLY, as a plain external link (no
  integration, no tracking change). If the link can only be added through a WordPress menu (a database change), do NOT do it
  now — list it as a deploy-time step for the later Theme Production GO.

## 5. Forbidden (no edits, no overlap)
- Any plugin: `wp-content/plugins/**` — including the Inquiry plugin (travelhub-inquiry, live R5H2-F2 9ccc25a9…, PG-1 files),
  the transfer runtime, WooCommerce and any booking/pricing code.
- `wp-content/mu-plugins/**`, `wp-config.php`, `.htaccess`, `.maintenance`, WordPress core.
- Step15 / Phase 3 tooling and candidates (tools/release/step15/**, tests/release/step15/**, 2574c7dc and V3.3 work — Lane A).
- Phase 4 files (activate.sh, t2-off.sh, lib-t2hold.sh, PHASE4-PACK — Lane B).
- Public Transfer Booking work (branch transfer/public-booking-v1 — Lane C); Transfer pricing/booking logic anywhere.
- R5P-1 (redirect mu-plugin, tools/release/r5p1/**, core/r5p1-sampler) — PARKED; do not revive.
- Geo-lane data and contracts (Lane F).
- No business-logic change, no redesign, no new visual direction; preserve the approved Travel Hub visual system.
- Production: no writes, no deploys, no cache clears; read-only viewing of public pages is allowed.

## Scope (unchanged from the owner)
Final visual QA and P0/P1 fixes only: EN / AR (RTL correctness) · desktop / tablet / mobile · Chrome / Edge / Firefox /
WebKit · header / footer / navigation · Tours / Transfers / Hotels / Activities surfaces · forms / cards / typography /
spacing · obvious accessibility / layout regressions · performance-impact review · the Hajj / Umrah external link.
Fix only P0/P1 defects with the smallest change and before/after evidence; everything else → backlog list.

## Return
Exact remaining QA gaps · fixes implemented · browser × device × language matrix · screenshots/evidence (hashed index) ·
final candidate SHA (frozen) · changed-file list proving theme-only scope · blockers · THEME_PRODUCTION_READY = YES/NO.
Events: ACK (ack_directive=LANE-D-THEME-FINAL-v3) · THEME_BASE_CHECK · BRANCH_CREATED (theme/final-v1 @ pinned base) ·
QA_MATRIX_STARTED · BLOCKERS_LISTED · CANDIDATE_FROZEN · PACK_READY → STOP for Lane E review (controller sends the request).
