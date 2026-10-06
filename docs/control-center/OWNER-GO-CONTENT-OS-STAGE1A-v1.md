# OWNER-GO-CONTENT-OS-STAGE1A-v1 — Lane G released for Content OS Stage-1A (local / clone only; immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER GO — RELEASE CONTENT OS STAGE-1A" (chat, received 2026-10-06, before 2026-10-06T13:03:33Z) |
| Basis | CONTENT-OS-STAGE1-PLAN-RECORD-v1 (plan sha256 4ed7deb9…; D1–D6 dispositions; Stage-1A restricted scope) |
| Dispatched | run_once trigger trig_01Pg9aeryH27LYog6zCsW8td → Lane G session_01QReNkaWNueVx8kUwp3obUX at 13:10Z |
| Production | none — no install, no access, no writes |

## Authoritative scope
Worktree `D:/travelhub-platform-worktrees/content-os-lane-g` · branch `content-os/lane-g-v1` · base
`2574c7dcccdbf0ea58073ea28e7997bcdeb409f9`. **Allowed writes only:** `travelhub-content-studio/**`, travelhub-content-studio tests,
`docs/content-os/**`. No other repository path may change.

## External dependencies (stay external)
- **DEP-CONTRACTS-CS1:** schemas defined and tested locally only; travelhub-contracts NOT modified; real activation / migration path
  gated / inactive until the contracts owner registers migration IDs, table ownership and install / activation registration.
- **DEP-ACCESS-CS1:** no creation / registration of the canonical `content_agent` role; `thcs_*` capabilities defined and enforced;
  stand-in / mock roles in local tests only.

## Stage-1A build (as given)
1 bootstrap / versioning · 2 state machine (INGESTED, NORMALIZED, RESEARCHED, DRAFTED, SEO_READY, AEO_READY, GEO_READY, QA_PASS,
EDITOR_APPROVED, SCHEDULED, PUBLISHED, MONITORED, NEEDS_CHANGES, ON_HOLD, REJECTED, DUPLICATE, ARCHIVED, NEEDS_REVALIDATION) ·
3 append-only audit log · 4 human approval lock (no self-approve / publish / delete published) · 5 idempotent import ledger ·
6 JSON / JSONL / Markdown ingestion · 7 duplicate + near-duplicate detection · 8 Source / Evidence Registry, human-only VERIFIED ·
9 unsupported claims block QA_PASS · 10 any commercial price amount blocks QA_PASS · 11 SCHEDULED = planned date only, no automatic
publishing · 12 minimal local API · 13 `thcs_*` capability enforcement · 14 minimal admin review queue · 15 local schema + fixture
installer for tests only. Real activation without platform registration → fail safe / inactive, report
**PLATFORM_REGISTRATION_PENDING**.

## Not authorized
Production · Theme · Transfer · Public Booking · Pricing · Step15 tooling · travelhub-contracts · access-control · mu-plugins · existing
SEO plugins · live front-end SEO output · hreflang integration · automatic publishing · GA4 / GTM · Search Console · live pricing ·
commercial auto-linking. Nothing installed on Production.

## Tests (minimum) and exit
Tests: valid / invalid transitions; approval lock; content_agent cannot approve / publish; audit append-only; import idempotency;
exact and near duplicates; source / evidence requirements; human-only VERIFIED; stale / revalidation; price content blocked from
QA_PASS; SCHEDULED does not auto-publish; role / capability enforcement; installer local-test-only; production activation gated.
Exit: full Stage-1A local regression → `git diff` scope check → freeze → no merge / tag / deploy → dashboard event
**CONTENT_OS_STAGE1A_FROZEN** (candidate / parent / tree SHA, changed files + count, plugin version, schema / tables, `thcs_*` list,
test totals, failures, dependency statuses, Production access 0, writes 0) → STOP for independent Lane E review.
