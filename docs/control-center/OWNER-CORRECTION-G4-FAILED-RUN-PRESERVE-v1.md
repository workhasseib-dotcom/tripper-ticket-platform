# OWNER CURRENT-STATE CORRECTION — PRESERVE FAILED EVIDENCE (verbatim)

Received in the controller chat 2026-10-08 ~22:58Z (UTC). Recorded verbatim. Controller handling is in CONTROL-LIFECYCLE-AND-PREPARED-ORDERS-v1.md §69.

---

CURRENT-STATE CORRECTION — PRESERVE FAILED EVIDENCE

Codex inspected the local G4 run at D:\eg4c1.

The results exist locally. Distinguish:
LOCAL_FILES_PRESENT
from
CONTROLLER_RECEIVED
and
INDEPENDENTLY_ACCEPTED.

The failed run includes more than the six public-form checks:
- e2e-107: 18/28
- g1: exit 255
- a1: 1/13
- region-s1: 3/11
- a2: 15/16
- r74: 2/11

The corrected booking-status harness files from 45fda029 differ from those inherited by this G4 run. Lane E must reconcile that test lineage before classifying the failures.

For the new C3/C4c failures, the recorded preview and final statuses both show AUTO_CONFIRMED. Identify the exact failed assertion; do not infer a product classification defect or dismiss it as a harness defect from the summary alone.

Codex’s current process check found zero PHP/MariaDB/MySQL processes. Historical shutdown and slot release still require their execution records.

Required next steps:
1. Transport the frozen harness, start record, complete outputs, hashes and shutdown/release evidence.
2. Lane E independently classifies every failure, including inherited regression failures.
3. Preserve this failed run.
4. Any harness correction becomes a separate test-only successor.
5. Rerun only under a valid explicit exclusive grant.
6. Keep G4-C1 open; CHAIN_DONE is not PASS.

Correct the communications row:
Codex already reviewed 9ba809d0 and returned REVIEW_STOP for S1-01–S1-03.

Report:
D:\product-delivery-control\reviews\CUSTOMER-COMMS-S1-9ba809d0\INDEPENDENT-REVIEW.md

It needs evidence transport and a corrective successor, not another CLI setup or duplicate review.

No Production changes, deployment or inferred Owner GO.

Prepared for Travel OS execution.
