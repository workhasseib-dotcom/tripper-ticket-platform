# TRANSFER-G3-G4-RELEASE-v1 — topology PASS · G1 review record · G3 / G4 released · G5 checkpoint resolver · Q-T3 / Q-T4 closed

> **SUPERSEDED IN PART 2026-10-06T21:53Z by OWNER-DECISION-CHECKPOINT-MANUAL-v1:** the permit checkpoint is selected manually by Ops; no automatic checkpoint routing, no G5 resolver. Texts here that mention automatic checkpoint routing or the resolver must not be sent.

> **CORRECTED 2026-10-06T21:46Z by TRANSFER-CORRECTION-G1-QT4-v1:** Q-T4 is NOT closed (reopened); the G1 conditions are G1-M1 / G1-M2 / G1-M3 (not "not listed"); texts §A2 and §G are superseded by the corrected texts there. Do not send §A2 / §G from this file.

Recorded: 2026-10-06T21:39Z (UTC) · Controller · Authority: owner "TOPOLOGY PROOF ACCEPTED — RELEASE G3/G4" + "OWNER DECISION — Q-T3"
No Production write. production_lock FREE. Theme + Content OS HOLD.

## 1. Topology proof = PASS
Evidence: dashboard event booking-topology-proof-20261006T213259Z (Lane C session_01DRcUboqapYCZwSbFR3mtNP, AGENT_DIRECT,
production_mutation false; read-only, no checkout / commit). Owner accepted.

| Item | Result |
|---|---|
| Common git dir | D:/travelhub-platform/.git |
| Runtime lineage | 47055a4d → b38f0dbf → 226b5d0b → **5048bc0f40538e29ab1d0fcd1398b942ff17f8e9** |
| G2 tooling lineage | a6562049 → … → c9fd893090272897728b84e9308ee6f6d681c756 (47055a4d NOT an ancestor) |
| merge-base(5048bc0f, c9fd8930) | b1111b55f36a28def5c8cc8d2e3fa43d6ba5df1d |
| G2 W-RUNTIME payload (wruntime-payload.txt) | **23 / 23 MATCH** vs 5048bc0f (6 C + 15 B + 2 T); no changed runtime file outside the payload |
| Payload PRE hashes | = 8fb22f70 blobs, 8 / 8 match; 15 rows have no PRE (new files) |
| Region authority (G1) | travelhub-booking-status/data/location-regions.json sha256 88359a049c82529d8bea1d41820a811ea4d8f95e2244dbde64464fd99ad11092 · src/Region/LocationRegions.php sha256 58a6400cedce9da6c6939798c41d8a849334dcee0a66624504da58750c75f764 (ids 62–74), consumed by T1 classify() (TIV 72335bde, handler 1390837c) |
| Checkpoint derivation | CHECKPOINT_DERIVATION_NOT_PRESENT in frozen G1 / T1 |

c9fd8930 is a separate Step15 tooling lineage. It is never merged into G1, G3 or G4.

**Controller note — PRE hashes:** the payload expects the 8 pre-existing live files to equal the 8fb22f70 blobs. The read-only
baseline must therefore compare the fresh live manifest against those 8 PRE hashes (in addition to d19a79de). Any mismatch is a
W-RUNTIME STOP.

## 2. G1 review record
| Field | Value |
|---|---|
| Record | PB107_G1_REVIEW_RESULT = **REVIEW_GO_CONDITIONAL** |
| Candidate | 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 |
| Blocking | 0 · no G1 code change required |
| Source | owner relay of the independent Lane E result |
| Distinction | Lane C's **G1_REVIEW_RECORD_NOT_LOCAL** means only that its local clone does not hold the review document. It does **not** invalidate the completed, owner-relayed Lane E review. |
| Gap | the G1 review's conditions (it is CONDITIONAL) are not in the Control Center — see §7 owner input |

