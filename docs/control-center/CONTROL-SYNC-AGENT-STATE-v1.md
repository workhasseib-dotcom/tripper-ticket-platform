# CONTROL-SYNC-AGENT-STATE-v1 — full agent state sync + dashboard reconciliation

Recorded: 2026-10-07T11:57Z (UTC) · Controller · Authority: owner "FULL AGENT STATE SYNC + DASHBOARD RECONCILIATION".
Control-plane only. No Production, no deployment, no runtime / pricing / config / protected-file change. Dashboard read FIRST: version 505.
Evidence used: dashboard events since 02:37Z, dashboard doc v505, session list / session records at 11:56–11:57Z, Control Center git.

## 1. Lane state (evidence-based)
| Lane / session | Category | Exact state | Latest artifact | Waiting for | Production |
|---|---|---|---|---|---|
| **Lane F — G3** session_015Cp81Q7SECucuNV8k4C5ev | **ACTIVE (RUNNING)** — session RUNNING, last update 11:56:51Z | STEP 1 **COMPLETE**: owner decision pack delivered (event pricing-g3-owner-pack-20261007T113444Z, branch commit 53811fc1). STEP 2 **IN PROGRESS** per that event ("G3 build continues (Step 2)"); no Step 2 / freeze event yet. No STOP condition reported. | pack: OWNER-PACK.md c515d024 · owner-pack-routes.csv d2bd809d · owner-pack-locations.csv 729e65f4 · owner-pack-live-rows.csv 33945672 · owner-pack-summary.json 7167e20d · mapping/location-map.csv d9d3b708; R3 2,285 rows unmodified (SUMS 3e257b79 10/10) | owner pack decisions (§4) — not needed for the G3 freeze (Q-T7 option 2); Step 2 completion → freeze → Lane E | none |
| **Lane B — G5 docs** 6af845e1 (old session_018Yt… ARCHIVED 11:16Z; new LANE B session_01RQx7br4AdD3gfMbArAs7gK IDLE since 11:45Z) | **FROZEN / WAITING_LANE_E_REVIEW** | docs-only successor **6af845e1921e220b315b4e51dc0ce228edaaf51e** (parent 9dac58bf, tree 1b0f27e7) — event laneb-g2-docs-6af845e1-20261007T111806Z; diff c9fd8930..6af845e1 = 4 files docs/release/step15 only; tools / tests identical; payload tree 671c7066 unchanged | 6af845e1 | Lane E review of c9fd8930 → 6af845e1; then owner adoption of 14–16 (WITHHELD until review passes) | none |
| **Lane C (old) — booster fact check** session_01DRcUbo… ARCHIVED 11:15Z | **COMPLETED** | read-only fact check PASS (event booking-booster-selection-facts-20261007T111844Z) | — | — | none |
| **Lane C (new)** session_019Ezx5BGn7rUzTuvs9ykw2q, created 11:44:09Z | **RUNNING — TASK NOT EVIDENCED** | session RUNNING (last update 11:56:37Z); no dashboard event, no summary states its task | — | owner to confirm what it was given | unknown — no event |
| **Lane E** session_01MtA7seYfc7VgHB2Mbr3Qsx | **DISCONNECTED / IDLE** (computer_unreachable 08:48:36Z; last turn 01:23Z) | last completed: G4 review REVIEW_GO_CONDITIONAL (22f4e846). **G5 docs review c9fd8930 → 6af845e1: NOT STARTED.** G3 review: not possible yet (no frozen G3) | booking-e-review-g4-20261007T012238Z | reconnection + owner-direct review request | none |
| **Read-only lane / SEC-1 agent** session_017EQeYESCoWwjS5GiXUHuad | **BLOCKED** — IDLE since 11:45Z | SEC-1 = **BLOCKED_BY_MISSING_AUTHORITATIVE_ORDER**; no review performed; no findings; no Production action (owner relay) | — | §3 resolution | none |
| BUILDER session_016iW2Sn… | DISCONNECTED / PENDING | last: booster live audit 02:23Z (read-only) | booster-live-audit-20261007T022401Z | — | none |
| Lane D (Theme), Lane G (Content OS) | HOLD | unchanged | — | owner reopen | none |

**Possible conflict (not chosen silently):** the owner states the Lane C booster architecture follow-up should be marked PENDING unless it has
started. A new LANE C session is RUNNING, but no evidence shows what it is doing. Recorded as **NOT EVIDENCED**; the booster architecture
task stays **PENDING OWNER-DIRECT / NOT RUNNING** until an event proves otherwise.

