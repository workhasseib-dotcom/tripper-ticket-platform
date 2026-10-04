# LANE-D-THEME-FINAL-v3 — AMENDMENT A1: THEME BASE FINAL DECISION (owner, controller-recorded 2026-10-04T21:03:41Z)

Replaces §2–3 and §6 of LANE-D-THEME-FINAL-v3. All other sections (scope, forbidden list, return, events) unchanged.

- BASE (final): branch claude/theme-reskin-v1 @ 88e3b6d3bb0fd37ebabc4559b5f699bf2664cafb. Verify the full 40-char SHA.
- DO NOT re-pin to 75f54570. The THEME_BASE_CHECK re-pin rule in v3 §2–3 is withdrawn.
- Lane D is authorized to create theme/final-v1 from exactly 88e3b6d3bb0fd37ebabc4559b5f699bf2664cafb (new worktree).
- Theme directory = theme-travelhub/ (owner-named path).
- ONE carried-over change authorized: the theme-side change to theme-travelhub/single-thte_hotel.php from commit cfd140ca.
  * No cherry-pick: re-apply ONLY that file's change as a new commit on theme/final-v1 (derive it with
    git diff cfd140ca^ cfd140ca -- theme-travelhub/single-thte_hotel.php, apply to that one path, review the hunk).
  * Record in the commit message and the PACK: source commit cfd140ca (full SHA), the file's blob sha256 before and after,
    and that no other path changed.
  * Nothing else from cfd140ca or from 88e3b6d3..75f54570: no NON_THEME files, nothing under remediation/, no mu-plugins,
    no R5P-1, no plugin files.
- No Production writes.
Events: ACK (ack_directive=LANE-D-THEME-FINAL-v3-A1) · BRANCH_CREATED (theme/final-v1 @ 88e3b6d3…) · CFD140CA_HOTEL_FILE_APPLIED ·
then QA as in v3 → CANDIDATE_FROZEN · PACK_READY → STOP for Lane E review.
