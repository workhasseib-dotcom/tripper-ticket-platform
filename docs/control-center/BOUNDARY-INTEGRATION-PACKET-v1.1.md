# BOUNDARY INTEGRATION PACKET v1.1 — after owner direction ~03:31Z (A1 / A2 / A3 approved; A4–A6 to prepare; A7 not authorized)

Supersedes BOUNDARY-INTEGRATION-PACKET-v1.md (bed3a30b, kept unchanged). Assembled by the controller 2026-10-09T03:38Z. Owner record: OWNER-DIRECTION-LOCAL-BOUNDARY-SUCCESSORS-v1.md.

- **Status:** A1 / A2 APPROVED; A3 APPROVED FOR LOCAL IMPLEMENTATION ONLY, behind the gate in §3.
- **Nothing is built or frozen yet.**
- **Frozen candidates stay immutable:** 57c340f8, 5fa494bb, ba581f7d, 45fda029, 51f33b5c, 901735a1, ee2ea9de, f80e3875 and the frozen list. The approvals create SUCCESSORS with NEW Phase D evidence; the old candidates are not accepted.
- **Not authorized:** Production writes, deployment, activation, pin promotion, security GO, historical booking rewrite.

## 1. Owner decisions recorded

| # | Decision | Status |
|---|---|---|
| A1 | T1 persists the validated infant count, including an explicit 0 (S-T1) | **APPROVED** |
| A2 | TB persists SERVER-GENERATED evidence that the request supplied a valid count (S-TB). Client-supplied provenance is never trusted | **APPROVED** |
| A3 | Local implementation of the consolidated scope | **APPROVED — LOCAL ONLY, behind the gate in §3** |
| A4 | D-REG as an engineering proposal with exact contents AND a proposed contracts version (engineering proposes the number) | ORDERED → Lane B |
| A5 | Bounded re-projection: procedure + evidence requirements only; no Production re-processing | ORDERED → Lane F |
| A6 | Exact permissions difference + whether an existing owner policy resolves it; no role change | ORDERED → Lane F |
| A7 | thc_ts_add Production verification window | **NOT AUTHORIZED** |

## 2. Owner-required proofs → where each is met

| # | Proof | Mechanism | Evidence required |
|---|---|---|---|
| P1 | A new validated zero progresses normally | S-T1 (TIV :105 `> 0` → `>= 0`, row 28) + S-TB server flag → provider explicit + original 0 → M13 KNOWN → assign / dispatch / complete | unit + mutants per successor; cross-component e2e C-11 (i)(vii) |
| P2 | Missing / invalid never becomes a trusted zero | E1–E7 refuse (5fa494bb). S2 REMOVES the contract-name mapping: a keyless T1-block line is deferred, and only a seal-authenticated line can be composed. The provider fails closed. G3 + EZ-F1 preconditions. C-17 cache purge in the S-T1 window | unit / mutants; e2e C-11 (iv)(v) |
| P3 | Evidence belongs to the correct ORDER, BOOKING and LINE | Seal chain + C-04 (a)–(f) + BC-1 / BC-2: <ul><li>snapshot id on THIS item;</li><li>item in THIS order;</li><li>snapshot exists and is thti_;</li><li>exactly one line;</li><li>a duplicated snapshot id → null;</li><li>strict canonical engine_args == seal;</li><li>non-Woo sources bound by their own server ids.</li></ul> | unit (one negative test per check); e2e (iv) |
| P4 | The original count equals the projected booking count; a key alone is insufficient | BC-3: the provider returns `original_infants`; M13 trusts a 0 only when explicit AND original == booking count; otherwise EVIDENCE_MISMATCH → held. Where the equality is checked (provider / M13 / both) and the ≥ 1 mismatch policy: Lane C addendum (ordered) | unit + mutant "key present, value differs" |
| P5 | Identified unresolved legacy records stay held until an audited correction | L1–L5 + fail-closed classes → INFANT_COUNT_UNVERIFIED; recordInfantCount (authorized, reasoned, audited, append-only); no cutoff, backfill or rewrite | unit; e2e (ii) |
| P6 | Exact allowlists, pins, rollback tools and backward-compatibility tests, reviewed | U3: 84 files, TSV 5cfb8f4f (Lane F). U2 / U2p / S-T1: rows in Lane C's section 6c8881ee. U1' / D-REG / rollback tools: Lane B (ordered). Backward compatibility = OLD code on NEW data (sealed `infants: 0`, the S-TB flag, held jobs, INFANT_COUNT_RECORDED, M14 tables) | Lane E review; rollback dry-run on the clone under a grant |
| P7 | Every successor tested, frozen and independently reviewed | One freeze event per successor → Lane E review → Codex where the owner relays it | freeze + review events |
| P8 | Cross-component runtime testing under a separate exclusive grant | C-11..C-13 on the 11.4.13 clone; concurrency 1 | grant + full lane records |

## 3. BUILD GATE for A3 (the owner's condition: "subject to completing Lane C's and Lane B's sections and incorporating Lane E's conditions before the affected work begins")

