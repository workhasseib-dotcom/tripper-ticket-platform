# TRANSFER-RECONCILIATION-v1 — G5 permit input · G2/G3/G4 repository topology · direct-release texts

> **SUPERSEDED IN PART 2026-10-06T21:53Z by OWNER-DECISION-CHECKPOINT-MANUAL-v1:** the permit checkpoint is selected manually by Ops; no automatic checkpoint routing, no G5 resolver. Texts here that mention automatic checkpoint routing or the resolver must not be sent.

Recorded: 2026-10-06T21:25Z (UTC) · Controller · Authority: owner "OWNER INPUT + CONTROLLER RECONCILIATION — TRANSFER / PUBLIC BOOKING"
No Production write. production_lock FREE. Theme + Content OS HOLD.

## 1. PERMIT_INPUT_RECORDED (owner input, G5)

**Checkpoint routing — system-derived from route direction (owner text):**
| Direction | Checkpoint |
|---|---|
| toward Luxor | SAFAGA CHECKPOINT |
| toward Cairo | EL GOUNA CHECKPOINT |

Do NOT ask the customer or Ops to choose the checkpoint when the route already determines it.

**Required permit data (owner text):** 1 passport image · 2 full passenger name · 3 nationality · 4 hotel · 5 room number(s) ·
6 movement date · 7 movement time · 8 vehicle details · 9 driver details.

**Security (owner text):** passport image only via the approved DocumentVault / secure-document path. Never in order notes, free
text, logs, email, public URLs or ordinary WordPress media. Booking-status audit trail keeps reason / status references only.

Controller notes (implementation reading, not owner text):
- Source split: 1–5 from the customer (secure upload / form), 6–7 from the booking, 8–9 from the Ops assignment.
- Two points are not covered by the owner text and are put to the owner (§8: Q-T3 passenger scope, Q-T4 directions that map
  to neither checkpoint). Until answered, Lane B writes them as explicit OWNER INPUT fields; nothing is invented.
- Whether the direction → checkpoint derivation already exists in the G1 runtime is **unverified**. If it needs a change in
  G1 booking-status or T1 runtime files → STOP → G2 delta review (it is inside the W-RUNTIME payload boundary).

## 2. What the controller can and cannot verify

The controller container holds only the Control Center repository. None of c9fd8930, 47055a4d, b38f0dbf, 226b5d0b, 5048bc0f,
a6562049 or 2574c7dc exist here (`git cat-file` fails for all), and no lane has posted a G1 / G2 event to the dashboard.
**The repository topology therefore cannot be proven by the controller.** It is proven by a read-only git block run on the
owner machine (§3). Until that block returns the expected results, no G3 or G4 code work starts.

## 3. Topology — governing model (owner model, adopted pending the §3.2 proof)

### 3.1 Model
| Line | Commit | Role | Ancestry |
|---|---|---|---|
| PB107 / G1 runtime | 5048bc0f (G1 head, per owner) — descends from 47055a4d via b38f0dbf, 226b5d0b (to be proven) | runtime that W-RUNTIME installs | Public Booking runtime history |
| G2 Step15 tooling | c9fd8930 | separately reviewed Step15 tooling package (REVIEW_GO_CONDITIONAL) | accepted Phase 4 tooling history (a6562049 line); **NOT** a descendant of 47055a4d / G1 |
| G3 rates / config | new, parent **5048bc0f** | R3 import + G-CFG-1 / G-CFG-2 + booster verification | needs the G1 runtime ancestry (see 3.3) |
| G4 public plugin successor | new, parent **5048bc0f** | Public Booking UX successor | G1 runtime ancestry |

- **c9fd8930 is a separate tooling lineage.** It is never merged into G3 or G4 to create ancestry, and G3 / G4 are never merged into it.
- The c9fd8930 statement in LANE-F-G3-START-BRIEF-v1 and in the 21:13Z Lane C order ("c9fd8930 or the G1 head it contains") was wrong and is **superseded** by this record.

