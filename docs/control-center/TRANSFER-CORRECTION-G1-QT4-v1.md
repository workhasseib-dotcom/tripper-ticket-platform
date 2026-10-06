# TRANSFER-CORRECTION-G1-QT4-v1 — actual G1 review conditions · Q-T4 reopened · corrected owner-direct texts

> **SUPERSEDED IN PART 2026-10-06T21:53Z by OWNER-DECISION-CHECKPOINT-MANUAL-v1:** the permit checkpoint is selected manually by Ops; no automatic checkpoint routing, no G5 resolver. Texts here that mention automatic checkpoint routing or the resolver must not be sent.

Recorded: 2026-10-06T21:46Z (UTC) · Controller · Authority: owner "CONTROLLER CORRECTION — G1 CONDITIONS + Q-T4"
Corrects TRANSFER-G3-G4-RELEASE-v1 §2 (G1 conditions "not listed"), §6 (Q-T4 wrongly marked CLOSED) and its appendix texts §A2 / §G.
No Production write. Theme + Content OS HOLD.

## 1. G1 review — carried deployment conditions (Lane E; NOT the same as G2 M1/M2/M3)
G1 candidate 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 · PB107_G1_REVIEW_RESULT = REVIEW_GO_CONDITIONAL · blocking 0 · no G1 code change required.

| ID | Condition | What it requires |
|---|---|---|
| **G1-M1 / I-A** | NON-WOO ORIGIN INVARIANT | For the Woo / T1 public launch: `travelhub-quotation` stays **INACTIVE**; `TRAVELHUB_TRANSFER_CHANNELS` stays **undefined or empty**. If either becomes active / non-empty → a separately reviewed permit authority for non-Woo origins is required before continuing. |
| **G1-M2 / I-B** | BOOKING-STATUS GUARD INVARIANT | While T1 1.0.7 is live: `travelhub-booking-status` active; exact G1 runtime hashes match; booking-status migration ledger row exists; both booking-status tables exist; DispatchGuard on all three eligibility filters; priority exactly **1000**. If the guard is ever absent → stop; audit every transfer assignment made during the gap; rollback never removes booking-status alone. |
| **G1-M3** | FAIL-CLOSED OPS RUNBOOK | For denials with no trustworthy sealed evidence / no in-system release: documented Ops procedure — contact customer; rebook where appropriate; or free-cancel / cancel outside dispatch; never bypass the guard. Must exist **before launch**. |

These are carried G1 deployment conditions. They sit **alongside** G2 M1/M2/M3 and do not replace them.

Where they bite (controller placement, not owner text):
- G1-M1: checked read-only in the W-RUNTIME prep baseline (text E2 item 5) and again at pre-flight and before Public Booking ON.
- G1-M2: W-RUNTIME post-install acceptance checks + the rollback rule; the guard check stays part of every later window's pre-flight while T1 1.0.7 is live.
- G1-M3: docs; added to Lane B's docs-only scope in text A2 (same Ops runbook family as runbook 14). Owner adopts it with M3.

## 2. Q-T4 — REOPENED (not answered by the owner)
Q-T3 stays CLOSED (passport image + full name + nationality for EVERY passenger).

**Q-T4:** For a permit-required journey whose direction is neither provably toward Luxor nor provably toward Cairo, should the system:
CHECKPOINT_UNRESOLVED → PENDING_PERMIT → no automatic checkpoint selection → Ops resolves manually?
Recommended: APPROVED. Status: **OPEN** until the owner answers explicitly.

Until answered, Lane B and the G5 resolver treat this as **proposed behaviour, marked PENDING OWNER Q-T4** — no lane records it as decided.

## 3. Updated W-RUNTIME blockers
Blockers 1–9 + 1a / 1b as in TRANSFER-G3-G4-RELEASE-v1 §7, with:
- 1b: G1 review recorded **with its three conditions** (this record).
- 1c (new): G1-M1 invariant true on live (quotation inactive; channels constant undefined / empty) — prep baseline, then fresh at pre-flight.
- Acceptance (new): G1-M2 checks pass immediately after install; any failure → stop + rollback per G1-M2 (never booking-status alone).
- Before Public Booking ON (not W-RUNTIME): G1-M3 runbook adopted.

---

# Appendix — corrected owner-direct texts (supersede TRANSFER-G3-G4-RELEASE-v1 §A2 / §C2 / §E2 / §F)