## 2. Lane C booster facts (accepted, with the owner's distinction)
- **PUBLIC-CAPABLE SELECTION EXISTS = CONFIRMED** (code): public plugin `assets/public-transfer.js` child_seats (0–8) → PublicQuoteService → TransferEnginePrice → PricingEngine → ChildSeatRule; book → T1Handoff → T1 → T2 → order; T1 intake form field child_seats; engine widget [thte_booking_widget] child_seats → /thte/v1/quote (quote only; add-to-cart unregistered by the legacy cart guard).
- Fee absent / zero → EUR 0 added; ChildSeatRule direction-blind; RouteRequest carries no direction; generic child_seats survives into snapshot, order, booking and Ops sheet.
- **CURRENT LIVE PRODUCTION EXPOSURE OF EVERY PATH = NOT YET PROVEN** (public plugin is OFF; whether a published page carries the T1 form or the engine widget is a Production fact not verified).

## 3. SEC-1 — reconciliation of the missing order → answer **A**
The file exists, but in the **Control Center repository**, not in the platform repository the SEC-1 agent searched:
- repository **github.com/workhasseib-dotcom/travelhub**, branch **claude/nice-hawking-0er2ht**, commit **f4cd814ab685f8a7852e8c1785386a6abbcf67d9** (2026-10-06T22:35:54Z), blob f5843dd44861570a39f2613a13102a36b085d29e, path `docs/control-center/SEC-1-READONLY-REVIEW-ORDER-v1.md`.
- The SEC-1 agent searched the canonical **platform** tree (D:/travelhub-platform) — a different repository — so it correctly could not find it.
- Status of that file: **controller-prepared draft, explicitly "NOT SENT"**; the owner never approved or sent it. It is therefore **not** an owner-approved order.
- SEC-1 = **BLOCKED_BY_MISSING_AUTHORITATIVE_ORDER** (correct). Not recreated, not replaced. SEC-1-WEBROOT-EXPOSURE-URGENT.md / SEC1-LP-DIRECTORY-MOVE-REPORT.md are **not** substitutes (none of them is in the Control Center).
- Unblock path (owner decision): the owner pastes the draft's order text (or an edited version) directly into the read-only lane, which makes it owner-authoritative.

## 4. Lane F owner decision pack — owner decisions requested (recorded, not decided)
Facts (event, AGENT_DIRECT): locations 12 MAPPED · 2 MAPPED_SHARED_POST (Marsa N / S → 74) · **34 LIVE_LOCATION_MAPPING_MISSING (27 with priced rows + 7 request-only only)**;
pack rows 1,985 = 1,925 unmapped-location rows + 60 Marsa conflict rows; PRICE_EXISTS 1,230 (do not re-price) / PRICE_MISSING 755 (604 direct + 151 Comfort via
Sedan base); candidates Z-ASWAN→78 one-to-one, 8 Cairo→76, 2 Luxor→77, 5 Sharm→75 many-to-one, 18 none; Marsa: 30 keys REQUEST_ONLY, split at RMF airport (post 63).
Note: owner text said "27 unmapped"; the pack's 27 = locations with priced rows; 7 more are request-only. Not a conflict — recorded as 34 total.

| ID | Decision requested by Lane F | Affects |
|---|---|---|
| D-MAP | location mappings / new locations | W-RATES / ON |
| D-MARSA | Marsa Alam North / South location-model change | W-RATES / ON |
| D-AGREE | import the 10 agreeing 63↔74 keys | W-RATES |
| D-LEGACY | keep 16 live rows 64>75 / 65>76 / 66>77 / 67>78 unchanged | W-RATES |
| **D-PRICE-CHECK** | **R3 roughly halves live HRG airport prices (e.g. 62>68 Sedan EUR 26 → 13)** — commercial confirmation | W-RATES / revenue |
| **DEP-CLASS-1** | **Production vehicles 80 / 81 / 82 carry `_thte_class=comfort`; G1 T1 treats comfort as H1 → after W-RUNTIME, Minivan / Minibus / Coach trips leaving the Red Sea zone with > 2A or > 1C become REQUEST_ONLY (2A+2C → PENDING_SECURITY_APPROVAL)** | **W-RUNTIME** |
Not reopened: R3 stays REVIEWED and unmodified; these are Lane F's evidence-based flags for owner decision.

