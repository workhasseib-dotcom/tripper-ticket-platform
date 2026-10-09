# BOUNDARY INTEGRATION PACKET v1 — infant-count provenance (S-T1, S-TB, provider, ENTRY-ZERO S2, M13 consumer)

Assembled by the Travel OS controller, 2026-10-09T03:30Z, per owner directive ~02:57Z (OWNER-DIRECTIVE-BOUNDARY-INTEGRATION-PACKET-v1.md).

- **Status:** SPEC ONLY. Nothing is built, frozen, deployed or run on Production. Pins are PENDING.
- **Phase D 51f33b5c** stays PREPARED_NOT_ACCEPTED.
- **This is a review packet, not acceptance.** It is assembled only from posted lane events (status/current/events). Each source is cited by event id, with its document hash where one was posted.

## 0. Section status

| Section | Owner (lane) | Source event | Status |
|---|---|---|---|
| Boundary design (S-T1, S-TB, B2 seal binding, B3 S2, proof matrix) | C | provider-boundary-proposal-v2-20261009T025000Z (doc PROVIDER-BOUNDARY-PROPOSAL-v2.md 6fa307ca…) | POSTED; Lane E DESIGN ACCEPTABLE (booking-e-review-provider-boundary-proposal-20261009T025002Z) |
| Lane F final response | F | provider-boundary-concurrence-20261009T030652Z | **AGREE_WITH_CONDITIONS** (BC-1..BC-3) |
| Consolidated conditions C-01..C-20 | E | booking-e-boundary-conditions-consolidated-20261009T030513Z | POSTED |
| U3 M13 consumer section | F | packet-section-m13-consumer-20261009T030957Z (doc 9c0f3f51…; allowlist TSV 5cfb8f4f…) | POSTED, spec only |
| Release / sequence draft (doc 21 v1) | B | phase-d-entry-zero-deploy-doc-draft-20261009T024437Z (901735a1, b96440b0) | DRAFT; Lane E: 6 findings DOC21-1..6 (booking-e-review-entry-zero-deploy-doc-draft-20261009T030112Z) |
| **Unit sections S-T1 / S-TB / U2p / S2** (exact changes, allowlists, C-04 binding, rollback, test plan) | C | packet-section-entry-zero-provider-* (ordered trig_01SdpHSuikMoLHraQe8Mo1cN, 03:01Z) | **PENDING — not posted at 03:25Z** |
| **Release section doc 21 v2** (allowlists, pins and rollback per unit) | B | phase-d-boundary-packet-release-section-* (ordered trig_01CLrhBp39cBpXMRA7xavgM3) | **PENDING — not posted at 03:25Z** |
| Lane E section review | E | booking-e-review-boundary-packet-sections-* | **PENDING** (waits for C and B) |
| thc_ts_add verification design v2 | V | thc-ts-add-verification-design-v2-20261009T030952Z (doc 8efdfd6d…) | POSTED, NOT executed; Lane E review not yet ordered |

## 1. The problem, in one paragraph

