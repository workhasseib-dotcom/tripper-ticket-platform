# SEC-1 — delivery provenance (control correction 2026-10-07 ~17:48Z)

Owner control correction: SEC-1-ORDER is CLOSED (Option A, owner); it is NOT an open owner decision and is not asked again. The
first dispatch (routine text only, 17:29Z) was correctly STOPPED by the read-only lane: it could not verify the order from an
authoritative durable source. A routine or relayed summary is not sufficient for Production SSH access. The release branch the lane
sits on (release/travelhub-egypt-v1.2.1-corrective 49a44513, in a different repository) must NOT receive Control Center files.

## Authoritative Control Center source

| Item | Value |
|---|---|
| Canonical repository | https://github.com/workhasseib-dotcom/travelhub (the Control Center repo; not the platform / release repo) |
| Canonical ref | branch `claude/nice-hawking-0er2ht` |
| Commit (pinned) | `735d7861c41287144abc1d5ca60bf2435b3461bc` |
| Remotely durable | YES — `git ls-remote origin claude/nice-hawking-0er2ht` returned 735d7861… at 17:50Z |

| File (path in repo) | sha256 at 735d7861 | Content |
|---|---|---|
| `docs/control-center/OWNER-DECISIONS-D-AGREE-SEC1-v1.md` | `7a439b2c25b8861e77bc67b32e4b4f6a1f1efb68a2657aacd11601b766fb1476` | owner decision record — §2 SEC-1-ORDER Option A (first committed in 31113bb, unchanged since) |
| `docs/control-center/SEC-1-READONLY-REVIEW-ORDER-v2.md` | `c445edaf2199fe0cefe9461b804f8ef1993e82867cd0ff8b1bd35eb026b63df9` | exact order: owner ALLOWED / NOT AUTHORIZED lists + Part A (A1–A5) + Part B (B1–B8) |

Hashes are of the git blob content (`git show 735d7861:<path> | sha256sum`), independent of local line-ending settings.

## Read path for the lane (controller-approved)

A SEPARATE read-only clone of the Control Center repository, outside the release worktree, e.g. `D:/travelhub-control-center-ro`:
`git clone --no-checkout https://github.com/workhasseib-dotcom/travelhub D:/travelhub-control-center-ro`, then
`git -C D:/travelhub-control-center-ro cat-file -e 735d7861c41287144abc1d5ca60bf2435b3461bc` and
`git -C D:/travelhub-control-center-ro show 735d7861c41287144abc1d5ca60bf2435b3461bc:<path> | sha256sum` for both files.
No commits, no pushes, no checkout of that branch into the release worktree. If the clone cannot be made (no access), STOP and report;
do not copy files into the release branch.

## Execution after verification

Both hashes match → run SEC-1 exactly as the v2 order states (read-only Production SSH authorized for that order; no Production
writes) → reviewed / redacted report → exactly one event `sec-1-readonly-review-<UTC>` (workstream core). Any mismatch → STOP, report,
no SSH. SEC-1 stays parallel; it does not delay PI → REGION-S1 → A2 unless it finds a genuine critical blocker in that chain.