### 3.2 Read-only topology proof (Lane C runs it; no checkout, no commit, no write)
```
CANON=$(git -C D:/travelhub-platform-worktrees/backend-core rev-parse --path-format=absolute --git-common-dir)
for c in 5048bc0f 226b5d0b b38f0dbf 47055a4d c9fd8930 a6562049; do git -C "$CANON" rev-parse --verify "$c^{commit}"; done   # full SHAs
git -C "$CANON" merge-base --is-ancestor 47055a4d 5048bc0f && echo G1_HAS_PB107                                             # expect
git -C "$CANON" log --oneline --ancestry-path 47055a4d..5048bc0f                                                             # expect b38f0dbf, 226b5d0b in path
git -C "$CANON" merge-base --is-ancestor 47055a4d c9fd8930 || echo G2_NOT_DESCENDANT_OF_PB107                                # expect
git -C "$CANON" merge-base --is-ancestor a6562049 c9fd8930 && echo G2_ON_PHASE4_TOOLING_LINE                                 # expect
git -C "$CANON" merge-base 5048bc0f c9fd8930                                                                                 # report common ancestor
git -C "$CANON" branch -a --contains 5048bc0f ; git -C "$CANON" branch -a --contains c9fd8930                                # report
```
Plus the **payload consistency check** (the important one): for every runtime row of the G2 23-row W-RUNTIME payload, the
row's pinned hash (using the payload's own hash algorithm) must equal the same path's content at 5048bc0f
(`git -C "$CANON" show 5048bc0f:<path> | sha256sum`, or `git rev-parse 5048bc0f:<path>` for blob ids). Report each row as
MATCH / MISMATCH / NOT-IN-5048bc0f, and name the commit the payload says its runtime rows were taken from.
Also report: the Lane E review state of 5048bc0f itself (G1), with event or report hash.

**Any deviation from "expect", or any payload row MISMATCH → STOP and report. No base is chosen on a deviation.**

### 3.3 Why G3 takes the G1 runtime parent
W-RUNTIME installs the G1 runtime before W-RATES. G3's importer, configuration scripts and booster parity tests (quote =
re-price = cart = book) must run against the engine that will actually be live at W-RATES, which is the G1 runtime (5048bc0f),
not the tooling line. G3 adds new paths only.

### 3.4 How G2's boundary is enforced across separate histories
G2 is referenced **by SHA and path, read-only** (`git show c9fd8930:<payload manifest>`), never as an ancestor. For G3 and G4:
1. Protected set P = (a) every path in the G2 23-row payload, (b) `tools/release/step15/**`, (c) the G1 booking-status runtime files, (d) the T1 runtime files (T1 1390837c, TIV 72335bde).
2. At freeze: `git diff --name-only 5048bc0f..HEAD` ∩ P must be **empty**; and for every payload path, its content at HEAD must still match the G2 payload hash.
3. Both results go into the freeze event; Lane E checks them. Any non-empty intersection → STOP → G2 delta review.

## 4. Authoritative bases (conditional on §3.2 PASS)

| Gate | Repository | Worktree (new; must not exist) | Branch | Parent | PB107/G1 ancestry |
|---|---|---|---|---|---|
| G3 | canonical repo behind D:/travelhub-platform-worktrees/backend-core | D:/travelhub-platform-worktrees/transfer-g3-rates | transfer/g3-rates-r3 | 5048bc0f (full SHA from §3.2) | required (contains 47055a4d) |
| G4 | same | D:/travelhub-platform-worktrees/transfer-g4-public-booking | transfer/pb-g4-successor | 5048bc0f (full SHA from §3.2) | required (contains 47055a4d) |

G2 c9fd8930: referenced read-only by SHA for the protected-path list and payload hashes. Not an ancestor of either.

## 5. Direct-release texts
The owner sends these **in each lane's own chat** (lanes correctly refuse automation-relayed authority). Texts are in §A–§D of
the appendix below, verbatim.

## 6. Read-only baseline — canonical expectations for regions 62–74
- **Region IDs and names:** the reviewed geo pack — Lane F geo lane commit 8101613ebf0ec9717bf03eb88aec5dffe17f3c78
  (SHA256SUMS ac93346d…; "id mapping 62–74 → nodes / leaf zones"), Lane E REVIEW_PASS (lane-e/REVIEW-RESULT-GEO-DA1-RECHECK-v1.md,
  sha256 b59f82e7…).
- **Permit flags:** no committed expected permit-flag table for 62–74 is recorded in the Control Center. The source must be the
  file that the G1 runtime (5048bc0f) uses for permit / region classification. Lane C names that file + hash in its §3.2 report.
  Until then the read-only lane records live values only and reports **NO_CANONICAL_EXPECTATION** for permit flags — it does not
  invent PASS / FAIL.