## §A3 — Lane B
```
OWNER DIRECT — LANE B RELEASE (G2 conditions + G1-M3 + G5 docs). This message is my authority. The Lane E result is real: I
relayed it to the controller myself; you do not need a local copy of the review document or of any Control Center commit.
Dashboard events: YES, you may post.

G2 review result (Lane E): PB107_G2_REVIEW_RESULT = REVIEW_GO_CONDITIONAL · candidate c9fd893090272897728b84e9308ee6f6d681c756 ·
blocking findings 0 · no runtime or code change required before W-RUNTIME. c9fd8930 stays frozen. Your STOP-for-Lane-E is
lifted for the docs work below only. Topology is settled: c9fd8930 is a separate tooling lineage; W-RUNTIME payload 23/23 MATCH
vs 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9.

DOCS ONLY:
M1: rollback-wruntime.sh --t1-only must require and prove T2 OFF first, or run t2-off.sh together with it. Hard precondition.
M2: gated recovery procedure, or explicit owner-decision recovery path, out of PASS_T1_ONLY / MIXED. Clone-only plain cp is
    NOT allowed in Production.
M3: adoption copy of Ops runbook 14 + the booking-status Ops page procedure. I adopt them; you do not.
G1-M3 (G1 review condition, same Ops runbook family): fail-closed Ops procedure for denials with no trustworthy sealed evidence /
    no in-system release — contact the customer; rebook where appropriate; or free-cancel / cancel outside dispatch; NEVER bypass
    the guard. I adopt it before launch.
G1-M2 rollback rule — state it in the W-RUNTIME rollback docs: rollback must never remove travelhub-booking-status alone; if the
    guard is ever absent while T1 1.0.7 is live → stop and audit every transfer assignment made during the gap.
G5 permit / passport procedure:
  - Checkpoint shown to Ops by a separate G5 Ops-only checkpoint resolver: toward Luxor = SAFAGA CHECKPOINT; toward Cairo =
    EL GOUNA CHECKPOINT. Never ask the customer or Ops to choose it when the route determines it.
  - Direction neither provably toward Luxor nor provably toward Cairo: write the PROPOSED handling — CHECKPOINT_UNRESOLVED →
    PENDING_PERMIT → no automatic checkpoint selection → Ops resolves manually — and mark it "PENDING OWNER Q-T4". I have not
    decided it yet.
  - Required data: passport image, full passenger name and nationality FOR EVERY PASSENGER IN THE VEHICLE; hotel; room
    number(s); movement date; movement time; vehicle details; driver details.
  - Passport images only via DocumentVault / secure-document path. Never in order notes, free text, logs, email, public URLs
    or ordinary WordPress media. Booking-status audit keeps reason / status references only.
  - Keep D-A (PENDING_PERMIT / UNRESOLVED_REGION_PERMIT_FALLBACK) and T10 (PERMIT_AT_RISK / PERMIT_REFUSED).
  - Runbook line: "Assignment denied → check Booking status (Ops)."
Boundary: no change to the 23-row payload, tools/release/step15/** code, G1 booking-status or T1 runtime files. No Production. No tag.
Output: small docs-only delta on top of c9fd8930; frozen SHA; `git diff --stat c9fd8930..HEAD` = docs paths only. Post one
event (plus the G2 freeze event for c9fd8930 if never posted). Then STOP for a Lane E targeted review of that docs delta only.
```

## §C3 — Lane C, G4 release
```
OWNER DIRECT — LANE C, G4 RELEASE. Topology proof accepted (PASS). G1 = REVIEW_GO_CONDITIONAL on 5048bc0f (Lane E, relayed by
me; your G1_REVIEW_RECORD_NOT_LOCAL only means your clone lacks the document — the review stands). Its carried conditions are
G1-M1 (travelhub-quotation INACTIVE, TRAVELHUB_TRANSFER_CHANNELS undefined/empty), G1-M2 (booking-status guard invariant) and
G1-M3 (fail-closed Ops runbook). G4 must not weaken any of them.

Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9.
git -C D:/travelhub-platform worktree add -b transfer/pb-g4-successor D:/travelhub-platform-worktrees/transfer-g4-public-booking 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9
(path must not exist). Do NOT merge c9fd8930. Read c9fd8930 only for the protected-path list and the W-RUNTIME payload hashes.

Scope: Public Booking UX successor; < 4 h journeys visibly REQUEST_ONLY before submit + Ops-confirmation UX; T1 "request received"
→ clear customer request-confirmation states; no Book / instant-confirm wording on request-only; public prices from the runtime
engine / approved launch rates (G3 source; until G3 freezes use reviewed R3 routes 639d2238… and pin the source at freeze —
invent nothing); classes Sedan · Comfort · Minivan · Minibus · Coach. Permit capture: passport image + full name + nationality for
EVERY passenger; passport images via DocumentVault only. Do not build checkpoint derivation here — that is a separate G5 resolver.
G4 must not activate travelhub-quotation or define / populate TRAVELHUB_TRANSFER_CHANNELS (G1-M1), and must not touch DispatchGuard
or booking-status (G1-M2).

Protected (untouched): G1 booking-status files, T1 files, G2 23-row payload paths, tools/release/step15/**. At freeze:
`git diff --name-only 5048bc0f..HEAD` ∩ protected = empty and every payload path still matches its payload hash — put both in the
freeze event. Tests + passport/PII scan; no real PII or secrets in Git. No Production. No tag. Freeze → one event → STOP for Lane E.
```

