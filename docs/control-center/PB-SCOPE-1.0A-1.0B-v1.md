# PB-SCOPE-1.0A-1.0B-v1 — SUPERSEDED by PB-RESCOPE-CROSS-SYSTEM-v1 (owner rejected 1.0A, 2026-10-05T02:20Z) — historical draft

Opened 2026-10-05T02:04Z on the owner's instruction "LANE C BOUNDEDNESS FINDING — STOP BUILD". Production writes 0.

## Status
- **Boundedness check of PB-DELTA-DUAL-STATUS-v1 (+ A1 D10): FAILED** (Lane C finding, relayed by the owner). The required
  behaviour crosses: Public Transfer · Booking Engine · Booking DB schema · Contracts · T1 validation · Operations
  projection/state · Ops actions/UI · audit/contact logging · pricing/booster logic · Woo cancellation behaviour.
- **BUILD STOPPED.** No code change is authorized. Frozen 8fb22f70 stays unchanged.
- Contract v3 §16 and OWNER-DECISION-T10-PERMIT-v1 remain the owner's target behaviour. This record only splits WHEN each
  part can be built safely.

## Owner recommendation for launch scope (recorded as given; final approval after the report)
**TRANSFER LIVE 1.0A.** Instant booking may go live only for routes that do NOT require permit/security handling. For those:
lead ≥ 4 h + approved price + valid capacity + eligible route ⇒ CUSTOMER_BOOKING_STATUS = AUTO_CONFIRMED. Any route
requiring permit or security handling ⇒ REQUEST_ONLY / OPS_CONFIRMATION until the full cross-system dual-status
implementation is complete. Do NOT claim PENDING_PERMIT / PENDING_SECURITY_APPROVAL automation until Booking + Contracts + T1
+ Operations support it end-to-end. Do not patch around the Booking Engine in the public plugin. Do not duplicate status
truth in JSON or plugin-local fields. Do not add direction-specific booster pricing outside the canonical pricing engine if
that would break quote / re-price parity.

## A. LAUNCH-CRITICAL SAFE SCOPE (1.0A) — to be confirmed by the report
| Item | Status |
|---|---|
| Instant AUTO_CONFIRMED only for no-permit / no-security routes with lead ≥ 4 h + approved price + valid capacity + eligible route | proposed |
| Permit / security routes, lead < 4 h, over capacity, unapproved routes → REQUEST_ONLY / OPS_CONFIRMATION | proposed |
| Whether 1.0A needs ANY change outside the public-transfer plugin / frozen core candidates | **open — Lane C report item 4** |

## B. POST-LAUNCH DUAL-STATUS / PERMIT-OPS IMPLEMENTATION (1.0B)
Full v3 §16 + T10: two status fields end-to-end, OPS_STATUS lifecycle incl. PERMIT_AT_RISK / PERMIT_REFUSED, Ops actions/UI,
no-dispatch guard, audit/contact trail, booster pricing in the canonical engine, Woo cancellation alignment. Minimum
files/modules: **open — Lane C report item 3**.

## Gaps to classify (owner list; each gets: area, evidence file:line, 1.0A impact, 1.0B fix, launch blocker yes/no)
| # | Gap | Classification |
|---|---|---|
| G1 | Permit source-of-truth conflict | pending report |
| G2 | Booster pricing engine gap | pending report |
| G3 | Woo auto-cancel conflict | pending report |
| G4 | Ops audit / contact gap | pending report |
| G5 | Reschedule limitation | pending report |
| G6 | Missing permit propagation | pending report |

## Next
Lane C completes PB-DELTA-REPORT (LANE-C-PB-SCOPE-REPORT-v1) and STOPS. The controller then completes sections A/B and the gap
table, and brings the owner the 1.0A scope decision.