## 7. W-RUNTIME blockers — changes
Unchanged list of 9, plus two prerequisites made explicit by this reconciliation:
- 1a. §3.2 topology proof PASS, including the payload consistency check (no MISMATCH).
- 1b. G1 (5048bc0f) Lane E review state recorded (the G2 review covered the tooling package; the runtime it installs needs its own recorded review).

## 8. Owner questions raised by this record
- **Q-T3** — Permit fields 1–3 (passport image, full name, nationality): every passenger in the vehicle, or lead traveller only?
  (PB107-NEXT-GATES B5 said "lead traveller only unless the authority evidence requires more".)
- **Q-T4** — A permit-route booking whose direction is neither toward Luxor nor toward Cairo: recommended fail-closed →
  PENDING_PERMIT, reason code, Ops resolves, no automatic checkpoint.

---

# Appendix — verbatim direct-release texts

## §A — Lane B (session_018YtYUA1FgQ8eohKX9fpvky) — send now
```
OWNER DIRECT — LANE B RELEASE (G2 conditions + G5 docs). This message is my authority; you do not need to verify fd48613.

G2 review result (Lane E): PB107_G2_REVIEW_RESULT = REVIEW_GO_CONDITIONAL · candidate c9fd893090272897728b84e9308ee6f6d681c756 ·
blocking findings 0 · no runtime or code change required before W-RUNTIME. c9fd8930 stays frozen. Your earlier STOP-for-Lane-E
is now lifted for the docs work below only.

Procedure findings to close — DOCS ONLY:
M1: rollback-wruntime.sh --t1-only must require and prove T2 OFF first, or run t2-off.sh together with it. Write it as a hard precondition.
M2: write a gated recovery procedure, or an explicit owner-decision recovery path, out of PASS_T1_ONLY / MIXED. The clone-only
    plain cp approach is NOT allowed in Production.
M3: prepare the adoption copy of Ops runbook 14 + the booking-status Ops page procedure. I adopt them; you do not.
G5: Ops permit / passport procedure with fail-closed handling:
    - Checkpoint is system-derived from direction: toward Luxor = SAFAGA CHECKPOINT; toward Cairo = EL GOUNA CHECKPOINT.
      Never ask the customer or Ops to choose it when the route determines it.
    - Required data: passport image; full passenger name; nationality; hotel; room number(s); movement date; movement time;
      vehicle details; driver details.
    - Passport image only via DocumentVault / secure-document path. Never in order notes, free text, logs, email, public URLs
      or ordinary WordPress media. Booking-status audit keeps reason / status references only.
    - Keep D-A (PENDING_PERMIT / UNRESOLVED_REGION_PERMIT_FALLBACK) and T10 (PERMIT_AT_RISK / PERMIT_REFUSED) handling.
    - Runbook line: "Assignment denied → check Booking status (Ops)."
    - Two items stay as explicit OWNER INPUT placeholders until I answer: (a) whether passport / name / nationality are needed
      for every passenger or the lead traveller only; (b) directions that are neither toward Luxor nor toward Cairo.

Boundary: no change to the 23-row W-RUNTIME payload, tools/release/step15/** code, G1 booking-status runtime files or T1 runtime
files. No Production access. No tag.
Output: a small docs-only delta on top of c9fd8930 (docs 13 / 14 + G5 doc); frozen SHA; `git diff --stat c9fd8930..HEAD`
showing docs paths only. Post one dashboard event (and the G2 freeze event for c9fd8930 if never posted). Then STOP for a
Lane E targeted review of that docs delta only.
```

## §B — Lane C (session_01DRcUboqapYCZwSbFR3mtNP) — STEP 1 now: topology proof only
```
OWNER DIRECT — LANE C, TOPOLOGY PROOF ONLY (no code, no checkout, no commit). You were right to stop: c9fd8930 is the G2
Step15 tooling package on a separate history, not a G1 descendant. Ignore the earlier automated base statement.

Run read-only and report the output verbatim:
1. CANON = git -C D:/travelhub-platform-worktrees/backend-core rev-parse --path-format=absolute --git-common-dir
2. Full SHAs of 5048bc0f, 226b5d0b, b38f0dbf, 47055a4d, c9fd8930, a6562049.
3. merge-base --is-ancestor 47055a4d 5048bc0f (expect YES); log --oneline --ancestry-path 47055a4d..5048bc0f (expect b38f0dbf, 226b5d0b).
4. merge-base --is-ancestor 47055a4d c9fd8930 (expect NO); merge-base --is-ancestor a6562049 c9fd8930 (expect YES);
   merge-base 5048bc0f c9fd8930 (report).
5. Payload consistency: for each runtime row of the G2 23-row W-RUNTIME payload in c9fd8930, compare its pinned hash (payload's
   own algorithm) with the same path at 5048bc0f. Report MATCH / MISMATCH / NOT-IN-5048bc0f per row, and the commit the payload
   says its runtime rows came from.
6. Lane E review state of 5048bc0f (G1): event id or report hash, or "none".
7. The file + hash the G1 runtime uses for region 62–74 permit classification, and whether direction → checkpoint derivation
   (toward Luxor = SAFAGA, toward Cairo = EL GOUNA) already exists in the G1 runtime.
Post one dashboard event "booking-topology-proof-<UTC>". Then STOP. G4 starts only on a separate message from me.
```