## 5. Q-T9 — owner business decision RESOLVED; implementation NOT authorized
Final owner rule (supersedes the arrival-free / direction rule T6 / S5 and the "direction-aware successor"): **BOOSTER = online optional quantity add-on, EUR 2.00
per booster, all journeys, all directions**; FINAL PRICE = APPROVED BASE TRANSFER PRICE + (BOOSTER QTY × EUR 2.00); base price unchanged.
Domain boundary: generic `child_seats` is NOT automatically a Booster; EUR 2 must not be applied to Infant Seat, Child Seat or any other restraint / accessory without
repository evidence that it is the Booster product. No owner pricing decision exists for other child-seat types.
- **BOOSTER IMPLEMENTATION = NOT AUTHORIZED.** Next: Lane C **read-only** architecture / impact determination (distinct Booster representation + pricing without
  repricing other child-seat types) — **PENDING OWNER-DIRECT / NOT RUNNING** (not evidenced as started).
- The booster fee fail-closed preflight assertion (any non-zero `_thte_child_seat_fee` → STOP) **stays in force** for W-RUNTIME / W-RATES / ON: setting that generic fee
  would price every generic child seat. Its lift condition now = a reviewed, owner-authorized Booster implementation (owner confirmation requested, §7).

## 6. Corrections made to stale dashboard entries
| Entry | Was | Now |
|---|---|---|
| workstreams.booking.current_step | "G4 … awaiting Lane E independent review" | G4 REVIEW_GO_CONDITIONAL; booster architecture pending |
| workstreams.booking.next_step | "Owner Q-T9 decision (A / B / C)" | Q-T9 resolved (EUR 2 / booster, all directions); implementation not authorized |
| workstreams.transfer | Phase 4 W-PHASE4-1 text | G3 (Lane F) state |
| workstreams.review | "theme final 768ee365 … STOP" | Lane E state (disconnected; G5 docs review not started) |
| security_items.BOOSTER-LIVE-AUDIT.open | "Lane C fact check; Q-T9 if selectable" | facts confirmed; Q-T9 resolved; implementation pending |
| open_owner_questions | conditional Q-T9 | Q-T9 resolved; new owner items §7 |
| pb107_plan.w_runtime.blockers | — | + DEP-CLASS-1 owner decision; Lane E reconnection |

## 7. Owner items needed
1. **DEP-CLASS-1** (W-RUNTIME): live 80 / 81 / 82 `_thte_class=comfort` + G1 H1 rule → REQUEST_ONLY / PENDING_SECURITY_APPROVAL on non-H1 vehicles leaving the Red Sea zone. Decide before W-RUNTIME.
2. **Lane F pack decisions** D-MAP, D-MARSA, D-AGREE, D-LEGACY, **D-PRICE-CHECK** (before W-RATES; G3 may freeze first under Q-T7).
3. **SEC-1**: approve and send an order directly (the controller draft f4cd814 is available), or give a different instruction.
4. **New LANE C session_019Ezx5…**: confirm what it is running (no evidence).
5. **Lane E**: reconnect, then send the G5 docs review request (c9fd8930 → 6af845e1, including the refused-permit minimisation check).
6. **Booster assertion lift condition**: confirm it now reads "until a reviewed, owner-authorized Booster implementation is deployed".
7. **Generic child seats online today price at EUR 0** (non-Booster types have no owner price) — needs an owner rule before Public Booking ON (after Lane C's architecture finding).

## 8. Remaining W-RUNTIME blockers
1 Lane E docs review c9fd8930 → 6af845e1 (Lane E disconnected; not started) · 2 owner adoption of 14–16 · 3 G3 frozen + Lane E reviewed (Lane F Step 2 running) · 4 **DEP-CLASS-1 owner decision** ·
5 core-contracts-v1.0.7 tag · 6 named operator · 7 owner-approved window · 8 stable connectivity · pre-flight fresh: 9 labelled snapshot · 10 manifest · 11 #457 v2 · 12 regions ·
13 G1-M1 · 14 booster fee fail-closed assertion. During window: G1-M2; any failure → STOP / ROLLBACK; never remove booking-status alone.

## 9. Remaining Public Booking ON blockers
W-RUNTIME accepted · W-RATES accepted · G3 pack decisions applied or unresolved routes explicitly REQUEST_ONLY (incl. D-PRICE-CHECK) · Comfort + Coach configuration verified ·
G4 deployment payload independently reviewed · G4 SHADOW acceptance · G5 permit procedures operational (manual checkpoint, secure permit export, nationality / passport-number verification,
same-day deletion) · SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED + secure permit export implemented and independently reviewed · SEC-1 read-only review (blocked: §3) · live WhatsApp / Email
configuration verified · **Booster implemented as distinct EUR 2 add-on (owner-authorized, reviewed) + owner rule for other child-seat types + booster assertion** · G1-M1 / G1-M2 maintained ·
runbooks adopted (incl. G1-M3) · OWNER GO · post-ON observation and acceptance.
