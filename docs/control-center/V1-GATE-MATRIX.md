# V1 GATE MATRIX — AUTHORITATIVE (updated 2026-10-08T02:02:34Z; first issued 2026-10-08T01:57:20Z)

Authority:
- OWNER-GOVERNANCE-CORRECTION-V1-EVIDENCE-GATES-v1.md (§5);
- OWNER-DIRECTIVE-V1-CRITICAL-PATH-v1.md.

Rules:
- State uses PASS / NOT MET / OPEN / CONTAINED / PASS CLAIMED.
- Evidence labels: VERIFIED / REVIEWED / REPORTED_NOT_VERIFIED / PLANNED / BLOCKED / UNKNOWN.
- A commit id or dashboard version is a reference, not proof.
- ✔ = the gate blocks that milestone. cond. = blocks only for the affected scope.
- Not launch-ready unless every applicable PUBLIC ON gate is PASS or explicitly accepted under a documented launch policy.
- No Production authorization.

| ID | GATE | STATE | EVIDENCE LABEL | BLOCKS PHASE D | BLOCKS W-RUNTIME | BLOCKS W-RATES | BLOCKS G4 SHADOW | BLOCKS PUBLIC ON | ALSO BLOCKS | OWNER NEEDED | EVIDENCE |
|---|---|---|---|---|---|---|---|---|---|---|---|
| G01 | SEATS-S1 ACCEPTED (SEATS-R7 + SEATS-R12 closed; SEATS-OQ-1 = B) | NOT MET | REPORTED_NOT_VERIFIED (frozen; review pending) | ✔ | ✔ | ✔ | ✔ | ✔ | Phase D final pin / freeze / compatibility acceptance | no | SEATS-S1 FROZEN 951fad32a178979db932ecd5f79c564e432870fb (tree 19b7f510), range e5deb884..951fad32 (event booking-seats-s1-frozen-20261008T022002Z, EVENT_POSTED_AT 2026-10-08T02:20:02Z; lane-reported: regression 13967/13967, e2e chain + SEATS 16/16, #457 unchanged, R7 / R12 / SEATS-OQ-1 = B evidence). Gaps sent back for an addendum: explicit clean-tree proof + exact 40-path list + ad3eab6c ancestry (ORDER_SENT_AT 2026-10-08T02:22:33Z). Lane E review of exactly 951fad32 ORDER_SENT_AT 2026-10-08T02:22:33Z (trig_01FAbCKZFGcfChEcnmzMXd4V, run_once 2026-10-08T02:25:00Z); addendum booking-seats-s1-freeze-addendum-20261008T022627Z: clean tree at 951fad32 (porcelain empty, 2026-10-08T02:26:27Z), 40 paths (35 A / 5 M) mapped to SUMS, ad3eab6c = parent of 951fad32 (REPORTED_NOT_VERIFIED). Lane E review delivered 2026-10-08T02:26:02Z (trigger fired); lane summary: verdict expected ~2026-10-08T03:00–03:10Z |
| G02 | PHASE D ACCEPTED (Lane E REVIEW_GO on the frozen successor pinned to accepted SEATS-S1; final MariaDB evidence on 11.4.13) | NOT MET | REPORTED_NOT_VERIFIED (preparation) / BLOCKED (machine capacity) | — | ✔ | ✔ | ✔ | ✔ | — | no | release-phase-d-status-20261008T013357Z (EVENT_POSTED_AT 2026-10-08T01:33:57Z): WIP on A3, not frozen; MariaDB 11.4.12 rehearsal REPORTED running (session summary 2026-10-08T01:47:04Z); A3 clone rehearsal INVALID — out of memory, D: 97% (release-phase-d-blocker-20261008T020755Z, EVENT_POSTED_AT 2026-10-08T02:07:55Z); resource order ORDER_SENT_AT 2026-10-08T02:10:51Z |
| G03 | SSH / PRODUCTION ACCESS (G03A connectivity · G03B public-key auth · G03C write authorization · G03D session stability) | PASS (access); write auth per window; stability conditional | OWNER_ATTESTED (authoritative per owner) / lane record: STATE RECONCILIATION PENDING | — | ✔ (G03D precheck + G03C window GO) | ✔ (same) | ✔ (same) | ✔ (same) | every Production window (G03C / G03D only) | G03C: per-window owner GO | Owner state reconciliation received ~2026-10-08T02:39Z: direct read-only SSH probe COMPLETED after owner authorization. G03A SSH CONNECTIVITY = PASS; G03B PUBLIC-KEY AUTHENTICATION = PASS; G03C PRODUCTION WRITE AUTHORIZATION = NOT GRANTED (normal: per-window owner GO + controller lock); G03D SESSION STABILITY = CONDITIONAL → each window runs a stability precheck (owner screenshot ~2026-10-08T02:19Z showed 2 resets after login). No Production mutation. No further SSH probe unless a window precheck requires one. The SEC-1 lane record was requested at 2026-10-08T02:39:11Z (trig_01M6GyaHWw2E4RBgHvWuJvYQ, event sec1-ssh-probe-record-*). Detail: SSH-ACCESS-RECONCILIATION-v1.md §5 |
| G04 | W-RUNTIME EXECUTED + VERIFIED | NOT MET | PLANNED | — | — | ✔ | ✔ | ✔ | — | window GO | requires G02 + G03 + owner window GO + controller lock |
| G05 | W-RATES EXECUTED + VERIFIED (R3 + Marsa N/S; B2 rows if evidence exists) | NOT MET | PLANNED | — | — | — | ✔ | ✔ | — | window GO | requires G04 + G03 + owner window GO |
| G06 | M04 TYPED DRIVER SEAT PROJECTION | NOT MET | PLANNED | — | — | — | — | ✔ | Public Booking / TB ON when typed seats are offered | no | ordered to follow the SEATS-S1 freeze (Lane C); no order sent yet |
| G07 | M13 TRACEABLE OPS DISPATCH (booking → validated → Ops notice → assignment → execution/cancel → closure → collection/payment) | NOT MET | PLANNED | — | — | — | — | ✔ | — | no | no writer started; order ready (LANE-BOOTSTRAP-M13-FORM-v1.md); fallback Lane F after the M14 freeze. EXTRA_WRITER_CAPACITY_WOULD_ACCELERATE |
| G08 | M14 MINIMUM OPERATIONAL REGISTERS (additive successor of live fleet / field-personnel / suppliers) | NOT MET | REPORTED_NOT_VERIFIED (work started) | — | — | — | — | ✔ | traceable assignment (G07) | no | ops-m14-plan-20261008T014627Z = STOP scope collision. Controller D1/D2 ORDER_SENT_AT 2026-10-08T01:51:11Z; ORDER_RECEIVED_AT 2026-10-08T01:54:52Z (lane). WORK_STARTED_AT 2026-10-08T02:04:17Z (lane event ops-m14-status-20261008T020417Z; the first build step was held by the local permission check until the owner confirmed in chat ~02:04Z). Correction: an earlier 'session RUNNING at 2026-10-08T01:55:35Z' was not execution. Branch ops/m14-registers, base 5048bc0f + cherry-pick 792f4e23 + ab4d235b |
| G09 | REGISTER DATA (real driver / vehicle / supplier records; unknown capacity = UNKNOWN / REQUEST_ONLY) | NOT MET | BLOCKED (data input) | — | — | — | — | ✔ | — | yes — data input | owner data entered in the M14 admin after deployment |
| G10 | PUBLIC FORM / G4 BEHAVIORAL ACCEPTANCE (equivalence report against 10 criteria → T1 or G4) | NOT MET | PLANNED (order sent) | — | — | — | ✔ | ✔ | — | no | Lane V reconnected (session record 2026-10-08T02:32:45Z). ORDER FORM-EQ step 1 (read-only report, no new e2e runtimes) ORDER_SENT_AT 2026-10-08T02:33:44Z (trig_01JUdBCefQULV3zCHBNUzSmR, run_once 2026-10-08T02:36:00Z) → event public-form-equivalence-* → Lane E |
| G11 | B2 VERIFIED VEHICLE CONFIG (Comfort record; Minibus / Coach luggage 16 / 40) | NOT MET | BLOCKED (data input) | — | — | — | — | cond. | automatic booking for affected categories | yes — fleet evidence | pricing-b2-plan-20261008T001017Z (EVENT_POSTED_AT 2026-10-08T00:10:17Z); without evidence, Comfort rows stay REQUEST_ONLY |
| G12 | F01 upload_files removal (window W-SEC1-CONFIG-1 with F04 / F11) | NOT MET | REVIEWED (package) / REPORTED_WORKING (script) | — | — | — | — | ✔ | — | window GO | sec1-e-review-remediation-20261008T013516Z: P-F01 REVIEW_GO_CONDITIONAL; CONFIG-1 NOT READY. Script order ORDER_SENT_AT 2026-10-08T01:41:59Z, fired 2026-10-08T01:50:58Z; no event yet |
| G13 | F02 PRODUCTION FILES CONTAINED (+ exact-file deletion successor) | CONTAINED | REPORTED_NOT_VERIFIED (since 2026-10-07) | — | — | — | — | ✔ | — | deletion window GO | W-SEC1-F02-CONTAIN-1 .htaccess write at 2026-10-07T20:59:55Z; result event sec1-f02-contain-result-20261007T210118Z (17/17 return 403); deletion successor needs G03. Local 34-file cleanup PARKED by owner |
| G14 | F03 PRIVILEGED 2FA (incl. hard gate F03-C1 /team/ ↔ validate_2fa) | NOT MET | REVIEWED (plan) / REPORTED_WORKING (build) | — | — | — | — | ✔ | — | owner: enrollment + recovery custody + window | P-F03 plan REVIEW_GO_CONDITIONAL (sec1-e-review-remediation-20261008T013516Z); build ORDER_SENT_AT 2026-10-08T01:41:59Z, fired 2026-10-08T01:50:58Z; SEC-1 session RUNNING at 2026-10-08T01:55:29Z (REPORTED_NOT_VERIFIED); no event |
| G15 | F14 VULNERABILITY / VERSION REVIEW | PASS CLAIMED | REPORTED_NOT_VERIFIED | — | — | — | — | ✔ | — | no | sec1-f14-lookup-20261008T015236Z (EVENT_POSTED_AT 2026-10-08T01:52:36Z; owner chat 'GO F14'): blocks_public_on NO; core 7.1.3 / Woo 11.1.2 / MariaDB 11.4.13 / PHP CLI 8.2.34 VERIFIED_CLEAN (lane label); custom Travel Hub code + LiteSpeed / Imunify360 + web PHP SAPI UNKNOWN; PHP 8.2 security EOL 2026-12-31. Not yet independently reviewed |
| G16 | PAY-W1 (Wave-1 payment / collection policy) | OPEN | BLOCKED (owner decision) | — | — | — | — | ✔ | final payment / collection behaviour | yes — decision | genuine owner decision; recommendation COD-only |
| G17 | INFANT-RESTRAINT-1 (interim infant policy) | OPEN | REVIEWED (current behaviour) / BLOCKED (owner decision) | — | — | — | — | ✔ | automatic handling of infant bookings | yes — decision | infant-interim-behaviour-20261008T020016Z (EVENT_POSTED_AT 2026-10-08T02:00:16Z; Lane E, read-only, code paths + Lane E-run probes): the system does NOT fail closed. LIVE T1 (PRE pins, handler 050cc309) cannot record infants (party.infants hard 0) → AUTO for the party as entered. A3 0f32a15d: lap infants AUTO within the A2/A3 guards. SEATS e5deb884: AUTO and auto-priced with or without an Infant Seat. G4 22f4e846: refuses infants online (INFANTS_NOT_CARRIED_ONLINE) but still displays the price. Ops: no automatic conversion. → PUBLIC ON blocker: YES (unconditional) |
| G22 | INFANT INTERIM FAIL-CLOSED RULE (T1 successor after SEATS-S1 is accepted; content set by INFANT-RESTRAINT-1) | NOT MET | PLANNED | — | — | — | — | ✔ | — | yes — via INFANT-RESTRAINT-1 | no interim 'infants > 0 → REQUEST_ONLY' rule exists in A3 / SEATS (INF-2). Owner §6 / §12: a separate successor after seats are accepted; SEATS-S1 is not modified. Writer: Lane C after SEATS-S1 (with M04), or another free lineage-aware writer |
| G18 | CUSTOMER CONFIRMATION + OPS NOTICE EMAIL PROOF (M18) | NOT MET | PLANNED | — | — | — | — | ✔ | — | window GO (proof order) | delegated to the M13 writer (clone proof); Production TEST-DO-NOT-CONTACT order proof needs a window GO |
| G19 | MANUAL WHATSAPP NUMBER ON EVERY SURFACE (M19) | NOT MET | BLOCKED (data input) | — | — | — | — | ✔ | — | yes — data input | owner number + receiving role + coverage; writer placement pending |
| G20 | FAILURE-DETECTION PROCEDURE (failed booking / email / payment) (M32) | NOT MET | PLANNED | — | — | — | — | ✔ | — | no | not yet assigned — to the M13 writer with the Ops notification work |
| G21 | FULL PREFLIGHT + OWNER PRODUCTION GO + POST-ON SMOKE | NOT MET | PLANNED | — | — | — | — | ✔ | — | yes — Production GO | after every applicable gate above is PASS or explicitly accepted under a documented launch policy |

## Blocker lists
- BLOCKS PHASE D (final pin): G01
- BLOCKS W-RUNTIME: G01, G02, G03
- BLOCKS W-RATES: G01, G02, G03, G04
- BLOCKS G4 SHADOW: G01, G02, G03, G04, G05, G10
- BLOCKS PUBLIC ON: G01, G02, G03, G04, G05, G06, G07, G08, G09, G10, G11, G12, G13, G14, G15, G16, G17, G18, G19, G20, G21, G22

## Verified next gate
G01 SEATS-S1 freeze event, then Lane E REVIEW_GO. Nothing downstream may final-pin e5deb884.

## Interim infant safety (owner §6)
- Accepted typed seats are NOT approval of an infant transport policy.
- Current behaviour is being verified read-only by Lane E (G17).
- If any path auto-handles infant bookings, that is a PUBLIC ON blocker.
- The M13 order must not let a manual workflow convert an unresolved infant case into an automatically approved service.
- SEATS-S1 is not modified for this.

## Live-risk note INF-1 (owner awareness, 2026-10-08T02:02:34Z)
- The live T1 form cannot record infants. A journey with an infant can therefore be auto-confirmed and reach Ops without the system
  knowing (Lane E, REVIEWED from code, not from Production data; whether any such booking has actually happened is UNKNOWN).
- Mitigation available without any Production write: Ops checks every new transfer booking for children under 2 by phone or
  WhatsApp before dispatch, until the G22 rule is live.
