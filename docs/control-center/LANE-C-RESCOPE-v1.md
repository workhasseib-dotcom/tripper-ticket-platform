# LANE-C-RESCOPE-v1 — exact file list for the cross-system delta (NO CODE), then STOP

Authority: OWNER-DECISIONS-S1-S4-S5-v1 (70e86dbf…); controller PB-RESCOPE-CROSS-SYSTEM-v1. Your plugin-only design (PB-DELTA-REPORT
e452f7f0) is NOT accepted: S1 (replace the T1 rejection), S4 (no listener bypass), S5 (booster in the canonical engine) and
item 8 (no plugin-local status truth). No code; 8fb22f70 unchanged; no Production read during W-PHASE3-2; Production writes 0.

Return PB-RESCOPE-FILES.md (+ sha256, event booking-pb-rescope-files-<UTC>):
1. for each module M1–M11 in PB-RESCOPE-CROSS-SYSTEM-v1 §2: exact files and lines, ADDED vs MODIFIED, owning candidate
   (Production runtime b1111b55 / contracts 1.0.7 / 8fb22f70 / Phase 3 eaa933fd / Phase 4 a6562049), Step15-pinned yes/no;
2. **the Phase 4 overlap check: does any M3/M4 file appear in a6562049's 13-file PAYLOAD (4ceb4e07)?** Yes/no per file;
3. the migration design (M1) and the contracts 1.0.8 field list (M2), with the consumers that must be retested;
4. the permit source-of-truth wiring (M11): GEO zone data → nodes, no second source;
5. a refined estimate per module; anything that would need an owner decision beyond C1 / C2 → state it, do not decide.
Then STOP.
