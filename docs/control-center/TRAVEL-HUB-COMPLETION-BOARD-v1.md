# TRAVEL HUB — FULL-SYSTEM COMPLETION BOARD v1 (2026-10-08 ~00:06Z)

Authority: owner MASTER DIRECTIVE "SYSTEM COMPLETION / LIVE READINESS" (2026-10-08). Main engineering view. Source: Control Center
records + Feature Registry (45 modules) + dashboard events. PROVISIONAL until Lane B's code-level discovery (event system-discovery-*)
confirms or corrects each row. No percentages are used here. No Production write is authorized by this board.

P0 = required for LIVE (Transfer public booking ON + Ops end-to-end) · P1 = shortly after LIVE · P2 = optional / enhancement.
The P0/P1/P2 split of non-transfer modules is a PROPOSAL pending owner confirmation (OQ LIVE-SCOPE-1).

## 1. Critical path to LIVE (serial unless marked ‖)

1. Typed seats (Lane C building on A3 0f32a15d) → Lane E review (owner 14-point checklist)
2. Phase D reconciliation (Lane B): G2 re-pins (rows 22/23 + seat rule / data + location-regions + LocationRegions + OpsReleasePage),
   CONTRACTS #101–#104, Step 15 S15_CANDIDATE pins, booking-status sole answerer, MariaDB 11.4 compatibility → Lane E review
3. ‖ G4 public-booking successor: typed seats, luggage count (A3-C1), infants, id-map never 74 (R74-C2), parity with seat line,
   preview re-probe, C7 preview binding → Lane E review   [can start after seats freeze; needs a free lineage-aware writer]
4. ‖ Track B2 vehicle config (Lane F plan): Coach 40 / Minibus 16 luggage meta, Comfort config, Coach 17–40
5. ‖ Security P0 packages (SEC-1 lane prep → Lane E review): F01 roles, F03 admin 2FA, F04–F13 triage
6. W-RUNTIME window — needs: fresh read-only preflight (BLOCKED: SSH access), owner window GO, named operator, controller lock
7. W-RATES window — after W-RUNTIME accepted; G3 S3–S5 + B2; post-74 pre/postflight
8. G4 SHADOW — deploy G4 successor in shadow; preview vs T1 re-probe
9. Security window(s) — F01 + F03 (+ launch-blocking F04–F13) executed; F02 Production deletion if proven safe
10. Launch gates closed: TYPED_DRIVER_SEAT_PROJECTION, TB gate L1, COMPLIANCE-INFANT-RESTRAINT, comms readiness, permit-route scope
11. Full preflight → OWNER PRODUCTION GO → PUBLIC BOOKING ON → post-launch smoke PASS → Ops end-to-end confirmed

## 2. Board

