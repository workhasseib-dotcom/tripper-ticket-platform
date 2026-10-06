# G2 review result + W-RUNTIME preparation (Transfer / Public Booking) — v1

Recorded: 2026-10-06T21:09Z (UTC) · Controller · Authority: owner "TRANSFER / PUBLIC BOOKING — CONTROLLER UPDATE"
Program: TRANSFER / PUBLIC BOOKING GO-LIVE ONLY (TRANSFER-GO-LIVE-RESET-v1). Content OS, Theme deployment, storefront: HOLD (unchanged).

**No Production write is authorized by this record.** W-RUNTIME may be PREPARED only. production_lock stays FREE.

## 1. G2 recorded state

| Field | Value |
|---|---|
| Record | PB107_G2_REVIEW_RESULT = **REVIEW_GO_CONDITIONAL** |
| Candidate | c9fd893090272897728b84e9308ee6f6d681c756 (frozen; do not modify) |
| Blocking findings | 0 |
| Runtime / code change required before W-RUNTIME | none |
| W-RUNTIME payload | the G2 23-row payload (frozen with c9fd8930) |
| Source of this record | owner relay of the Lane E result |
| Controller verification | **not independently verified.** c9fd8930 is in the lanes' local repository, not in this repository. No G1/G2/Lane E event for it is on the dashboard (the last Transfer event there is the 13:11Z reset). Evidence follow-up: Lane B and Lane E are asked to post their events (§7). |
| Producing sessions (from session list) | G1: new **Lane C** session_01DRcUboqapYCZwSbFR3mtNP (created 13:29Z, connected). G2: new **Lane B** session_018YtYUA1FgQ8eohKX9fpvky (created 15:14Z, connected). Reviewer: Lane E session_01MtA7seYfc7VgHB2Mbr3Qsx. |

Note — Lane C's own summary says G1 is "Ready for go-live". That is the lane's wording, not a gate state. G1 is a tested successor feeding W-RUNTIME; it is not go-live and not deployable alone.

## 2. Conditions to close before W-RUNTIME execution (procedure / docs only)

| ID | Condition | Required closure | Owner of fix |
|---|---|---|---|
| M1 | `rollback-wruntime.sh --t1-only` leaves T2 ON | Procedure must either pair `t2-off.sh` with `--t1-only`, or require proven T2 OFF before `--t1-only` is permitted. Pick one, write it as a hard precondition, no runtime-code expansion. | Lane B (G2 author) |
| M2 | No gated return path from PASS_T1_ONLY / MIXED state | Gated recovery procedure, or an explicit owner-decision recovery path. The clone-only plain `cp` approach is **not** permitted in Production. | Lane B (G2 author) |
| M3 | Ops runbook 14 + booking-status Ops page procedure not adopted | Adopt both BEFORE W-RUNTIME execution. Lane B prepares the adoption copy; the owner (Ops authority) signs the adoption. | Lane B (draft) → owner (adopt) |

If docs 13 / 14 change, only that small docs delta goes to Lane E for targeted review. The 23-row payload, `tools/release/step15/**`, the G1 booking-status runtime files and the T1 runtime files are not touched by M1–M3.

## 3. G3 and G4 — released in parallel

Shared constraint (both): must NOT alter the G2 23-row W-RUNTIME payload, `tools/release/step15/**`, the G1 booking-status runtime files, or the T1 runtime files. Any overlap → STOP → G2 delta review. Each ends with a frozen SHA → Lane E. No Production.

| Gate | Scope | Lane / session | Status |
|---|---|---|---|
| G3 | Pricing R3 runtime package (importer must not re-sum Comfort components) + Comfort vehicle / config (G-CFG-1; C1 = CEIL(Sedan×1.15×1.05)) + Coach 17–40 (G-CFG-2; C3 same price) + non-arrival booster rule in the engine (arrival FREE, non-arrival EUR 2 per seat) | **Lane F** — old session_015jUpTKCKTXsyGv6X3am8JJ is disconnected at 82 % context → **new Lane F session needed** (owner starts; seed it with routes-r3 639d2238…, pricing-f-regen-r3-done-20261005T132404Z, owner decisions C1/C3/booster). Engine code, if any, coordinated with Lane C only through the G2-overlap rule above. | RELEASED — waiting on session |
| G4 | Public Booking UX successor: < 4 h REQUEST_ONLY before submit + Ops-confirmation UX; public prices aligned to the runtime engine / approved launch rates; request-confirmation states; no Book / instant-confirm wording on request-only; classes Sedan · Comfort · Minivan · Minibus · Coach | **Lane C** session_01DRcUboqapYCZwSbFR3mtNP (G1 author, connected, ~37 % context) | DISPATCHED (run_once trigger) |

