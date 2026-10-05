# PB107-NEXT-GATES-v1 — Public Booking 1.0.7 review ingest + gate plan (no Production action)

Recorded on the owner instruction "PB107 REVIEW INGEST + NEXT-GATE PLAN". **No Production window granted. No
core-contracts-v1.0.7 tag.** Candidate 47055a4d is not reopened or modified.

## 1. PB107 state
| | |
|---|---|
| Candidate | **47055a4d7fdb4304c7042896858e26816cb7035d** · tree **492a02ad3680340495374614504ad1c86d6e509c** · branch transfer/public-booking-1.0.7 (parent 8fb22f70) · pack 1c9dd086 · SHA256SUMS d2afe1e0 (42 files) |
| Content | 2 T1 runtime files (T1 050cc309→1390837c, TransferIntakeValidation 64aad23d→72335bde) · contracts 1.0.6→1.0.7 · new create-only module travelhub-booking-status (2 tables, INSERT-only writer, GEO region provider, NOT-DISPATCHABLE guard) |
| Tests (Lane C 23:05Z) | contracts 9727/9727 · regression 13956/13956 (43 suites) · e2e 24/24 · module 34/34 · public plugin 351/351 |
| Review (Lane E 23:34:24Z) | **REVIEW_GO_CONDITIONAL** — blocking 0, medium 3 (M-1 guard fails open without a status row; M-2 public plugin lacks request_received / < 4 h handling; M-3 1.0.7 alone makes permit routes instant before T10 + reviewed prices); totals reproduced; report REVIEW-RESULT-PB107-47055a4d.md sha256 524713c4a6cc960f1a314d3ac5276818277d64e45d76e8570c4d2360300f4102 |
| **Official state** | **PUBLIC BOOKING 1.0.7 · TESTED · INDEPENDENTLY REVIEWED · REVIEW_GO_CONDITIONAL · NOT DEPLOYABLE YET** — must not be deployed alone |

Note (#457): Lane C's local clone v2 = 8625d4df (a different database from Production v2 f316451a; not comparable). Its control run
shows WooCommerce core's OrderLogsDeletionProcessor can change v2 with no code delta — hence the window rule "compare components
before declaring drift".

## 2. Decision D-A — OWNER-DECISION-D-A-v1
Live-priced, ≥ 4 h, capacity-valid, valid-contact booking at a location with no resolved region → customer AUTO_CONFIRMED,
ops PENDING_PERMIT, audit reason UNRESOLVED_REGION_PERMIT_FALLBACK; never REQUEST_ONLY for that reason alone.

## 3. Blockers (owner classification)
| # | Item | Class | Requirement |
|---|---|---|---|
| B1 | Step15 tooling successor | DEPLOYMENT_BLOCKER | pin the new reviewed T1 hashes; re-baseline the deployment manifest; keep emergency T2-OFF; Lane E review |
| B2 | Booking-status successor | TRANSFER_LAUNCH_BLOCKER | (A) dispatch guard: missing status row → fall back to the sealed status on the order / item, never allow assignment; (B) T10 workflow PENDING_PERMIT → PERMIT_AT_RISK (late) → PERMIT_REFUSED per OWNER-DECISION-T10-PERMIT-v1 (customer stays confirmed; contact + reschedule / free cancellation; refused → vehicle does not move, no charge, rebook / free cancellation, no auto-cancel without Ops, audit trail); D-A reason code. **No undocumented interim manual exception.** |
| B3 | Engine / rate gate | SAFE SEPARATE PRE-LAUNCH GATE (before public launch where affected) | reviewed R3 rates (importer must not re-sum Comfort components); Comfort rate/config relationship (G-CFG-1); Coach 17–40 (G-CFG-2); booster arrival FREE / non-arrival EUR 2 each, in the engine — never hard-coded in the public plugin |
| B4 | Public plugin successor | PUBLIC BOOKING ON BLOCKER | < 4 h visibly REQUEST_ONLY before submit; T1 "request received" → clear customer confirmation; no Book / instant-confirm wording on request-only; public price data = runtime engine / approved launch rates; classes Sedan · Comfort · Minivan · Minibus · Coach |
| B5 | Ops / passport procedure (C2) | SAFE SEPARATE PRE-LAUNCH GATE (before permit bookings go public) | actual permit-authority field list (Ops evidence); existing DocumentVault / approved secure path; no plaintext passport in Woo notes, emails, logs, debug; lead traveller only unless the authority evidence requires more |

Ops board status display = POST-LAUNCH_ALLOWED. The launch runbook must state: **"Assignment denied → check Booking status (Ops)."**

## 4. Requirements for the future PB107 Production window (each a STOP)
Fresh backup + normal prerequisites · named operator · its own owner gate · verify live region / location IDs 62–74 · verify no
unintended Comfort mapping on live vehicles before G-CFG-1 · #457 **v2** read-only BEFORE · activate the booking-status module
BEFORE the T1 files · install the reviewed Step15 successor · deploy the reviewed runtime candidate · re-baseline the manifest ·
#457 **v2** read-only AFTER · aggregate differs → compare components before declaring drift · rollback order: T1 first, then the
module. **Transfer Booking stays public OFF** until the public-plugin successor and every launch blocker are cleared.

## 5. Gate order through Public Booking SHADOW / ON
Engineering gates (no Production; each ends with a frozen SHA + Lane E review):
| Gate | Work | Lane | Depends on |
|---|---|---|---|
| **G1 (next)** | Booking-status successor = child of 47055a4d (47055a4d unchanged): B2 (A) guard fallback + (B) T10 workflow + D-A reason code; tests; freeze → Lane E | **Lane C** (built 47055a4d) | — |
| G2 | Step15 tooling successor: step15.php re-pinned to the final runtime candidate's T1 / TIV hashes, manifest re-baseline procedure, T2-OFF preserved, clone rehearsal → Lane E | **Lane B** (owns Step15 / Phase 4 tooling; session disconnected since 10:43Z — owner reconnects) | final T1 hashes: may run in parallel with G1 only if G1 leaves the Step15-pinned files (T1 1390837c, TIV 72335bde) unchanged; otherwise starts after G1 freezes |
| G3 | Engine / rate gate package: R3 import (no Comfort component re-sum), G-CFG-1 / G-CFG-2 plan, booster engine rule verified → Lane E | **Lane F** (data + import); engine code, if any, to Lane C after G1 | Pricing R3 REVIEWED (done) |
| G4 | Public plugin successor (B4) → Lane E | **Lane C**, after G1 | G1 outcome codes; G3 price source |
| G5 | C2 secure permit-data procedure + launch runbook line | Lane C (procedure) + Ops evidence | permit-authority field list from Ops |

Production windows (one at a time; each: owner gate, named operator, fresh baseline, controller lock):
1. **W-RUNTIME** — G1 runtime candidate (incl. 47055a4d) + G2 Step15 successor, per §4. Transfer Booking OFF.
2. **W-RATES** — G3 engine / rate gate (R3, G-CFG-1, G-CFG-2, booster). Transfer Booking OFF.
3. **W-PUBLIC-SHADOW** — G4 public plugin successor deployed; Public Booking SHADOW (not publicly bookable); requires G5 done
   before any permit route is reachable.
4. **Public Booking ON** — separate owner gate after shadow observation; then Production acceptance.

Theme (Lane D, REVIEW_GO 768ee365) stays a separate gate and never blocks this path.
