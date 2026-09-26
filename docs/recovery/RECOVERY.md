# Recovery — Current State and How to Resume

Update this file at the end of every working session and at every gate.

## 1. Current state (2026-09-26)

| Item | Value |
|---|---|
| Phase | Phase 0 — canonical documentation + database gate proofs (`proofs/phase0`) |
| Branch | latest Phase-0 fix branch `phase0/money-fix-15` (linear history from `main`) |
| Application code | None |
| Gates closed | 0 / 14 |
| G0 Initialization | Owner reports canonical repo at `D:\tripper-ticket-platform` with logos imported; **local evidence pending** (`scripts/verify-phase0.ps1`) |
| G1 Architecture Gate | **Independent review PASS** (round 10 on `2190db7` + confirmations); OD-02…OD-08 answered 2026-09-26 |
| G2 Security Gate | Owner decisions OD-01…OD-16 answered (2026-09-26). Money and security gates reviewed independently each round (records in `docs/decisions/reviews/`, history in DECISION-LOG). Security PASS on `899b81b`, `f15211d`, `4ecd4dc`; both BLOCK on `bda6c2f`, `c57d282`, `c2861c0`, `dfaad40` and `df23740` for test gaps only (no code defect); on `49743f5` and `d8554fe` money PASS, security BLOCK; on `6538f5b` both BLOCK (reconciliation amount awareness; same-tenant ledger booking FK — test gaps only), fixed on `phase0/money-fix-15`; confirmation of the final SHA by both reviewers pending |
| Production | Does not exist; nothing deployed |

## 2. Resume procedure (any new session)

1. `git status`, `git log --oneline -20`, `git branch -a`, `git worktree list`.
2. Read `CLAUDE.md`, this file, and the last 10 entries of `docs/decisions/DECISION-LOG.md`.
3. Check `docs/decisions/reviews/` for the latest gate review and its SHA.
4. Verify the brand manifest: `sha256sum -c brand/MANIFEST.sha256` (once assets exist).
5. Continue from the "Next safe action" below; never restart or redesign accepted work.

## 3. Next safe action

Owner decisions OD-01…OD-16 are answered and G1 has passed. Remaining for Phase 0:

1. Independent money and security confirmation reviews PASS on the same frozen SHA
   (see the latest record in `docs/decisions/reviews/`).
2. Owner applies the Phase-0 patch series to `D:\tripper-ticket-platform` (history
   preserved) and runs `scripts/verify-phase0.ps1 -ExpectedPhase0Commit <final SHA>`:
   repository, logos byte-identical to the originals, `.gitattributes` binary rule,
   `brand/MANIFEST.sha256`, owner decisions recorded, clean working tree.
3. Only after both: start Batch 1 (DELIVERY-ROADMAP §2). No application code before.

## 4. Disaster recovery (target, from G3 onward)

- **Residency (OD-01): every copy of data stays in the approved EU Frankfurt region** —
  primary database, replicas, base backups, WAL archive, object storage, bucket
  replicas/versions, logs, traces, error tracking. "Off-host" means a separate account,
  availability zone or provider **within Frankfurt**. Any secondary region requires a new
  owner decision.
- PostgreSQL: daily encrypted base backup + continuous WAL archiving to off-host storage
  in Frankfurt; targets RPO ≤ 15 min, RTO ≤ 4 h (to confirm with owner).
- Object storage: versioned bucket with off-host replication **within Frankfurt**.
- Erasure survives restore (OD-13): per-subject data keys are wrapped by an EU key-management
  key; an append-only **erasure tombstone log** (subject id, key destroyed at, records
  redacted) is replayed by the restore runbook before the restored system reopens, so a
  restore never resurrects erased personal data. The tombstone log and the key-destruction
  records live **outside the database restore scope** (EU key-management audit log plus a
  separate append-only store in Frankfurt), so restoring an older database backup can
  neither bring back a destroyed key nor lose later tombstones.
- Secrets: secret manager with documented rotation; break-glass procedure stored offline.
- Restore drill: monthly on staging; mandatory before MVP 1 release (DEFINITION-OF-DONE §3).
- Runbooks live in `docs/runbooks/` (restore, secret rotation, incident response,
  job backlog, RLS denial spike).
