# OWNER-DECISION-CHECKPOINT-MANUAL-v1 — permit checkpoint selected manually by Operations (Q-T4 CLOSED)

> **AMENDED 2026-10-06T22:11Z by OWNER-INPUT-G5-OPERATING-FLOW-v1:** "DocumentVault-only" is wrong — DocumentVault does not provide the storage; dependency SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED. A2-final / C2-final must be followed by the §B-amend / §C-amend texts there.

Recorded: 2026-10-06T21:53Z (UTC) · Controller · Authority: owner "OWNER DECISION — PERMIT CHECKPOINT SELECTION"
**Supersedes** the automatic checkpoint routing in TRANSFER-RECONCILIATION-v1 §1 (direction → SAFAGA / EL GOUNA), the G5 checkpoint
resolver in TRANSFER-G3-G4-RELEASE-v1 §5 / §G, and texts §A3 / §C3 of TRANSFER-CORRECTION-G1-QT4-v1. No Production write.

## 1. Final rule (owner text)
- The permit checkpoint is selected **manually by OPERATIONS**.
- The system must NOT automatically choose SAFAGA CHECKPOINT, EL GOUNA CHECKPOINT or any other checkpoint based on route, direction or destination.
- The system may show Ops the route / direction / destination facts; checkpoint selection remains an Ops decision.

## 2. Permit workflow — every permit-required booking
Ops selects the checkpoint as part of the permit procedure. Required permit data:
passport image, full name and nationality for **EVERY passenger** · hotel · room number(s) · movement date · movement time ·
vehicle details · driver details · **checkpoint selected by Ops**.
Passport images DocumentVault-only; never in order notes, free text, logs, email, public URLs or ordinary WordPress media.

## 3. System behaviour
- No checkpoint selected yet → Ops state remains **PENDING_PERMIT**. No dispatch bypass. No automatic checkpoint guess. No customer-side checkpoint selection.
- T10 unchanged: PENDING_PERMIT → PERMIT_AT_RISK → PERMIT_REFUSED.

## 4. Q-T4 — CLOSED by this decision
The "direction neither toward Luxor nor Cairo" question no longer exists: no direction is ever auto-mapped; Ops selects the
checkpoint for every permit-required booking.

## 5. G5 scope — updated
| Item | Owner | Notes |
|---|---|---|
| Ops permit / passport procedure incl. manual checkpoint selection, required data (§2), PENDING_PERMIT hold (§3), T10, D-A, "Assignment denied → check Booking status (Ops)" | Lane B, docs only (text A2-final) → Lane E targeted review → owner adopts | |
| Place for Ops to record "checkpoint selected by Ops" | **to be determined**: Lane C reports read-only whether one already exists in the 5048bc0f runtime (in text C2-final) | If none exists, a small Ops-only field becomes a separate, Lane E-reviewed change outside G1 / T1 / G2 paths — scoped only after Lane C's report. Not built now. |
| Automatic G5 checkpoint resolver | **CANCELLED** | No Lane C2, no checkpoint-derivation plugin |
| G1 / T1 / G2 payload | unchanged | |

Controller note (consequence, not owner text): since G1 / T1 are not changed, "no checkpoint → stays PENDING_PERMIT, no dispatch"
is enforced by the Ops procedure (and the existing booking-status guard for permit states), not by a new code check on the
checkpoint field. The procedure must say so.

## 6. Lane orders — amended
| Order | Amend? | Why |
|---|---|---|
| Lane B (A2) | **YES → A2-final** | G5 section described automatic routing / Q-T4 placeholder; now manual Ops selection + "checkpoint selected by Ops" field |
| Lane C G4 (C2) | **YES → C2-final** | referred to the G5 resolver; now: G4 must not derive, suggest or let the customer choose any checkpoint; plus read-only report on an existing Ops checkpoint field |
| G5 resolver (§G) | **CANCELLED** | owner decision |
| Read-only baseline (E2) | no | no checkpoint content |
| Lane F G3 (F) | no | no checkpoint content |

---

# Appendix — final owner-direct texts

## A2-final — Lane B
```
OWNER DIRECT — LANE B RELEASE (G2 conditions + G1-M3 + G5 docs, manual checkpoint). This message is my authority. The Lane E result is real: I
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
G5 permit / passport procedure (my FINAL rule — supersedes any automatic checkpoint routing):
  - The permit checkpoint is selected MANUALLY BY OPERATIONS for every permit-required booking. The system must NOT choose
    SAFAGA CHECKPOINT, EL GOUNA CHECKPOINT or any other checkpoint from route, direction or destination. The system may show
    Ops the route / direction / destination facts; the checkpoint choice stays an Ops decision. No customer-side selection.
  - While a permit-required booking has no checkpoint selected, Ops state stays PENDING_PERMIT. No dispatch bypass. No
    automatic guess.
  - Required data: passport image, full passenger name and nationality FOR EVERY PASSENGER IN THE VEHICLE; hotel; room
    number(s); movement date; movement time; vehicle details; driver details; checkpoint selected by Ops.
  - Passport images only via DocumentVault / secure-document path. Never in order notes, free text, logs, email, public URLs
    or ordinary WordPress media. Booking-status audit keeps reason / status references only.
  - Keep D-A (PENDING_PERMIT / UNRESOLVED_REGION_PERMIT_FALLBACK); T10 unchanged: PENDING_PERMIT → PERMIT_AT_RISK → PERMIT_REFUSED.
  - Say plainly in the procedure that "no checkpoint → stays PENDING_PERMIT" is enforced by this Ops procedure, not by code
    (G1 / T1 are not changed).
  - Runbook line: "Assignment denied → check Booking status (Ops)."
Boundary: no change to the 23-row payload, tools/release/step15/** code, G1 booking-status or T1 runtime files. No Production. No tag.
Output: small docs-only delta on top of c9fd8930; frozen SHA; `git diff --stat c9fd8930..HEAD` = docs paths only. Post one
event (plus the G2 freeze event for c9fd8930 if never posted). Then STOP for a Lane E targeted review of that docs delta only.
```

## C2-final — Lane C, G4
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
EVERY passenger; passport images via DocumentVault only. Checkpoint: my final rule is that OPS selects it manually — G4 must NOT
derive, suggest or let the customer choose any checkpoint (no Safaga / El Gouna logic anywhere in G4).
G4 must not activate travelhub-quotation or define / populate TRAVELHUB_TRANSFER_CHANNELS (G1-M1), and must not touch DispatchGuard
or booking-status (G1-M2).

Protected (untouched): G1 booking-status files, T1 files, G2 23-row payload paths, tools/release/step15/**. At freeze:
`git diff --name-only 5048bc0f..HEAD` ∩ protected = empty and every payload path still matches its payload hash — put both in the
freeze event. Also report, read-only, whether an Ops-side place to record "checkpoint selected by Ops" already exists in the
5048bc0f runtime (file + field), without changing it. Tests + passport/PII scan; no real PII or secrets in Git. No Production. No tag. Freeze → one event → STOP for Lane E.
```