These facts are reproduced by Codex and by Lane E (booking-e-review-codex-entry-zero-dependency-20261009T022700Z), and confirmed by Lane C and Lane F:
- The corrected T1 path (T1-CAP-INF 57c340f8) validates an explicit 0 but SEALS it as an absent key (TIV :104-105). A historical or defaulted zero has the IDENTICAL stored shape, so no existing field separates them.
- The TB book path does not store the caller's input at all.
- So without a write-time change, the system can EITHER trust every keyless zero, which breaks R2 (ENTRY-ZERO 5fa494bb's E2(i)), OR hold every new zero, which breaks R1 (M13 ee2ea9de).

## 2. Units of the consolidated scope

| Unit | What it is | Changes | Requires owner approval |
|---|---|---|---|
| **S-T1** (= LC-6 (d); condition C-01) | T1 seals `infants` explicitly, INCLUDING 0 | TransferIntakeValidation.php :104-105 (row 28, TIV 4ebd9f6d → new). Not the handler (Lane E DOC21-2 corrects doc 21). Supersedes the T1-CAP-INF rows in Phase D 51f33b5c → U1' re-preparation + re-review + Codex + T1-CAP-INF e2e | **YES** |
| **S-TB** (C-02) | The TB book path persists `_input_infants_key = true` (E1 guarantees the key exists). The provider reads only that flag | QuoteService.php, +1 line, no schema change. A new row on the ENTRY-ZERO successor | **YES** (alternative: accept that book-path zeros stay held while TB is OFF) |
| **U2p provider** (C-03, C-04, C-10; BC-1, BC-2) | A read-only, fail-closed answer to M13's filter travelhub_operations_infant_count_evidence | Two new read-only classes: transfer-booking (Woo / channel) and booking-engine (quote conversion). See §3 for the binding | Covered by the scope approval |
| **U2 ENTRY-ZERO-S2** (C-05) | E2(i) maps keyless → 0 ONLY for a seal-authenticated line. That 0 is history, never provenance; M13 holds it as L1 | OrderLineEvidence only; the other 6 E-rows stay byte-identical to 5fa494bb | Covered by the scope approval |
| **U3 M13 consumer** (BC-3) | M13 trusts a booking 0 only when `explicit_infants_key === true` AND `original_infants === 0`; otherwise EVIDENCE_MISMATCH → held | InfantEvidenceReader KEYS, FilterInfantEvidenceReader::normalise, LegacyInfantZero::classify (file:line in Lane F's section). No other M13 change, per the probe: 22 shapes + 7 invalid inputs, 0 mismatches | Covered by the scope approval |
| **D-REG** (NEW gap from Lane F) | Dependencies M13 needs that are in NO unit today: booking-status G1 DispatchGuard (without it every register assignment is refused), M04 typed seats ddc2019f (without it every vehicle is refused and there is no driver text), the M14 registers f1abfd52, and the contracts rows 303a5d8c | A unit must be DEFINED | **YES** — unit definition and contracts version |
| **Contracts integration** (C-19) | The M14 contracts records must be integrated onto U1's contracts f158a810 under a NEW unique version: 57c340f8, 303a5d8c and f80e3875 all claim 1.0.7 with different bytes | Separate reviewed unit, or a U1 re-preparation | **YES** — the version number (owner / Lane B) |

## 3. How each owner requirement is met (on paper)

| Req | Owner requirement | Mechanism | Paper status |
|---|---|---|---|
| R1 | Explicit validated zero persists and progresses normally | S-T1 (T1 / G4) + S-TB (TB) make a new 0 carry an explicit key. Provider explicit=true + original_infants=0 → M13 KNOWN → assign / dispatch / complete | **MET ONLY IF S-T1 and S-TB are approved.** Otherwise new zeros are HELD: safe, but R1 is not met |
| R2 | Missing / invalid input never creates trusted provenance | E1–E7 refuse missing / invalid (5fa494bb); the provider fails closed (null on exception / unreadable / non-bool); S2 maps only authenticated lines; BC-3 value binding; preconditions G3 + EZ-F1; C-17 cache purge | Met on paper once C-04 and C-17 are in the build |
| R3 | Server evidence matched to the correct booking and line | B2 seal chain (_travelhub_booking_snapshot_id → thti_ snapshot → sealed request == engine_args) **plus** C-04 / BC-1..BC-3: (a) the item belongs to the booking's source order; (b) seal ↔ item is 1:1 — a duplicated snapshot id answers null, because handoffToCart stamps the same id on every line of a snapshot (verified at 5fa494bb); (c) select THIS item's line, not lines[0], and a T1 snapshot must hold exactly one line; (d) strict canonical comparison; (e) sealed infants == booking party infants; (f) non-Woo sources bound by their own server ids | **NOT met by v2 as written.** It is met only when Lane C's unit section specifies C-04 (a)–(f) — PENDING |
| R4 | Only identified unresolved records are held | KNOWN: operator, tour / hotel / other Woo evidence, raw-args / raw-payload / quote-party / S-TB / S-T1 explicit 0. HELD: L1 authenticated keyless sealed T1, L2 keyless widget / admin, A3 without the S-TB flag, L3 keyless channel, L4 / L5 party-less quote / REST, plus the fail-closed cases (provider absent, unbound, mismatch, pre-U3 job without provenance) | Met on paper with the provider (closes M13L-C1) |
| R5 | No cutoff, backfill or historical rewrite | The classifier reads no date (static test LA14). Booking counts are never overwritten (bookingRaw kept); a correction is a new audited append-only entry. Historical keyless records stay held; no backfill | Met on paper |
| R6 | Exact allowlists, pins and reviewed rollback per unit | U3 allowlist DONE as a spec (84 runtime files: 48 added, 36 modified, 0 deleted, across operations + 3 M14 modules; excludes the G1-lineage T1, contracts and booking-status bytes). U1' / U2' / U2p allowlists PENDING (Lane C / Lane B). **No reviewed rollback tool exists for U2 / U2p / U3** (Lane B, Lane F, Lane E agree). C-18 requires a tool per unit, a forward-compatibility test of old code on new data, and a rehearsal on the 11.4.13 clone | **NOT met.** Allowlists are partial; rollback tools are not built |
| R7 | Cross-component tests: new zero, legacy unresolved zero, nonzero infants, dedicated-seat capacity | C-11 (i)–(vii) through the real stack, plus Lane F's 7 M13-side groups: new explicit 0 per shape → full lifecycle; legacy → held → audited correction; nonzero normal; lap 0 / Infant Seat 1 / over-limit REQUEST_ONLY; forged / unbound / mismatch / exception → held; missing / invalid → UNKNOWN; re-projection. C-12 whole-log fatal scan; C-13 full run records | Specified, not run (needs builds + an exclusive grant) |

## 4. Deployment sequence (Lane B S-A as refined by Lane F and Lane E)

U1 Phase D (with S-T1 **re-prepared BEFORE the U1 freeze**; otherwise S-T1 costs a second W-RUNTIME window) → U2 ENTRY-ZERO-S2 + S-TB + U2p provider (one window) → D-REG (DispatchGuard + M04 + M14 + contracts integration) → U3 M13 consumer → only then Public Booking ON.

**Gate rules:**
- Public Booking must not take traffic before S-T1 is live. Otherwise every new zero-infant booking is held: fail-safe, but R1 is not met.
- C-17: the S-T1 window must purge the page cache / CDN for every [th_transfer_intake_t1] page and prove the served HTML pre-fills no infants value. Otherwise a cached old page would post a pre-filled 0 that S-T1 then trusts.

**Rollback order** (consumer before producer): U3 → U2p → U2 → U1.

**Data effects of a rollback (honest):**
- refused orders, NEEDS_REVIEW imports, audit / ops events and M14 tables persist;
- rolling U3 back makes held jobs assignable under the baseline rules, so the read-only held list goes to Ops BEFORE the rollback;
- explicit keys written under S-T1 / S-TB stay in the data;
- forward-compatibility of the old code with that data is a required test (C-18).

## 5. Open items that stay open after a scope approval

- C-04 binding spec (Lane C section, pending).
- Lane B release section v2 (pending).
- Lane E section review (pending).
- Reviewed rollback tools U2 / U2p / U3 (C-18).
- D-REG unit definition.
- The contracts version.
- Builds → freezes → Lane E reviews → the cross-component e2e under an exclusive grant (C-11..C-13).
- Codex on the final successors.
- Production read-only facts P1–P7 (LC-2 count, G3 and EZ-F1 live state, REST callers, channel partners, open carts, cache layers). Each needs its own owner GO.

## 6. thc_ts_add — corrected verification design (Lane V v2, NOT executed)

**Bootstrap facts** (WP 7.1.2 / WP-CLI 2.12.0, cited):
- `--skip-plugins` only filters `active_plugins` until `plugins_loaded`. Must-use plugins, drop-ins, wp-config and core `init` still load. So skipping plugins proves nothing about the guard.
- It also loads the thc modules WITHOUT WooCommerce. A fatal mid-include trips the thc-loader breaker on Production: it writes `thc_modules_tripped` and e-mails the admin.
- So **R2b (wp eval-file) is DROPPED.**

**Context gap:** no CLI check proves the live HTTP state. Differences include the SAPI / ini, OPcache, wp-config branches, edge / WAF rules and object cache.

**Claims table (summary):**

| Check | Proves | Does not prove |
|---|---|---|
| R1 | the DISK bytes of the 4 files | that they load |
| R1b | no other file registers thc_ts_add or defines a kill switch | runtime-built names |
| R1c | which drop-ins exist | — |
| R2a (`wp config has/get` static parse + `wp db query` SELECT, NO WordPress bootstrap) | the wp-config TEXT constants and the STORED loader options | the runtime HTTP state |
| R3 | counts of transfer order lines since S0 | which path created them |
| **H1** (ONE anonymous GET `admin-ajax.php?action=thc_ts_nonce&_cb=<epoch>`) | in the LIVE HTTP context, whether the sibling endpoint is registered: 400 + body "0" = not registered | — |

- thc_ts_nonce writes nothing (wp_create_nonce is a hash). Its write profile is one ordinary visitor request.
- thc_ts_ac (it writes a transient) and thc_ts_add are NEVER called.

**Minimum for the claim "thc_ts_add is not reachable anonymously on Production now": R1 + R1b + H1, in one window.** G3 removes thc_ts_nonce and thc_ts_add in the same loop, and no other registrar exists.

**Residual risk:** OPcache differing from disk, a host rule specific to thc_ts_nonce, runtime-built names, state changing after the window. thc_ts_add itself is not probed.

**A CLI-only combination gives "configured off / unregistered in a CLI process", not the live claim.** Use it only if the owner refuses H1, and label it so.

**Still to come:** Lane E's review of design v2 (being ordered now). Nothing is executed until the owner's explicit GO and window.

## 7. Precise approval request (the owner's decisions; NONE is inferred)

| # | Decision | Recommended by | Effect if approved | Effect if not |
|---|---|---|---|---|
| A1 | **Approve S-T1:** T1 seals `infants` explicitly incl. 0 (TIV row 28). Decide BEFORE the U1 freeze | Lanes C, E, F | U1' is re-prepared from 51f33b5c; re-review + Codex + T1-CAP-INF e2e; R1 met for T1 / G4 | Every new zero-infant T1 / G4 booking waits for an Ops-recorded count; R1 not met |
| A2 | **Approve S-TB:** the book path records `_input_infants_key` — OR accept that book-path zeros stay held while TB is OFF | Lanes C, E, F | R1 met for TB bookings | TB zeros held (TB is OFF today) |
| A3 | **Authorize LOCAL build** of the consolidated scope: provider (C-03 / C-04 / BC-1..BC-2), ENTRY-ZERO-S2 (C-05), S-TB, S-T1 (if A1), M13 consumer BC-3 — each a successor, frozen, then Lane E review; plus rollback tools + forward-compat tests (C-18); then one cross-component e2e under an exclusive grant (C-11..C-13). No deployment, no pins, no Production | controller | Implementation starts; scope fixed by this packet | Nothing is built; the packet stays a spec |
| A4 | **D-REG unit:** define the unit that carries booking-status G1 DispatchGuard + M04 ddc2019f + M14 f1abfd52 + contracts rows, and choose the new contracts version (instead of the colliding 1.0.7) | Lanes F, E | M13 can assign and dispatch after deployment | M13 refuses every register assignment and vehicle |
| A5 | **U3-O1:** re-project NON-TERMINAL pre-U3 Ops jobs through the existing idempotent projector in the U3 window (derived job facts only; not a booking backfill). Size it with LC-2 | Lane F | pre-U3 jobs get provenance | pre-U3 zero jobs stay held until re-projected |
| A6 | **LC-4:** correction authority = travelhub_operations only (ROLE_ONLY_ACTIONS; a separate reviewed change) | Lanes F, E | narrower authority | the default C-18 answer, incl. admin / owner_management |
| A7 | **thc_ts_add read-only window:** GO for R1 + R1b + R1c + R2a + H1 (+ optional R3), as in design v2, run by you or a named operator. Raw output private | Lane V (Lane E review pending) | the live claim is established | G3 state stays UNDETERMINED (repo-guarded only) |

**Still open and unchanged:**
- EZ-1..EZ-5 + E5 breadth (C-20);
- LC-1 / LC-2 / LC-3 / LC-5 / LC-7 / LC-8;
- T1-CAP-INF acceptance;
- COPY-INF-1;
- OQ-10/11/12;
- SEC-1.

No Production write, deployment, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
