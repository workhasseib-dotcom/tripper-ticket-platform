# Recovery — Current State and How to Resume

Update this file at the end of every working session and at every gate.

## 1. Current state (2026-09-26)

| Item | Value |
|---|---|
| Phase | Phase 0 — canonical documentation |
| Branch | `docs/phase-0-foundation` (from `main` initial commit) |
| Application code | None |
| Gates closed | 0 / 14 |
| G0 Initialization | Partial: repo + docs created; **brand assets not imported**; repo not yet at `D:\tripper-ticket-platform` |
| G1 Architecture Gate | **Independent review PASS** (round 10 on `2190db7` + scoped confirmation of the notes follow-up). Formal close awaits owner acceptance of OD-02…OD-08 (answers or safe defaults) |
| G2 Security Gate | Not passed — awaiting review + OD-01, OD-09, OD-13 |
| Production | Does not exist; nothing deployed |

## 2. Resume procedure (any new session)

1. `git status`, `git log --oneline -20`, `git branch -a`, `git worktree list`.
2. Read `CLAUDE.md`, this file, and the last 10 entries of `docs/decisions/DECISION-LOG.md`.
3. Check `docs/decisions/reviews/` for the latest gate review and its SHA.
4. Verify the brand manifest: `sha256sum -c brand/MANIFEST.sha256` (once assets exist).
5. Continue from the "Next safe action" below; never restart or redesign accepted work.

## 3. Next safe action

1. Import this repository to `D:\tripper-ticket-platform` (preserving Git history).
2. Copy the official SVGs into `brand/logo/` byte-for-byte and create
   `brand/MANIFEST.sha256`.
3. Owner answers OD-01…OD-09, OD-13, OD-15, OD-16 (or accepts the safe defaults).
4. Independent reviewer performs Architecture Gate and Security Gate review on the frozen
   docs SHA.
5. Only after both PASS: start Batch 1 (DELIVERY-ROADMAP §2).

## 4. Disaster recovery (target, from G3 onward)

- PostgreSQL: daily encrypted base backup + continuous WAL archiving to off-host storage;
  targets RPO ≤ 15 min, RTO ≤ 4 h (confirm with owner).
- Object storage: versioned bucket with cross-region/off-host replication.
- Secrets: secret manager with documented rotation; break-glass procedure stored offline.
- Restore drill: monthly on staging; mandatory before MVP 1 release (DEFINITION-OF-DONE §3).
- Runbooks live in `docs/runbooks/` (restore, secret rotation, incident response,
  job backlog, RLS denial spike).