A unit is built ONLY when all four hold:
1. Lane C's section is posted — **DONE**: packet-section-entry-zero-provider-20261009T032655Z (6c8881ee). Its addendum (A2 server-only flag, P4 equality location, Lane E's open items, successor plan) is ORDERED.
2. Lane B's release section + D-REG proposal + rollback-tool spec are posted — **PENDING**. Lane B has posted no event since 02:44Z; an acknowledgement is requested.
3. Lane E posts booking-e-review-boundary-packet-sections-* with **READY_TO_BUILD** for that unit.
4. The controller issues a per-unit BUILD-GATE order.

**Build order once the gate opens:**
- S-T1 (Lane C, successor of 57c340f8, row 28);
- U2 ENTRY-ZERO-S2 + S-TB + U2p provider (Lane C, successor of 5fa494bb);
- U3 M13 consumer BC-3 (Lane F, successor of f80e3875);
- D-REG (writer per Lane B's proposal);
- rollback tools (per Lane B's spec);
- U1' Phase D successor with S-T1 and NEW Phase D evidence (Lane B; after S-T1 is frozen and reviewed);
- then ONE cross-component e2e under an exclusive grant, then PD-C5-1 on the final U1'.

## 4. Lane C section (6c8881ee) — key content

- **S-T1:** TIV :105 `> 0` → `>= 0` (+ comment :104), row 28 only. C-17 cache-purge gate.
- **S-TB:** QuoteService :129 stored request + `_input_infants_key => true`. Whether this flag is provably server-only, given the owner's A2 wording "client-supplied provenance must never be trusted", is ORDERED in the addendum. If a client path can carry it, it is stripped or moved to a server-only namespace.
- **S2:** the OrderLineEvidence :157-163 contract-name mapping is REMOVED.
  - A keyless line with a T1 block is deferred (infants null, T1_SEAL_REQUIRED).
  - Authentication happens at COMPOSITION in TransferCartSnapshotAdapter, because E2 runs before commerce writes the snapshot id.
  - NEW shared T1SealBinding / WooSealLookups.
- **U2p:** provider for Woo A1 / A2 / A3 + channel, plus QuoteLineInfantEvidence. It answers 3 flags + `original_infants`.
- **Allowlist rows:**
  - TIV PRE 64aad23d / candidate 4ebd9f6d → computed;
  - OrderLineEvidence PRE dd9bd403 / candidate ff51f185 → computed;
  - NEW rows: TransferCartSnapshotAdapter 3a4960e9, QuoteService dc28af45, Plugin.php 9aa00435, booking-engine main 3ffe6def;
  - NEW files: T1SealBinding, WooSealLookups, InfantCountEvidenceProvider, QuoteLineInfantEvidence;
  - the 6 other E-rows identical to 5fa494bb.
  - TARGET hash = git blob at the frozen SHA; LIVE hashes are read only at P0.
- **Unfrozen work** d50f79b5 → f796f8ad: kept, NOT a target.

## 5. U3 (Lane F, 9c0f3f51) — unchanged from v1

- The only M13 change is BC-3.
- U3 allowlist: 84 files, excluding the G1-lineage T1 / contracts / booking-status bytes.
- An integration step with byte-equality proofs both ways is required.
- The D-REG gap is now A4.

## 6. thc_ts_add — CORRECTION of v1 §6 and of the controller's earlier wording

- v1 called "R1 + R1b + H1" the "minimum for the claim … not reachable". **Withdrawn.**
- A sibling endpoint's response (H1) is EVIDENCE about the live state, not proof that thc_ts_add is unreachable. Alternative explanations include:
  - an edge / WAF / CDN / cache response;
  - a security or maintenance layer intercepting admin-ajax;
  - module disable or trip instead of G3;
  - a different removal mechanism for thc_ts_nonce than for thc_ts_add;
  - OPcache vs disk;
  - per-action rules.
- A Production web request is not write-free by definition: sessions, transients, upgrade routines, cron spawn, security / rate-limit logs, cache files and access logs are all possible.
- Lane V is writing design v3 to document both. Lane E reviews it.
- **A7 stays NOT AUTHORIZED.** No verification window is presented until v3 and its review exist.

## 7. Open items

- **Lane B:** release section, D-REG proposal (with the proposed contracts version), rollback-tool spec — pending.
- **Lane C:** addendum (A2 server-only flag; P4 equality location and the ≥ 1 mismatch policy; successor plan) — ordered.
- **Lane F:** A5 procedure; A6 permissions diff.
  - Controller note: OQ-9 ("ONLY the Operations role may record collections") covers COD collections. Applying it to infant-count corrections would be an extension, so it is not assumed.
  - OQ-12: no Production user holds travelhub_operations today.
- **Lane E:** gate verdicts per unit; review of design v3.
- **Unchanged owner items:** EZ-1..EZ-5 + E5 breadth (C-20); LC-1 / LC-2 / LC-3 / LC-5 / LC-7 / LC-8; T1-CAP-INF acceptance (now superseded in practice by the S-T1 successor; the old candidate is not accepted); COPY-INF-1; OQ-10/11/12; SEC-1.

No Production write, deployment, activation, pin promotion, security GO or Owner GO beyond A1 / A2 / A3-local is authorized. Prepared for Travel OS execution.