## §C — Lane C — STEP 2, only after §B returns all "expect" results and no payload MISMATCH
```
OWNER DIRECT — LANE C, G4 RELEASE. Base = 5048bc0f<full SHA from your topology proof>. Topology proof accepted.

Worktree: git -C <CANON> worktree add -b transfer/pb-g4-successor D:/travelhub-platform-worktrees/transfer-g4-public-booking <5048bc0f full SHA>
(path must not exist). Do NOT merge c9fd8930 or any tooling history. Reference G2 only read-only by SHA for the protected-path list.

G4 scope: Public Booking UX successor; < 4 h journeys visibly REQUEST_ONLY before submit + Ops-confirmation UX; T1 "request
received" → clear customer request-confirmation states; no Book / instant-confirm wording on request-only; public prices from
the runtime engine / approved launch rates (G3 source; until G3 freezes use reviewed R3 routes 639d2238… and pin the source at
freeze — invent nothing); classes Sedan · Comfort · Minivan · Minibus · Coach. Permit data capture follows my G5 input
(passport image via DocumentVault only; checkpoint system-derived from direction). If checkpoint derivation or permit capture
needs a change in G1 booking-status or T1 runtime files → STOP and report.

Protected set (must stay untouched): every G2 23-row payload path, tools/release/step15/**, G1 booking-status runtime files,
T1 runtime files (1390837c / 72335bde). At freeze: `git diff --name-only <base>..HEAD` ∩ protected set = empty, and every payload
path still matches its G2 payload hash — put both in the freeze event.
Tests + passport/PII scan; no real PII or secrets in Git. No Production access. No tag. Freeze → one dashboard event → STOP for Lane E.
```

## §D — Lane F (new session) — after §B PASS
Use LANE-F-G3-START-BRIEF-v2 §A (parent 5048bc0f, not c9fd8930).

## §E — Read-only lane (session_017EQeYESCoWwjS5GiXUHuad) — owner confirmation text
```
OWNER DIRECT — READ-ONLY W-RUNTIME PREPARATION BASELINE. I authorize the following, READ-ONLY, now. This is preparation only;
it is not a W-RUNTIME window and grants no write.

Production SSH scope (read-only): read and hash files; run read-only wp-cli queries (get / list only). Forbidden: any write,
plugin / theme / option / meta / post / term change, wp-cli commands that write, cron run, cache flush, maintenance file,
production_lock, file creation or edit on the server (capture all output on the local machine, not on the server).
Do not open, edit or save order #457, its Booking or its Ops job in wp-admin.

Produce, with UTC timestamps:
1. Fresh manifest: sha256 per file for wp-content/plugins/travel* + wp-content/mu-plugins; manifest sha256; per-file drift
   versus the last pinned manifest d19a79de….
2. Order #457 fingerprint with the v2 method only (as used for F-457-FP-1). Expected
   f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb → MATCH / MISMATCH. Never compute or compare v1.
3. Regions 62–74, read-only: live ID, name and permit flag for each. Compare IDs / names with the reviewed geo pack
   (lane-f geo lane 8101613e, SHA256SUMS ac93346d…, id mapping 62–74). Permit flags: if no committed canonical permit-flag
   table is identified, record live values and report NO_CANONICAL_EXPECTATION — do not invent PASS / FAIL.
4. State: T2 ON / OFF; Transfer Booking public ON / OFF; proxy ID (expect 458); maintenance file present yes / no.
No PII in output — counts and hashes only.
Post exactly one dashboard event "w-runtime-prep-baseline-<UTC>" (workstream booking, production_mutation false). Then STOP.
It will be re-run at window pre-flight.
```