G4 consumes the G3 price source; until G3 freezes, G4 builds against the reviewed R3 data and pins the source at freeze.

## 4. G5 — permit / passport Ops readiness (now a W-RUNTIME dependency through runbook 14)

| Item | Owner |
|---|---|
| Ops permit / passport procedure + runbook incl. fail-closed handling (D-A PENDING_PERMIT / UNRESOLVED_REGION_PERMIT_FALLBACK; T10 PERMIT_AT_RISK / PERMIT_REFUSED); runbook line "Assignment denied → check Booking status (Ops)" | Lane B drafts together with M3 (docs only) → Lane E targeted review |
| Passport data path | DocumentVault only — never Woo notes, emails, logs, dashboard or media library |
| **Input needed from owner / Ops** | the permit authority's required field list (unchanged dependency since PB107-NEXT-GATES) |
| Adoption | owner (Ops authority) signs runbook 14 + booking-status Ops page procedure + permit/passport procedure |

## 5. W-RUNTIME — PREPARE only

Prepare now: owner-window draft; labelled THC-Ops snapshot (owner / hosting panel, taken at window pre-flight so it is fresh); fresh Production manifest; fresh #457 v2 read; read-only regions check. The read-only items are dispatched to the read-only lane as a **prep baseline**; they are re-run at window pre-flight because blockers 4–6 require freshness.

### W-RUNTIME execution blockers (all must be true; any failure → STOP)

| # | Blocker | State 21:09Z |
|---|---|---|
| 1 | M1 / M2 / M3 closed | OPEN |
| 2 | Owner W-RUNTIME authorization (operator, slot, connectivity — OWNER-AVAILABILITY-HOLD-v1) | OPEN |
| 3 | Labelled THC-Ops snapshot | OPEN (at pre-flight) |
| 4 | Fresh Production manifest pinned | OPEN (prep read dispatched) |
| 5 | #457 v2 = f316451a1df8ab924f4f2d5e5ed4423c66619e850f35e5cdc74428e110078ccb | OPEN (prep read dispatched) |
| 6 | Live region check passes | OPEN (prep read dispatched) |
| 7 | Comfort configuration ready | OPEN (G3) |
| 8 | Pricing R3 runtime ready | OPEN (G3) |
| 9 | core-contracts-v1.0.7 tag — only after review PASS | OPEN — not created; controller authorizes after the M1–M3 targeted review PASS |

Interpretation held open (owner question Q-T2): blockers 7–8 read as "G3 package reviewed and frozen (Lane E PASS)". Installation stays in W-RATES per PB107-NEXT-GATES unless the owner says G3 must be applied inside W-RUNTIME.

## 6. Shortest path to W-RUNTIME

1. Parallel now: Lane B → M1 + M2 + M3/G5 docs; Lane C → G4; new Lane F → G3; read-only lane → prep baseline.
2. Owner → permit-authority field list (G5 input).
3. Lane E → targeted docs-delta review (13/14 + G5 procedure) → PASS.
4. Owner adopts runbook 14 + booking-status Ops page + permit/passport procedure (M3 closed).
5. Lane E → G3 review PASS (blockers 7–8).
6. Controller authorizes the core-contracts-v1.0.7 tag (blocker 9).
7. Owner W-RUNTIME request (operator, slot) → pre-flight: snapshot, fresh manifest, #457 v2, regions (blockers 2–6) → controller grant + production_lock.

Critical path: G3 (new Lane F session not yet started) and the owner's permit field list. Everything else can run in parallel today.

## 7. Dispatches (run_once triggers, no Production)

| To | Order |
|---|---|
| Lane B session_018YtYUA1FgQ8eohKX9fpvky | M1, M2, M3 adoption copy, G5 procedure — docs only; post event; STOP for Lane E |
| Lane C session_01DRcUboqapYCZwSbFR3mtNP | G4 build; post G1 event if missing; STOP at freeze for Lane E |
| Read-only lane session_017EQeYESCoWwjS5GiXUHuad | W-RUNTIME prep baseline: Production manifest read, #457 v2 read, regions check — read-only |

Lanes may refuse automation-relayed orders and ask for the owner's direct confirmation; the owner then confirms in that lane's chat.
