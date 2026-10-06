# LANE-F G3 start brief — Pricing R3 runtime + Comfort + Coach 17–40 + non-arrival booster — v2

Prepared: 2026-10-06T21:25Z (UTC) · Controller · Supersedes v1 (wrong parent c9fd8930). Authority: owner "OWNER DECISIONS — TRANSFER / PUBLIC BOOKING" (Q-T2 = OPTION 1) + "OWNER INPUT + CONTROLLER RECONCILIATION" (TRANSFER-RECONCILIATION-v1).
**Send only after Lane C's read-only topology proof (TRANSFER-RECONCILIATION-v1 §3.2) has PASSED.** Replace <G1_FULL_SHA> with the full 5048bc0f SHA from that proof.
The owner starts a **new** Remote Control session on the owner machine (title "LANE F — G3"). The old Lane F session
session_015jUpTKCKTXsyGv6X3am8JJ (disconnected, 82 % context) is not reused. Paste §A into the new session as its first message.

## Owner decisions that shape G3
- **Q-T2 = OPTION 1:** G3 counts as ready when it is independently reviewed (Lane E) and frozen. G3 is **installed only in W-RATES**, never inside W-RUNTIME. One change set per Production window.
- Rules: C1/C3 (OWNER-DECISIONS-C1-C3-v1), S5 (OWNER-DECISIONS-S1-S4-S5-v1), T6 (OWNER-DECISIONS-TRANSFER-LAUNCH-v1), D-D engineering decision (OVERNIGHT-RECORDS-v1), PRICING-R3-STATE-v1.

---

## §A — paste-ready brief

```
LANE F — G3 (Transfer / Public Booking go-live). Controller brief LANE-F-G3-START-BRIEF-v1
(Control Center branch claude/nice-hawking-0er2ht). Owner authorized G3; G3 = reviewed + frozen; installed later in W-RATES only.

NO PRODUCTION. No wp-admin, DB, SSH, backup keys or application passwords in this session. No tag. No real PII or secrets in Git.

0. READ-ONLY PRE-CHECKS (any failure -> STOP and report; do not choose another base):
   CANON = git -C D:/travelhub-platform-worktrees/backend-core rev-parse --path-format=absolute --git-common-dir
   git -C <CANON> rev-parse --verify <G1_FULL_SHA>^{commit}            (G1 head 5048bc0f…)
   git -C <CANON> merge-base --is-ancestor 47055a4d7fdb4304c7042896858e26816cb7035d <G1_FULL_SHA>   (must succeed)
   c9fd8930 (G2 Step15 tooling) is a SEPARATE history: never check it out as base, never merge it. Read it only by SHA:
     git -C <CANON> show c9fd893090272897728b84e9308ee6f6d681c756:<G2 payload manifest>  -> protected path list + hashes
   test ! -e D:/travelhub-platform-worktrees/transfer-g3-rates
   Locate lane-f/pricing-v2-r3/ (former Lane F output). Verify:
     sha256(routes-r3.csv) = 639d22389d224647ba2ce072a8a8d45420401e9702cfd84c1693ec7728535121
     sha256(SHA256SUMS)    = 3e257b79cff569b48116502b0345ecdcfd006c9ffd13f18012e98285c3d76740 and sha256sum -c = 10/10 OK
   Report the resolved CANON path and the r3 directory path.

1. WORKTREE
   git -C <CANON> worktree add -b transfer/g3-rates-r3 D:/travelhub-platform-worktrees/transfer-g3-rates <G1_FULL_SHA>

2. HARD BOUNDARY (overlap -> STOP; needs a G2 delta review):
   protected set = every path in the G2 23-row W-RUNTIME payload, tools/release/step15/**, the G1 booking-status runtime
   files, the T1 runtime files (T1 1390837c / TIV 72335bde). Do not alter any of them. Do NOT modify r3 data. Do NOT invent prices, capacities or vehicle fields.

3. DELIVERABLES (new files only, outside the boundary above):
   a) R3 runtime import package: loads routes-r3 (2,285 rows = 1,435 PRICED + 850 REQUEST_ONLY; 287/170 per class
      Sedan, Comfort, Minivan, Minibus, Coach) into the canonical engine rate store.
      - Comfort rows use raw_selling_base; NEVER re-sum raw_components for Comfort (Lane E note 1).
      - REQUEST_ONLY stays REQUEST_ONLY (no price). Jaz Aquaviva HOLD and Kalawy hotel-level REQUEST_ONLY preserved.
      - Exact decimal arithmetic; idempotent; --dry-run; pre/post row counts + content hash; export-current-rates
        before write + tested restore path.
   b) G-CFG-1 Comfort configuration (SUV / MPV / Hyundai H1 class) mapped to the r3 Comfort class: spec + script with
      --dry-run and rollback. Capacity per OWNER-OPERATING-CONTRACT-v3 §7 H1 rules (inside Red Sea zone up to 6 sellable pax;
      leaving the zone 2A+1C; 2A+2C -> PENDING_SECURITY_APPROVAL). Verify where the engine enforces these; if enforcement
      needs a change inside the boundary -> STOP and report. Any vehicle field without a recorded source -> OWNER INPUT placeholder.
   c) G-CFG-2 Coach: live vehicle 82 label "17-35" -> Coach 17–40 and max capacity 35 -> 40; same price (column K), no surcharge.
      Spec + script with --dry-run and rollback.
   d) Booster (T6 / S5 / D-D): Arrival booster FREE; non-Arrival EUR 2 per booster seat, in the canonical engine via
      ChildSeatRule reading per-vehicle meta _thte_child_seat_fee = 2.00 (vehicles 79–82, plus the new Comfort vehicle);
      quote = re-price = cart = book parity tests. Never a public-plugin-only surcharge, never hard-coded.
      If the rule already exists, deliver verification tests + the Comfort-vehicle meta in (b). If code must change inside
      the boundary -> STOP and report.
   e) W-RATES draft runbook: order of (a)(b)(c), backups, dry-run diff, verification reads, rollback. Draft only.

4. TESTS: targeted + engine regression; PII/passport scan; gitleaks on staged files.
5. FREEZE: commit, frozen SHA + tree, SHA256SUMS of the package, diff stat vs <G1_FULL_SHA> proving only new G3 paths changed;
   `git diff --name-only <G1_FULL_SHA>..HEAD` ∩ protected set = EMPTY, and every G2 payload path still matches its payload hash.
   Post dashboard event "pricing-g3-frozen-<UTC>" (status WAITING, production_mutation false). Then STOP for Lane E.
Any stop condition -> STOP. Do not improvise workarounds.
```

## §B — what "ready" means for W-RUNTIME blockers 7 and 8
Blocker 7 (Comfort configuration ready) and blocker 8 (Pricing R3 runtime ready) = the G3 package is frozen and Lane E has returned
PASS / REVIEW_GO on that frozen SHA. Nothing in G3 is installed before W-RATES.
