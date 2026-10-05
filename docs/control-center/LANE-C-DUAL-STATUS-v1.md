# LANE-C-DUAL-STATUS-v1 — Lane C: report the bounded delta for contract v3 §16 (REPORT FIRST, no code yet)

1. Read and ACK OWNER-OPERATING-CONTRACT-v3 (control/owner-operating-contract-v3): `contract_read: OWNER-OPERATING-CONTRACT-v3 <sha256>`.
2. Read PB-DELTA-DUAL-STATUS-v1 (control/pb-delta-dual-status-v1). Against frozen 8fb22f70 (do NOT modify it), report
   PB-DELTA-REPORT: for each of D1–D9 and the §14–§15 carry-ins, the exact files and lines affected, ADDED vs MODIFIED, any data
   / meta / migration needs (none on Production), the current status handling found (incl. every place a PENDING_* value can
   reach a customer), the test list, and an estimate. Flag anything that would touch a scope-out item → STOP and report.
3. Event booking-pb-delta-report-<UTC>; then STOP for the controller's boundedness check. Implementation only after that check,
   on a NEW commit on transfer/public-booking-v1. Production writes 0. No Production read during W-PHASE3-2 (02:15Z until close).