## §E3 — read-only lane
```
OWNER DIRECT — READ-ONLY W-RUNTIME PREPARATION BASELINE. I authorize the following, READ-ONLY, now. Preparation only; not a
W-RUNTIME window; grants no write. Dashboard event: YES, one.

Production SSH scope (read-only): read and hash files; read-only wp-cli queries (get / list only, plus `wp config get` for the one
constant in item 5). Forbidden: any write, plugin / theme / option / meta / post / term change, wp-cli commands that write, wp eval,
cron run, cache flush, maintenance file, production_lock, file creation or edit on the server (capture output locally). Do not
print wp-config.php or any other secret. Do not open, edit or save order #457, its Booking or its Ops job.

1. Fresh manifest: sha256 per file for wp-content/plugins/travel* + wp-content/mu-plugins; manifest sha256; per-file drift vs the
   last pinned manifest d19a79de…; AND compare the 8 pre-existing files of the G2 W-RUNTIME payload against their payload PRE
   hashes (= 8fb22f70 blobs; list in c9fd8930 wruntime-payload.txt, from Lane C) → MATCH / MISMATCH per file.
2. Order #457 fingerprint, v2 method only → expected f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb. Never v1.
3. Regions 62–74: live IDs and names vs the frozen G1 source travelhub-booking-status/data/location-regions.json (sha256
   88359a049c82529d8bea1d41820a811ea4d8f95e2244dbde64464fd99ad11092) and src/Region/LocationRegions.php (sha256
   58a6400cedce9da6c6939798c41d8a849334dcee0a66624504da58750c75f764) → MATCH / MISSING / EXTRA per id. Permit flags: compare only
   if that source defines them; otherwise record live values and report NO_CANONICAL_EXPECTATION.
4. State: T2 ON / OFF; Transfer Booking public ON / OFF; proxy ID (expect 458); maintenance file yes / no.
5. G1-M1 invariant: travelhub-quotation status (expect inactive or not installed); TRAVELHUB_TRANSFER_CHANNELS
   (`wp config get TRAVELHUB_TRANSFER_CHANNELS --type=constant`; expect undefined or empty). Report the value only if empty /
   undefined; otherwise report "NON-EMPTY" without printing it.
No PII — counts and hashes only. One dashboard event "w-runtime-prep-baseline-<UTC>" (workstream booking, production_mutation
false). Then STOP. It will be re-run at window pre-flight.
```

## §F3 — new Lane F session, first message
```
OWNER DIRECT — LANE F, G3 RELEASE. Topology proof PASSED; base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9. Use brief v2 only (v1 is
superseded). The common git dir is D:/travelhub-platform/.git. Dashboard events: YES. G1 conditions G1-M1/G1-M2 must not be
weakened: G3 never activates travelhub-quotation, never sets TRAVELHUB_TRANSFER_CHANNELS, never touches booking-status / DispatchGuard.

LANE F — G3 (Transfer / Public Booking go-live). Controller brief LANE-F-G3-START-BRIEF-v2
(Control Center branch claude/nice-hawking-0er2ht). Owner authorized G3; G3 = reviewed + frozen; installed later in W-RATES only.

NO PRODUCTION. No wp-admin, DB, SSH, backup keys or application passwords in this session. No tag. No real PII or secrets in Git.

0. READ-ONLY PRE-CHECKS (any failure -> STOP and report; do not choose another base):
   CANON = git -C D:/travelhub-platform-worktrees/backend-core rev-parse --path-format=absolute --git-common-dir
   git -C <CANON> rev-parse --verify 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9^{commit}            (G1 head 5048bc0f…)
   git -C <CANON> merge-base --is-ancestor 47055a4d7fdb4304c7042896858e26816cb7035d 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9   (must succeed)
   c9fd8930 (G2 Step15 tooling) is a SEPARATE history: never check it out as base, never merge it. Read it only by SHA:
     git -C <CANON> show c9fd893090272897728b84e9308ee6f6d681c756:<G2 payload manifest>  -> protected path list + hashes
   test ! -e D:/travelhub-platform-worktrees/transfer-g3-rates
   Locate lane-f/pricing-v2-r3/ (former Lane F output). Verify:
     sha256(routes-r3.csv) = 639d22389d224647ba2ce072a8a8d45420401e9702cfd84c1693ec7728535121
     sha256(SHA256SUMS)    = 3e257b79cff569b48116502b0345ecdcfd006c9ffd13f18012e98285c3d76740 and sha256sum -c = 10/10 OK
   Report the resolved CANON path and the r3 directory path.

1. WORKTREE
   git -C <CANON> worktree add -b transfer/g3-rates-r3 D:/travelhub-platform-worktrees/transfer-g3-rates 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9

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
5. FREEZE: commit, frozen SHA + tree, SHA256SUMS of the package, diff stat vs 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 proving only new G3 paths changed;
   `git diff --name-only 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9..HEAD` ∩ protected set = EMPTY, and every G2 payload path still matches its payload hash.
   Post dashboard event "pricing-g3-frozen-<UTC>" (status WAITING, production_mutation false). Then STOP for Lane E.
Any stop condition -> STOP. Do not improvise workarounds.
```

## §G — G5 checkpoint resolver
TRANSFER-G3-G4-RELEASE-v1 §G stays valid with one correction: the "unsupported / ambiguous / unprovable → CHECKPOINT_UNRESOLVED"
behaviour is implemented as PROPOSED and labelled "PENDING OWNER Q-T4" until the owner answers; the resolver is not frozen for
review as final until Q-T4 is answered.
