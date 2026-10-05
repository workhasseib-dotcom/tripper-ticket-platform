# OWNER-DECISIONS-CONSOLIDATED-v1 — applied after OWNER-OPERATING-CONTRACT-v2

Authority: OWNER DIRECT — "OWNER CONSOLIDATED UPDATE — APPLY AFTER OPERATING CONTRACT v2" (chat, received 2026-10-05T00:41Z).
Canonical contract: OWNER-OPERATING-CONTRACT-v2 (f71cddd72981d362cbefa89f7eb6ce3cbeee8bff8f07d66e6fcfb0266e7192e0; controller
ACK: re-hashed 00:41:10Z = match). v1 (e22a3075…) is historical evidence only. v2 is NOT edited; the decisions below add to it
where v2 left them open (v2 §11 Comfort; v2 §7 discount selection). They are AUTHORITATIVE and REQUIRED READING with v2.
Production writes 0.

## Added owner decisions (beyond the v2 text)
- Commercial vehicle classes: **Economy = Sedan · Comfort = SUV / MPV / Hyundai H1 class · Minbus = Toyota Hiace / similar
  (8) · Coaster = Toyota Coaster (16) · Bus = Large Coach (40)**.
- Comfort unavailable: **NO automatic upgrade engine in v1**; Ops handles the upgrade manually based on availability.
- Upgrade discount v1: **OPS_SELECT {5%, 10%, 15%}**. The system must **calculate and display the margin before approval**.
  AI must **NOT** choose the discount automatically in v1.
- Security refusal (H1 leaving the Red Sea operating zone, 2A + 2C): Ops offers a suitable larger-vehicle upgrade with an
  Ops-selected 5% / 10% / 15% discount; no silent cancellation; no free automatic upgrade.
- H1 inside the Red Sea operating zone: up to the approved local capacity.

## Restated (already in v2; unchanged)
SELLING BASE = THE_AllPrices_v2.xlsx; EUR; +5%; round up to whole EUR; composite = sum raw approved legs → +5% once → round
once; OPERATING_RULE_WINS; future anchors (no invented prices; missing = REQUEST_ONLY); payment = COD_ONLY; age bands; infant =
1 passenger; age never changes the price; Public Transfer v1 vs Tripper Ticket / Hotel Taxi Deck; Phase 4 H1 = BACKLOG with the
Phase 3 PASS / maintenance released / no mutation evidence gate; payment recovery = NON_BLOCKER / P2 post-launch.

## Execution order (owner)
1 validate the Phase 3 retry inputs (+ BUILDER v2 ACK, PG-1 verify only, writes W0 + W2–W9 only, no new drift) → 2 owner GO
for the Phase 3 retry (short GO pack, no execution before it) → 3 Phase 4: clean clone ALONE, then full regression ALONE,
then freeze → Lane E → 4 Lane F pricing regeneration (the previous conversion is NOT final) → Lane E → 5 Public Booking
commercial integration / gate → 6 Production acceptance. Theme runs in parallel and never blocks Transfer go-live.

## Lane instructions
- **BUILDER (Lane A):** BUILDER-RETRY-PRECHECK-v1 (v2 ACK + read-only no-new-drift pre-check), then STOP.
- **Lane B:** finish the clean clone alone (no parallel heavy regression), then the full regression alone; both PASS →
  freeze → Lane E (PACK rev 3 incl. composition vs eaa933fd and the step15.php / t2-flag.php blob identity). No H1 change.
- **Lane F:** regenerate pricing-v2 (r2) per v2 §3–§5, §13 and these decisions; vehicle classes reported as Economy /
  Comfort / Minbus / Coaster / Bus with their workbook class and live id where evidence exists; outputs: canonical
  normalized routes · source row/cell provenance · raw component totals · OPERATING_RULE_WINS overrides · +5% calculation ·
  final whole-EUR price · REQUEST_ONLY routes · unresolved mapping/data gaps · frozen data SHA. Workbook unchanged; no
  deployment; STOP for Lane E. Also from evidence: the Red Sea operating zone membership of every workbook zone (GEO
  PS-RS 11 Red Sea zones vs the Sinai set, OD-GEO-3).
- **Lane C:** ACK v2 + this record; map live 79–82 to the classes above from evidence; conformance gaps of 8fb22f70 and live
  config vs v2 + this record (incl. the margin display before an Ops upgrade approval and the SUPPLIER COST source it
  needs); 8fb22f70 stays frozen until gates 1–4.