| MODULE | CURRENT STATE | P | BLOCKER | NEXT ACTION | OWNER? | EVIDENCE | DEPENDENCY |
|---|---|---|---|---|---|---|---|
| Transfer Engine | A working (engine untouched by lineage) | P0 | — | seat rule via thte_pricing_rules (seats unit) | no | Registry transfer-engine; seats plan P1 | — |
| T1 / booking-status lineage | A accepted: A1 → PI → REGION-S1 → A2 → R74 → A3 | P0 | seats review pending | finish seats | no | Lane E events A1..A3 | seats |
| Vehicle classification (A1) | A accepted (REVIEW_GO) | P0 | Comfort config (B2) | B2 plan | maybe (Comfort values) | 71a0d414 | B2 |
| Passenger capacity (A2) | A accepted (REVIEW_GO) | P0 | — | Phase D re-pin | no | 3f6ec913 | Phase D |
| Region / post 74 (REGION-S1 + R74) | A accepted (GO_CONDITIONAL) | P0 | R74-C1 (PI-lift), R74-C2 (G4) | carried into G4 / PI-lift | no | e1a11cec, be70a720 | G4 |
| Luggage (A3) | A accepted (GO_CONDITIONAL) | P0 | A3-C1 G4 luggage; A3-C2 live meta | G4 successor; B2 | no | 0f32a15d | G4, B2 |
| Typed seats | B building (Lane C) | P0 | — | freeze → Lane E (14-point) | no | booking-seats-plan; owner directive | — |
| Driver typed seat projection | C partial (total only) | P0 (before TB / Public ON) | TB pinned files | TB successor after Phase D | no | gate TYPED_DRIVER_SEAT_PROJECTION | seats, TB |
| Rates (G3) / Marsa N/S | A reviewed (S3/S4/S5 GO); not deployed | P0 | W-RUNTIME first | W-RATES window | GO at window | 0a5deb49 / 4662464c / 85ddff2c | W-RUNTIME |
| Location mapping | C partial (unmapped → REQUEST_ONLY) | P1 (P0 if more routes must book online) | D-MAP default | none for LIVE | optional | D-MAP | — |
| Vehicle config (B2) | D not built (plan dispatched) | P0 | luggage meta 12/35 vs 16/40; Comfort values | Lane F plan | yes if no verified evidence | A3-C2 | W-RATES |
| Public booking (G4) | B reviewed conditional; successor delta open | P0 | seats, luggage, infants, 74 id-map, parity | G4 successor after seats | no | 22f4e846; A3-C1; R74-C2; gates G4-* | seats |
| Legacy generic seat | compatibility only | P0 gate (before G4 SHADOW) | — | enforce in G4 successor | no | LEGACY-GENERIC-SEAT-NOT-AUTHORITATIVE | G4 |
| Transfer Booking (TB) plugin | C (OFF; fail-open on undeclared luggage) | P0 if TB is a LIVE channel | L1 gate; driver typed projection | confirm role in discovery | maybe | A3 L1 | Phase D |
| WooCommerce integration | A chain tested; typed add-ons via seat rule | P0 | seats | Phase D | no | Registry woocommerce-integration | seats |
| Ops workflow / dashboard | A base; typed seat Ops view in seats unit | P0 | — | verify end-to-end at preflight | no | Registry ops-workflow | seats |
| Permit workflow (PI interim) | A fail-closed (REQUEST_ONLY) | P0 (interim) | permit-route launch scope | owner LIVE scope Q | yes (PERMIT-SCOPE-1) | PI 0312f455; G5 adopted | — |
| Secure passport handling | D not built | P0 only if permit routes book online; else P1 | owner scope | — | yes (PERMIT-SCOPE-1) | G5 dependencies 1–4 | permit scope |
| Secure Permit Export | D not built | same as above | owner scope | — | yes | G5 | permit scope |
| Infant restraint compliance | E owner / legal evidence | P0 (gate) | evidence | owner action | yes | gate COMPLIANCE-INFANT-RESTRAINT | — |
| Security F01 roles | prep running (SEC-1 lane) | P0 | Production window; SSH | package → Lane E → owner GO | yes (window GO) | SEC-1 result | SSH |
| Security F03 admin 2FA | prep running | P0 | method + window | package → Lane E → owner GO | yes (method / window) | SEC-1 result | SSH |
| Security F02 Production files | contained (403) | P0 to close cleanly | read-only sweep blocked (SSH) | sweep → deletion successor → review → GO | yes (SSH access, GO) | W-SEC1-F02-CONTAIN-1 | SSH |
| Security F04–F13 | triage running | P0 only where launch-blocking | — | triage → bundle | window GO | SEC-1 result | — |
| Production SSH access | BLOCKED (2 handshake failures) | P0 (blocks W-RUNTIME preflight, sweeps, windows) | security control (inferred) | owner choice SEC1-SSH-ACCESS-1 | YES | blocked events 21:44Z / 22:58Z | — |
| Release / Phase D tooling | B ready to reconcile | P0 | seats freeze | Phase D order to Lane B | no | Step 15 / G2 | seats |
| W-RUNTIME | G blocked by Production proof | P0 | Phase D, preflight (SSH), owner window | prepare runbook refresh | yes (window GO) | — | Phase D, SSH |
| W-RATES | G blocked | P0 | W-RUNTIME | — | yes (window GO) | G3 S5 runbook | W-RUNTIME, B2 |
| G4 SHADOW | G blocked | P0 | G4 successor, W-RUNTIME | — | yes (window) | — | G4 |
| Customer email (booking confirmation) | unknown — discovery Q1 | P0 (proposed) | — | discovery | maybe (LIVE-SCOPE-1) | Registry email 45% | — |
| WhatsApp | C partial | P1 (proposed; manual ops at LIVE) | — | — | yes (LIVE-SCOPE-1) | Registry whatsapp | — |
| Payments (gateway / refunds / reconciliation) | C partial | P0 gateway + refunds; P1 reconciliation (proposed) | — | discovery | maybe | Registry payments | — |
| Monitoring / audit | A strong (evidence / events) | P0 post-launch smoke | — | smoke plan | no | Registry monitoring-evidence | — |
| CRM / upselling / AI CRM | C partial | P1 / P2 | — | park | confirm | Registry | — |
| Tours / activities / hotels / B2B / suppliers | C partial | P1 / P2 (proposed) | — | park | confirm (LIVE-SCOPE-1) | Registry | — |
| AI parsing / AI Ops | C partial | P1 / P2 | — | park | — | Registry | — |
| Revenue / KPIs / reporting | C partial | P1 | — | park | — | Registry | — |
| Frontend / premium UI | C partial | P1 (public booking UI is part of G4 = P0) | — | park | — | Registry | — |
| Travel OS / DUX dashboard | A working | P2 refinements parked | — | park | — | DUX Phase 2 live | — |
| Three.js | H | P2 | — | park | — | Registry | — |

## 3. Parked (not deleted; outside the primary path unless they become launch blockers)

SEC1-F02-HUMAN-CLASSIFY (optional); local F02 copy deletion (owner-run script pending; data-minimisation, non-blocking); S-02..S-18 →
SEC1-F07 legacy-media inventory (post-launch); backups B-01..B-04 kept restricted until rotation; DUX cosmetic refinements; Superpower
Brain; Qwen integration; non-blocking R&D; stale lane messages; superseded questions.