## 3. G4 RELEASED
Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 · worktree D:/travelhub-platform-worktrees/transfer-g4-public-booking · branch
transfer/pb-g4-successor · Lane C session_01DRcUboqapYCZwSbFR3mtNP. c9fd8930 read-only only, for the protected-path list and the
W-RUNTIME payload hashes. Protected: G1 booking-status files, T1 files, G2 23-row payload, tools/release/step15/**.
Order text: Appendix §C2.

## 4. G3 RELEASED
Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 · worktree D:/travelhub-platform-worktrees/transfer-g3-rates · branch
transfer/g3-rates-r3 · **new Lane F session (owner starts)**. LANE-F-G3-START-BRIEF-v2 only (v1 superseded). Scope unchanged:
R3 runtime package, Comfort configuration, Coach 17–40, non-arrival booster EUR 2, W-RATES runbook. No overlap with the protected set.
Order text: Appendix §F.

## 5. G5 — Ops checkpoint resolver (new, isolated)
Owner rule: do NOT reopen or modify G1 / T1. Build a **small isolated Ops-only read-only resolver** under G5, Lane E reviewed.

| Rule | |
|---|---|
| Toward Luxor | SAFAGA CHECKPOINT |
| Toward Cairo | EL GOUNA CHECKPOINT |
| Unsupported / ambiguous / unprovable direction — incl. Aswan, Sinai, reverse journeys, any other direction until an owner rule exists | **CHECKPOINT_UNRESOLVED** → booking stays / routes through PENDING_PERMIT → Ops resolves manually → no automatic selection |

Must: derive only from existing route / location / direction facts (reading the frozen G1 region data read-only); display to Ops
only; never modify T1 sealed evidence, booking-status decisions or customer confirmation status; never write passport data;
never invent a checkpoint; write nothing (pure derive-and-display; any persistence would be a separate gate).

| | |
|---|---|
| Lane | **Lane C**, separate worktree D:/travelhub-platform-worktrees/transfer-g5-checkpoint-resolver, branch transfer/g5-checkpoint-resolver, base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9 |
| Sequencing | starts after the G4 freeze (one candidate at a time per lane). If the owner wants it in parallel, a new "Lane C2" session takes the same order text unchanged |
| Review | Lane E, own freeze, own review |
| Install window | not W-RUNTIME, not W-RATES; decided at SHADOW planning |
| Order text | Appendix §G |

## 6. Owner decisions closed
- **Q-T3 CLOSED — APPROVED:** passport image + full passenger name + nationality are required **for every passenger in the vehicle**, not lead traveller only. DocumentVault only; never in order notes, free text, logs, email, public URLs or ordinary WordPress media.
- **Q-T4 CLOSED — by owner G5 rule (§5):** unsupported / ambiguous / unprovable direction → CHECKPOINT_UNRESOLVED → PENDING_PERMIT → Ops manual; no automatic selection.

## 7. W-RUNTIME blockers (updated)
| # | Blocker | State |
|---|---|---|
| 1 | M1 / M2 / M3 closed | OPEN (Lane B docs; owner adoption) |
| 1a | Topology proof incl. payload consistency | **CLOSED** (PASS 21:32:59Z, 23/23 MATCH) |
| 1b | G1 review recorded | **CLOSED** (REVIEW_GO_CONDITIONAL, owner relay) — its conditions to be listed (owner input) |
| 2 | Owner W-RUNTIME authorization | OPEN |
| 3 | Labelled THC-Ops snapshot | OPEN (pre-flight) |
| 4 | Fresh manifest pinned — now also vs payload PRE hashes (8 rows = 8fb22f70 blobs) | OPEN |
| 5 | #457 v2 = f316451a…8ccb | OPEN |
| 6 | Live region check vs location-regions.json 88359a04 / LocationRegions.php 58a6400c | OPEN |
| 7 | Comfort configuration ready (= G3 reviewed + frozen) | OPEN |
| 8 | Pricing R3 runtime ready (= G3 reviewed + frozen) | OPEN |
| 9 | core-contracts-v1.0.7 tag after review PASS | OPEN — target commit = the contracts 1.0.7 commit in the 5048bc0f lineage; created by Lane C only on controller authorization |

---

# Appendix — owner-direct texts (send in each lane's own chat)

## §A2 — Lane B (supersedes TRANSFER-RECONCILIATION-v1 §A)
```
OWNER DIRECT — LANE B RELEASE (G2 conditions + G5 docs). This message is my authority. The Lane E result is real: I relayed it
to the controller myself; you do not need a local copy of the review document or of fd48613. Dashboard events: YES, you may post.

G2 review result (Lane E): PB107_G2_REVIEW_RESULT = REVIEW_GO_CONDITIONAL · candidate c9fd893090272897728b84e9308ee6f6d681c756 ·
blocking findings 0 · no runtime or code change required before W-RUNTIME. c9fd8930 stays frozen. Your STOP-for-Lane-E is
lifted for the docs work below only. Topology is settled: c9fd8930 is a separate tooling lineage; payload 23/23 MATCH vs
5048bc0f40538e29ab1d0fcd1398b942ff17f8e9.

DOCS ONLY:
M1: rollback-wruntime.sh --t1-only must require and prove T2 OFF first, or run t2-off.sh together with it. Hard precondition.
M2: gated recovery procedure, or explicit owner-decision recovery path, out of PASS_T1_ONLY / MIXED. Clone-only plain cp is
    NOT allowed in Production.
M3: adoption copy of Ops runbook 14 + the booking-status Ops page procedure. I adopt them; you do not.
G5 permit / passport procedure:
  - Checkpoint shown to Ops by the separate G5 Ops-only checkpoint resolver: toward Luxor = SAFAGA CHECKPOINT; toward Cairo =
    EL GOUNA CHECKPOINT. Never ask the customer or Ops to choose it when the route determines it.
  - Unsupported / ambiguous / unprovable direction (incl. Aswan, Sinai, reverse journeys, anything else until I give a rule)
    → CHECKPOINT_UNRESOLVED → booking stays PENDING_PERMIT → Ops resolves manually. No automatic selection.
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

## §C2 — Lane C, G4 release
```
OWNER DIRECT — LANE C, G4 RELEASE. Topology proof accepted (PASS). G1 = REVIEW_GO_CONDITIONAL on 5048bc0f (Lane E, relayed by
me; your G1_REVIEW_RECORD_NOT_LOCAL only means your clone lacks the document — the review stands).

Base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9.
git -C D:/travelhub-platform worktree add -b transfer/pb-g4-successor D:/travelhub-platform-worktrees/transfer-g4-public-booking 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9
(path must not exist). Do NOT merge c9fd8930. Read c9fd8930 only for the protected-path list and the W-RUNTIME payload hashes.

Scope: Public Booking UX successor; < 4 h journeys visibly REQUEST_ONLY before submit + Ops-confirmation UX; T1 "request received"
→ clear customer request-confirmation states; no Book / instant-confirm wording on request-only; public prices from the runtime
engine / approved launch rates (G3 source; until G3 freezes use reviewed R3 routes 639d2238… and pin the source at freeze —
invent nothing); classes Sedan · Comfort · Minivan · Minibus · Coach. Permit capture: passport image + full name + nationality for
EVERY passenger, passport images via DocumentVault only. Do not build checkpoint derivation here — that is the separate G5 resolver.

Protected (untouched): G1 booking-status files, T1 files, G2 23-row payload paths, tools/release/step15/**. At freeze:
`git diff --name-only 5048bc0f..HEAD` ∩ protected = empty and every payload path still matches its payload hash — put both in the
freeze event. Tests + passport/PII scan; no real PII or secrets in Git. No Production. No tag. Freeze → one event → STOP for Lane E.
After that STOP, wait for my G5 resolver message (§G).
```

## §F — new Lane F session, first message
Send LANE-F-G3-START-BRIEF-v2 §A with `<G1_FULL_SHA>` = 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9, preceded by:
```
OWNER DIRECT — LANE F, G3 RELEASE. Topology proof PASSED; base 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9. Use brief v2 only (v1 is
superseded). Note: the common git dir is D:/travelhub-platform/.git.
```

## §G — Lane C (or Lane C2), G5 checkpoint resolver — send after G4 freezes
```
OWNER DIRECT — G5 OPS CHECKPOINT RESOLVER. Do NOT reopen or modify G1 or T1.
git -C D:/travelhub-platform worktree add -b transfer/g5-checkpoint-resolver D:/travelhub-platform-worktrees/transfer-g5-checkpoint-resolver 5048bc0f40538e29ab1d0fcd1398b942ff17f8e9

Build a SMALL, ISOLATED, OPS-ONLY, READ-ONLY resolver (separate plugin / module, new paths only) that derives and displays the permit
checkpoint to Ops only:
- toward Luxor → SAFAGA CHECKPOINT; toward Cairo → EL GOUNA CHECKPOINT.
- Derive only from existing route / location / direction facts; read the frozen G1 region data (location-regions.json 88359a04,
  LocationRegions.php 58a6400c) read-only. Express the derivation as an explicit, reviewable table; list exactly which origin /
  destination facts count as "toward Luxor" and "toward Cairo".
- Anything unsupported, ambiguous or unprovable — incl. Aswan, Sinai, reverse journeys and every other direction — returns
  CHECKPOINT_UNRESOLVED: the booking stays in PENDING_PERMIT and Ops resolves manually. Never pick a checkpoint automatically,
  never invent one.
- Never modify T1 sealed evidence, booking-status decisions or customer confirmation status. Never read, write or display
  passport data. Write nothing (derive + display only). Ops capability check on every display path.
Protected (untouched): G1 booking-status files, T1 files, G2 23-row payload paths, tools/release/step15/**; same freeze proof as G4.
Tests: Luxor → SAFAGA; Cairo → EL GOUNA; Aswan / Sinai / reverse / unknown → CHECKPOINT_UNRESOLVED; no writes; non-Ops sees
nothing; no PII. No Production. No tag. Freeze → one event → STOP for Lane E.
```

## §E2 — read-only lane (supersedes TRANSFER-RECONCILIATION-v1 §E)
```
OWNER DIRECT — READ-ONLY W-RUNTIME PREPARATION BASELINE. I authorize the following, READ-ONLY, now. Preparation only; not a
W-RUNTIME window; grants no write. Dashboard event: YES, one.

Production SSH scope (read-only): read and hash files; read-only wp-cli queries (get / list only). Forbidden: any write, plugin /
theme / option / meta / post / term change, wp-cli commands that write, cron run, cache flush, maintenance file, production_lock,
file creation or edit on the server (capture output locally). Do not open, edit or save order #457, its Booking or its Ops job.

1. Fresh manifest: sha256 per file for wp-content/plugins/travel* + wp-content/mu-plugins; manifest sha256; per-file drift vs the
   last pinned manifest d19a79de…; AND compare the 8 pre-existing files of the G2 W-RUNTIME payload against their payload PRE
   hashes (= 8fb22f70 blobs; Lane C has the list in c9fd8930 wruntime-payload.txt) → MATCH / MISMATCH per file.
2. Order #457 fingerprint, v2 method only → expected f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb. Never v1.
3. Regions 62–74: live IDs and names vs the frozen G1 source travelhub-booking-status/data/location-regions.json (sha256
   88359a049c82529d8bea1d41820a811ea4d8f95e2244dbde64464fd99ad11092) and src/Region/LocationRegions.php (sha256
   58a6400cedce9da6c6939798c41d8a849334dcee0a66624504da58750c75f764) → MATCH / MISSING / EXTRA per id. Permit flags: compare only
   if that source defines them; otherwise record live values and report NO_CANONICAL_EXPECTATION.
4. State: T2 ON / OFF; Transfer Booking public ON / OFF; proxy ID (expect 458); maintenance file yes / no.
No PII — counts and hashes only. One dashboard event "w-runtime-prep-baseline-<UTC>" (workstream booking, production_mutation
false). Then STOP. It will be re-run at window pre-flight.
```
