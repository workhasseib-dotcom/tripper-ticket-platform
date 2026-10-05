# OWNER-DECISION-P2-W-PHASE3-3-v1 — corrected backup condition + W-PHASE3-3 grant

Authority: OWNER DIRECT — "P2 — APPROVED" (chat, received 2026-10-05T02:52Z). Production writes so far 0. Immutable record.

## Owner decision (recorded as given)
The previous W-PHASE3-2 STOP was caused by the incorrectly specified start condition, not by a Production or backup failure.
**Corrected backup start condition** (replaces condition 2 of the W-PHASE3-2 grant):
1. **Newest DAILY backup:** 5/5 encrypted artifacts present · encrypted with the approved current key (subkey
   98350B1C4AF531E7) · manifest/checksums PASS · result OK. The daily set is NOT expected to contain code.tar.gz.gpg; never
   require 6 encrypted artifacts from a daily set.
   **AND**
2. **Latest restore-proven WEEKLY backup** (20261004T184648Z-weekly, RESTORE_PROOF PASS) provides the code archive and remains
   valid for code recovery.

**W-PHASE3-3 authorized** with the SAME reviewed scope: control/phase3-retry-inputs-v1, sha256
d8e5008658a58299a2c129062d449dba4ae5edffcf999459acd9ab8deeefbe54 (Production writes W0, W2–W9; no W1). All other conditions
are unchanged.

Before the first Production write: acquire a fresh serialized Production lock · re-confirm operator presence for the full
selected window · re-run R0 from the beginning · V1 stays read-only · no new Production drift · #457 before-fingerprint · T2/TB
state verification. **Any failure → STOP.** No scope expansion. No Phase 4 work inside this Production window.

## Controller grant (administration of the owner decision)
- production_lock: holder **BUILDER**, window **W-PHASE3-3**, scope = the d8e50086 sequence ONLY.
- Slot: **2026-10-05 03:15–04:30 UTC** (the owner named none; the earliest offered slot 03:00–04:15 was moved 15 min to leave
  time for the relay and the operator confirmation). If the human operator cannot confirm presence for the full 03:15–04:30
  window by 03:10Z, the slot is **04:00–05:15 UTC** instead. Never a shorter window; never a start without a full-window
  confirmation.
- Start conditions (all required, in order; any failure → STOP, no repair, return to the owner):
  1 lock held by BUILDER (this grant) · 2 the corrected backup condition above (newest daily 5/5 + checksums + result OK on
  98350B1C4AF531E7, AND weekly 20261004T184648Z restore-proven) · 3 R0 re-run from the beginning, incl. the human operator
  present for the full window · 4 V1 / PG-1 read-only PASS · 5 no new Production drift · 6 order #457 + Booking + Ops job
  fingerprint at R0 (expected 3205078e…, identical after W9) · 7 T2 OFF and TB OFF verified.
- Results required after W9 or STOP: WINDOW_RESULT PASS/STOP · Production write ledger · T2/TB final · maintenance final ·
  #457 before/after · containment result if any. BUILDER hands back; the controller verifies and closes the lock.
- No other lane reads or writes Production from 03:10Z until the controller closes W-PHASE3-3.
