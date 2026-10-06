# TRANSFER-GO-LIVE-RESET-v1 — single active program: Transfer / Public Booking go-live

| | |
|---|---|
| Authority | OWNER DIRECT — "TRANSFER / PUBLIC BOOKING — PRIORITY RESET" (chat, received 2026-10-06, before 2026-10-06T13:10:55Z) |
| Effect | Only active program = TRANSFER / PUBLIC BOOKING GO-LIVE. Everything else ON HOLD (records / branches kept) until Transfer is PRODUCTION_ACCEPTED or the owner reopens it |
| Production | writes serialized; each window needs its own owner gate, named operator, controller lock |

## Paused (HOLD, nothing deleted)
| Workstream | Action taken by the controller |
|---|---|
| Content OS / Blog / SEO / AEO / GEO, Lane G | Stage-1A release **withdrawn before delivery** — trigger trig_01Pg9aeryH27LYog6zCsW8td disabled 13:09:53Z (it was due 13:10Z, never fired). HOLD order to Lane G (trig_01FQqtaZ1Z2PLPcgE2GnYpgg, 13:12Z). Plan record, decisions and worktree kept. |
| Theme final deployment (THEME-G1, Lane D) | HOLD order superseding all queued orders (trig_01CdfHf2qZ4c9b5qRfLpFcfP, 13:12Z). **Caveat:** Lane D is disconnected; the earlier L1 / final-pack order (trig_015piZg41YkEE9vKNh7awV8Z) is already in its queue and will be read first on reconnect — the owner should say "HOLD" to Lane D directly when reconnecting. Candidate 5ec1b490 unchanged. |
| Controller check-ins for paused work | deleted: trig_016XZ8gD8Yu2ecvyT15UhSaV, trig_01Qw1undm4dtyNKxM3zkmCtQ, trig_01DcTCeJ3TK7MufEXbYcNxWx |
| Storefront / signage / creative / other expansion | no active controller work; nothing dispatched |
SEC-1 (upload_files on subscriber / customer) is a security item, not expansion — see Q-T1.

## Authoritative Transfer state
Phase 3 PRODUCTION_ACCEPTED · Phase 4 PRODUCTION_ACCEPTED · T2 ON live · Transfer Booking public switch OFF · PB107 47055a4d =
TESTED · INDEPENDENTLY REVIEWED · REVIEW_GO_CONDITIONAL · NOT DEPLOYABLE ALONE · Pricing R3 REVIEWED, not runtime-active ·
#457 v2 f316451a… · lock FREE.

## Execution order (owner)
G1 booking-status successor → G2 Step15 tooling successor → G3 commercial / runtime configuration (R3, Comfort, Coach 17–40, booster)
→ G4 Public Booking plugin successor → G5 permit / passport operational readiness → W-RUNTIME → W-RATES → PUBLIC BOOKING SHADOW →
OWNER GO → PUBLIC BOOKING ON → OBSERVATION → PRODUCTION_ACCEPTED. Each G-gate ends with a frozen SHA and a Lane E review.

## Lanes (live session state at the reset)
| Lane | Session | State | Transfer role |
|---|---|---|---|
| C (Public Booking) | session_015FEVsrJNV8fCQPCR4oQZJL | **ARCHIVED** (00:54:45Z), 80 % context | G1, G4 — needs a **new Lane C session** |
| B (Step15 / Phase 4 tooling) | session_014Efmbk1LJw5uPdJ2eovkFq | disconnected since 2026-10-05 10:43Z, 86 % context | G2 — new or reconnected session |
| F (pricing / geo data) | session_015jUpTKCKTXsyGv6X3am8JJ | disconnected, 82 % context | G3 — reconnect or new |
| BUILDER (Production executor) | session_016iW2Sn1XixmubRjo1wuNiL | disconnected / pending | windows W-RUNTIME / W-RATES / SHADOW / ON |
| Read-only Production lane | session_017EQeYESCoWwjS5GiXUHuad | **connected** | read-only Production checks (e.g. G-gate prechecks, region IDs 62–74, SEC-1 review) |
| Lane E reviewer | session_01MtA7seYfc7VgHB2Mbr3Qsx | **connected** (~26 % context) | independent reviews of G1–G4 (+ G5 runbook) |
| Lane D, Lane G | — | HOLD | none |

## G1 order (ready to give to a new Lane C session)
Base: PB107 candidate `47055a4d7fdb4304c7042896858e26816cb7035d` (tree 492a02ad), Public Booking worktree under
`D:/travelhub-platform-worktrees/backend-core/booking`; new branch `transfer/pb107-status-successor-g1` from 47055a4d (47055a4d itself
unchanged). Scope = the `travelhub-booking-status` module (+ its tests / docs); **do not change T1 / TransferIntakeValidation
(Step15-pinned 1390837c / 72335bde) unless unavoidable — if unavoidable, STOP and report** (G2 depends on it).
Build: (A) dispatch guard: missing booking-status row → fall back to the sealed status on the order / item, never allow assignment
(fail-safe); (B) T10 workflow per OWNER-DECISION-T10-PERMIT-v1: PENDING_PERMIT → PERMIT_AT_RISK (late; customer stays AUTO_CONFIRMED;
Ops contact + reschedule / free cancellation) → PERMIT_REFUSED (vehicle must not move, no charge, rebook / free cancellation, no
auto-cancel without Ops action); resolution / contact trail in the Ops audit; status change never creates a booking or changes the
price; (C) D-A reason `UNRESOLVED_REGION_PERMIT_FALLBACK` preserved (OWNER-DECISION-D-A-v1); runbook line "Assignment denied → check
Booking status (Ops)". CREATE-only schema changes; #457 untouched (local v2 unchanged). Tests incl. negatives + full regression →
freeze → STOP for Lane E. No Production.

## Parallel plan (no shared files)
| Track | Lane | Can start | Dependency |
|---|---|---|---|
| G1 | new Lane C | now | — (critical path) |
| G2 | Lane B | prep now (manifest re-baseline procedure, T2-OFF preservation, clone rehearsal harness) | final pins after G1 freezes **only if** G1 touches T1 / TIV; otherwise pins 47055a4d's 1390837c / 72335bde now |
| G3 | Lane F | now | none (pricing R3 reviewed; Comfort / Coach / booster rules decided) |
| G4 | second engineering session ("Lane C2") | now, against 47055a4d's T1 outcome contract | G3 price source for "public price = runtime engine"; G1 only if outcome codes change |
| G5 | Lane C2 (runbook) + Ops | runbook now | **permit authority's required field list from Ops (owner input)** |
| Reviews | Lane E | as each gate freezes | — |
| Pre-window read-only checks | read-only lane | anytime | — |
Production windows stay strictly serial: W-RUNTIME (G1 + G2) → W-RATES (G3) → SHADOW (G4, G5 complete) → ON.
