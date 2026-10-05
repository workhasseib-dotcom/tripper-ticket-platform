# OWNER-DECISIONS-TRANSFER-LAUNCH-v1 — final transfer-launch decisions + CONDITIONAL Phase 3 GO

Authority: OWNER DIRECT — "OWNER FINAL TRANSFER-LAUNCH DECISIONS + CONDITIONAL PHASE 3 GO" (chat, received 2026-10-05T01:01Z).
Read with OWNER-OPERATING-CONTRACT-v2 (f71cddd72981d362cbefa89f7eb6ce3cbeee8bff8f07d66e6fcfb0266e7192e0) and
OWNER-DECISIONS-CONSOLIDATED-v1. AUTHORITATIVE · REQUIRED READING.

## Transfer-launch decisions (recorded as given)
- **T1 INTER_ZONE_REVERSE = EXPLICIT_RULE_ONLY.** A forward operating rule never authorizes or prices the reverse route. A
  reverse route without its own explicit approved rule → REQUEST_ONLY / OPS_QUOTE. Never infer symmetry. (The owner
  Base↔Zone same-price-both-directions rule in v2 is unaffected.)
- **T2 Jaz Aquaviva: KEEP HOLD NOW.** No release to Production pricing. During the Lane F regeneration: if refreshed
  geo/pricing evidence resolves Jaz Aquaviva to ONE unambiguous canonical zone, Lane F may correct the REGENERATED CANDIDATE
  data accordingly. That never authorizes a Production update. Ambiguity/conflict → keep the hold and report it. Any release
  still goes through the normal pricing review / deployment gate.
- **T6 BOOSTER SEAT** (owned by Travel Hub; supplier pricing does not set it): ARRIVAL transfers → **FREE**; all other
  transfers → **EUR 2 per booster seat**, quantity per booster. Do not generalize to any other child-restraint product.
- **T7 Group exceeds the selected vehicle's sellable capacity → NO INSTANT BOOKING → REQUEST_ONLY / OPS_QUOTE.** No automatic
  multi-vehicle price in v1.
- **T8 Confirmation states:**
  - priced + inside the Red Sea operating zone + capacity OK → **AUTO_CONFIRMED**;
  - leaving the zone, required permit not yet recorded → **PENDING_PERMIT**;
  - required permit valid and recorded → **CONFIRMED**;
  - restricted H1 case 2 Adults + 2 Children → **PENDING_SECURITY_APPROVAL**; approval received → **CONFIRMED**;
  - never a false auto-confirmation while a required permit / security approval is unresolved.
- Register: T1, T2, T6, T7, T8 closed as OWNER_DECIDED. **OPEN OWNER QUESTIONS — TRANSFER LAUNCH = 0.** N1–N7 are kept apart
  as **PARKED OWNER QUESTIONS — NON-TRANSFER-CRITICAL**, never mixed into the transfer go-live counter.

## Phase 3 — OWNER CONDITIONAL GO (W-PHASE3-2)
The owner records BUILDER's v2 ACK, the read-only no-new-drift precheck, .maintenance absent, T2 OFF, TB OFF, accepted
manifest unchanged, PG-1 verification PASS, wp-cron facts 47/47, control preflight PASS, 0 active WordPress cron lines during
the window, and no proxy/control/marker residue. **GO — CONDITIONAL.**

Before W-PHASE3-2 begins (all required; any failure or difference → STOP, no repair, no improvisation, return to owner):
1. Acquire the serialized Production lock (controller grant below).
2. Confirm the required current backup exists and is valid.
3. Run the reviewed R0 preflight.
4. Run V1 / PG-1 as READ-ONLY verification only.
5. Confirm no new Production drift.
6. Confirm order #457 remains excluded and untouched.

If all pass: execute ONLY the reviewed W-PHASE3-2 sequence of control/phase3-retry-inputs-v1
(sha256 d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54). No undeclared Production writes, no scope expansion,
no Phase 4 deployment inside the Phase 3 window.

After completion publish: result PASS / STOP; the Production write ledger; T2 / TB final state; maintenance final state;
order #457 proof; rollback / containment result if applicable.

## Controller lock grant (administration of the owner GO; nothing beyond it)
- production_lock: holder **BUILDER**, window **W-PHASE3-2**, scope = the d8e50086 sequence ONLY (writes W0, W2–W9).
- Slot: **2026-10-05 02:30–03:45 UTC**. The owner GO names no slot; this is the primary slot of the reviewed GO pack, after the
  01:40Z backup run. The owner may name another slot; until then this one stands.
- Backup condition (fail-closed reading of "required current backup exists and is valid"): the **2026-10-05 01:40Z daily set**
  is complete, 6/6 artifacts encrypted to subkey 98350B1C4AF531E7, SHA256SUMS present and checking OK. If it is missing,
  incomplete or invalid → STOP and return to the owner (no fallback to an older set without an owner decision).
- People: BUILDER confirms at R0 that a human operator is present at the operator machine for the whole window. On any
  BLOCK the 10-minute owner rule applies, then the pre-reviewed containment only.
- Order #457 proof (read-only, no PII in evidence): a fingerprint of order #457, its Booking and its Ops job (status, total,
  date_modified, meta count) taken at R0 and again after W9; they must be identical.
- No other lane mutates or reads Production from 02:15Z until the controller closes the window. Lane B/C/D/F work stays local.
- At the end: BUILDER hands back; the controller verifies the completion record and closes the lock.

## Parallel lanes
- Lane B: clean clone PASS 21/21 (owner); full regression continues ALONE; no H1; regression PASS → freeze → Lane E.
- Lane F: regenerate the pricing candidate with all final owner rules (incl. T1 explicit-reverse-only and the T2 candidate-only
  Jaz correction); no deployment → Lane E pricing-data review.
- Lane C: T6 / T7 / T8 are requirements for the later commercial integration delta (conformance list now; 8fb22f70 stays
  frozen).
- Theme continues independently and never blocks the Transfer critical path. Payment recovery = P2 post-launch, not in this
  release.
