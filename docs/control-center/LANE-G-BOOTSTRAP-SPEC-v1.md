# LANE-G-BOOTSTRAP-SPEC-v1 — Content OS Lane G isolated worktree (spec only; nothing created)

Prepared 2026-10-06T11:55:03Z on owner request "LANE G BOOTSTRAP — REQUEST AUTHORITATIVE BASE". No worktree created, no Lane G dispatched, no code.
Lane G stays bootstrap-only until CONTENT_OS_DISCOVERY_V1 and CONTENT_OS_ARCHITECTURE_V2 are complete.

| Item | Value | Evidence |
|---|---|---|
| Canonical repository | the git repository behind `D:/travelhub-platform-worktrees/backend-core` — **exact common git dir NOT recorded in the Control Center (UNVERIFIED)**; resolve with `git -C D:/travelhub-platform-worktrees/backend-core rev-parse --path-format=absolute --git-common-dir` | backend-core paths in dashboard evidence (Lane B / C / E / F) |
| Base commit | **2574c7dcccdbf0ea58073ea28e7997bcdeb409f9** (V3.2 FINAL, tree 222024fa…) | FINAL-PHASE3-GOPACK-v1 §1; DECISIONS PHASE3-HOLD (Lane E REVIEW_GO 2026-10-04T14:12:15Z) |
| Why this base | Reviewed; its release is the accepted live baseline (PG-1 manifest d19a79de); common ancestor of both PRODUCTION_ACCEPTED tooling lines (V3.3 eaa933fd, Phase 4 a6562049); lineage 8e364c0a → a8da1c76 → 3578249c → 2574c7dc with Lane B/C branches excluded | FINAL-PHASE3-GOPACK-v1 §1; PHASE3-RETRY-GOPACK-v1; PHASE4-PACK §16.1 |
| Branch | `content-os/lane-g-v1` (new, from the base; never merged into launch branches without a separate gate) | — |
| Worktree path | `D:/travelhub-platform-worktrees/content-os-lane-g` (sibling of backend-core, not inside it) | — |
| Allowed write scope | the new plugin directory `travelhub-content-studio/**`, its tests and Lane G docs only | CONTENT-OS-ARCHITECTURE-v1 §14 |

## Mandatory read-only verification before creating the worktree (any failure = do not create; report)
```
git -C <canonical> cat-file -t 2574c7dcccdbf0ea58073ea28e7997bcdeb409f9          # commit
git -C <canonical> rev-parse 2574c7dc^{tree}                                      # 222024fa…
git -C <canonical> merge-base --is-ancestor 8fb22f70 2574c7dc && echo FAIL         # Public Booking v1 must NOT be an ancestor
git -C <canonical> merge-base --is-ancestor 47055a4d 2574c7dc && echo FAIL         # PB 1.0.7 must NOT be an ancestor
git -C <canonical> cat-file -e 768ee365 2>/dev/null && git -C <canonical> merge-base --is-ancestor 768ee365 2574c7dc && echo FAIL
git -C <canonical> cat-file -e c8d92b25 2>/dev/null && git -C <canonical> merge-base --is-ancestor c8d92b25 2574c7dc && echo FAIL
git -C <canonical> branch --list content-os/lane-g-v1                              # must be empty
test ! -e D:/travelhub-platform-worktrees/content-os-lane-g                         # path must not exist
```
Then: `git -C <canonical> worktree add -b content-os/lane-g-v1 D:/travelhub-platform-worktrees/content-os-lane-g 2574c7dcccdbf0ea58073ea28e7997bcdeb409f9`
— run by the owner, not by the controller.

## Lane G isolation (required)
- **No Production SSH key**: start Lane G from a shell where ssh-agent has no Production identity loaded; no `~/.ssh` Production host entries usable from that session.
- **No Production credentials**: no wp-admin / application passwords / DB credentials / backup keys / API tokens in its environment or worktree.
- **No deployment permissions**: no release, staging, window or production_lock actions; no access to `D:/travelhub-production-gates/**`.
- **No Production write capability**: local / clone environment only. Production facts come only from the authorized read-only lane.
- No access to other lanes' worktrees for writing (backend-core lanes, theme repo); no Theme / Public Booking / Transfer / Step15 files.

## Bootstrap result (owner-relayed, recorded 2026-10-06T12:08:11Z)
**CONTENT_OS_LANE_G = BOOTSTRAP_READY — HOLD.** Lane G returned LANE_G_BOOTSTRAP_READY: worktree
`D:/travelhub-platform-worktrees/content-os-lane-g`, branch `content-os/lane-g-v1`, HEAD `2574c7dcccdbf0ea58073ea28e7997bcdeb409f9`,
state CLEAN, no existing travelhub-content-studio implementation, Production access required NO. Local read-only verification only —
no SSH, no Production, no wp-admin, no credentials, no files changed.
Coding is NOT dispatched. It may start only after CONTENT_OS_DISCOVERY_V1 and CONTENT_OS_ARCHITECTURE_V2 exist and V2 defines the exact
Stage-1 build package and write scope.

