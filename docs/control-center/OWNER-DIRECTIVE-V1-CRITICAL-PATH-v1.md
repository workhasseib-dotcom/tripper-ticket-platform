# OWNER PRIORITY DIRECTIVE — TRAVEL HUB CRITICAL PATH / LIVE-2 CLEANUP (received 2026-10-08 ~01:36Z)

Recorded by the controller (Travel OS). The verbatim owner text follows (the "=====" separator lines are omitted), then the controller's execution record. No Production write is
authorized.

## Verbatim

```
OWNER PRIORITY DIRECTIVE — TRAVEL HUB CRITICAL PATH / LIVE-2 CLEANUP

Primary objective remains:

FINISH TRAVEL HUB EGYPT AND GET THE FIRST SAFE ONLINE VERSION LIVE.

Do not interrupt active work unnecessarily.

1. TYPED SEATS
Accept SEATS-OQ-1 = OPTION B.
Authoritative rule:
The legacy generic "Child seats" widget/input is NOT authoritative
and must NOT generate the new EUR 2 typed-seat charge.
Typed pricing applies only through the approved typed-seat model:
- Infant Seat
- Child Seat
- Booster
Do not modify the engine merely to price the legacy generic widget.
SEATS-S1 must fix the two review findings:
1. Array/malformed seat inputs must be rejected as INVALID,
   never normalized to zero.
2. TYPED_DRIVER_SEAT_PROJECTION must be explicitly recorded
   and carried as a hard launch gate.
Then:
BUILD → TEST → FREEZE → LANE E RE-REVIEW
Phase D may prepare in parallel,
but MUST NOT final-pin or build on e5deb884.
Final Phase D dependency is the accepted SEATS-S1 successor.

2. PHASE D
Lane B may continue preparing:
- payload rows;
- Step 15 pins;
- contracts;
- preflight;
- MariaDB compatibility work;
- W-RUNTIME runbook changes.
But final Phase D candidate must use the accepted SEATS-S1 SHA.
Do not freeze Phase D against the rejected/conditional seat candidate.

3. SSH DIAGNOSIS
Do not require Owner to manually investigate WHM/cPanel.
Authorize SEC-1 to perform the already-approved READ-ONLY cPanel/WHM
security-status investigation if its existing authenticated access permits it.
Check only:
- cPHulk
- Imunify360
- firewall/security deny status
- SSH protection/rate limiting
No changes.
Do NOT:
- unblock
- whitelist
- disable security controls
- modify SSH configuration
Return only:
VERIFIED_SECURITY_BLOCK
NO_BLOCK_FOUND
UNKNOWN
Any mutation still requires a separate Owner decision.

4. F02 LOCAL CLEANUP
Park the local 34-file deletion.
It is approved in principle but is NOT on the Travel Hub launch critical path.
Do not keep asking Owner to run the PowerShell deletion script.
Production F02 remains contained by 403.
Return to local cleanup after critical launch work unless it becomes a
security blocker.

5. LANE CAPACITY
Do not wait for Lane V.
Open fresh controlled lanes where needed for non-overlapping P0 work.
No two writers may own the same scope.
Priority new workstreams:
A. M13 MINIMUM OPS DISPATCH
B. M14 MINIMUM DRIVER / VEHICLE / SUPPLIER REGISTERS
C. M04 TYPED DRIVER SEAT PROJECTION
D. PUBLIC BOOKING / FORM EQUIVALENCE + G4
Assign each to a separate writer only where scopes are cleanly isolated.

6. M13 — HARD P0
Wave 1 is not end-to-end without a traceable operational lifecycle.
Minimum required workflow:
Public Booking
→ Validated Booking
→ Ops Notification
→ Driver + Vehicle Assignment
→ Execution / Cancellation State
→ Job Closure
→ Collection / Payment State
Manual WhatsApp may be used for communication.
It is NOT a replacement for recorded assignment and closure.
Build the minimum production-grade M13 workflow.
Do not wait for a full advanced fleet-management product.

7. M14 — MINIMUM OPERATIONAL DATA
Wave 1 requires minimum real records for:
DRIVER / REP
- identity/reference
- contact
- availability/status
VEHICLE
- identifiable vehicle
- supplier/operator
- operational category
- verified passenger capacity
- verified luggage capacity
- child-seat compatibility where relevant
SUPPLIER / OPERATOR
- accountable operator/supplier record
Do not invent physical capacities.
Unknown physical evidence = UNKNOWN / REQUEST_ONLY.

8. LIVE-2 OWNER QUESTION REDUCTION
Do NOT keep all 11 LIVE-2 items as Owner questions.
Reclassify them.
TECHNICALLY DELEGATED
DRIVER-W1
EMAIL-W1
F03-2FA technical solution
FORM-W1 equivalence investigation
M13 implementation
M14 implementation
DATA INPUT REQUIRED
B2 actual vehicle/fleet evidence
REGISTERS-W1 operational records
WHATSAPP-W1 approved number / receiving role / coverage
GENUINE OWNER DECISION
PAY-W1 commercial payment policy
INFANT-RESTRAINT-1 only for interim business/safety policy.
Do not repeatedly ask the Owner technical implementation questions.

9. FORM-W1 / G4
Do NOT decide T1 vs G4 by preference.
First produce:
PUBLIC FORM TECHNICAL EQUIVALENCE REPORT
Any public form used for Wave 1 must prove:
- typed seats
- luggage count
- infant fail-closed handling
- vehicle suitability
- Marsa/post-74 alignment
- server-side pricing validation
- cart/order price consistency
- malformed/missing input rejection
- permit fail-closed
- public acceptance / SHADOW evidence
Changing the visible form must NOT bypass the established G4 behavioral gates.
If T1 proves full equivalence:
it may be proposed as the Wave 1 UI.
If it does not:
G4 remains the required public-booking path.
Do not return FORM-W1 to Owner until this evidence exists.

10. EMAIL
Technically test the current WooCommerce mail path with a real test order.
Prove that:
- customer receives the correct booking message;
- Ops receives the required message;
- booking/payment status is represented correctly.
If current mail fails:
propose the smallest supported email-provider successor.
Return to Owner only if a commercial provider decision is required.

11. F03 2FA
Security team chooses the safest maintained compatible solution.
Verify:
- privileged-user enforcement;
- recovery flow;
- no alternate privileged-login bypass;
- rollback.
Owner participation is needed only for:
- enrollment;
- recovery-material custody;
- Production execution window.
Do not ask Owner to choose a plugin unless there is a material tradeoff.

12. INFANT POLICY
Do NOT implement a new infant rule inside the current Typed Seats unit.
Keep infant policy as a separate successor after seats are accepted.
Until a final Owner decision is recorded:
preserve the current fail-closed behavior.
No active lane should be interrupted for this.

13. TRAVEL HUB FIRST
Do not start optional cleanup, dashboard polish, Qwen integration,
Superpower Brain work, or other non-critical R&D while Travel Hub P0
engineering needs writer capacity.
Travel Hub Egypt remains Priority #1.

14. NEXT CONTROL REPORT
Return only:
TRAVEL HUB — V1 CRITICAL PATH CONTROL
A. Seats S1 status
B. Phase D status
C. M13 status
D. M14 status
E. M04 status
F. Public booking / G4 status
G. SSH status
H. Security F01/F03/F14 status
I. Genuine Owner decisions remaining
J. Exact next gate

No Production write is authorized.
```

## Controller execution record (~01:38Z)

### Decisions closed by this directive

- **SEATS-OQ-1 = B: OWNER DECIDED.** Typed pricing applies only to the Infant / Child / Booster model through T1. The generic "Child
  seats" widget / REST input is never priced. The engine is not modified. SEATS-S1 (Lane C, running) already carries this, together
  with M1 (array / malformed input → INVALID) and L1 (TYPED_DRIVER_SEAT_PROJECTION carried as a hard gate).
- **Phase D:** preparation continues. The final pin and the freeze use only the accepted SEATS-S1 sha, never e5deb884.
- **SSH:** SEC-1 is authorized for the read-only cPanel / WHM security-status check (cPHulk, Imunify360, firewall deny status, SSH
  rate limiting) through its existing authenticated access. No changes are allowed. The result is VERIFIED_SECURITY_BLOCK /
  NO_BLOCK_FOUND / UNKNOWN.
- **F02 local deletion:** PARKED. It is approved in principle but is not on the critical path, and the owner is not asked again.
  Production F02 stays contained (403).
- **Infant policy:** no new infant rule goes into the seats unit. It becomes a separate successor after seats are accepted. Current
  behaviour is preserved until the owner decides.

### LIVE-2 reclassification

| Item | Class | Handling |
|---|---|---|
| DRIVER-W1 | TECHNICALLY DELEGATED | Controller decision: Ops records the driver + vehicle assignment in M13. The system produces the driver job text (typed seats via M04), and Ops sends it by manual WhatsApp. There are no driver accounts in Wave 1. |
| EMAIL-W1 | TECHNICALLY DELEGATED | M13 lane: test the current WooCommerce mail path end-to-end on the Production clone with mail capture (customer message, Ops message, booking / payment status). The Production proof is a TEST-DO-NOT-CONTACT order inside a Production window, which needs the window GO (no Production write is authorized now). If mail fails, propose the smallest supported provider successor. Go to the owner only for a commercial provider choice. |
| F03-2FA | TECHNICALLY DELEGATED | The security team chooses. Default B + D (maintained "Two Factor" plugin + reviewed enforcement mu-plugin + cPanel 2FA), unless Lane E's pack review finds a material tradeoff. Verify enforcement, recovery, no bypass, rollback. The owner is needed only for enrollment, recovery-material custody and the window. |
| FORM-W1 | TECHNICALLY DELEGATED | PUBLIC FORM TECHNICAL EQUIVALENCE REPORT first. Nothing goes back to the owner before that evidence exists. |
| SEATS-W1 | CLOSED BY DIRECTIVE | Typed seats proceed as a Wave-1 feature, subject to their gates (SEATS-S1 review, TYPED_DRIVER_SEAT_PROJECTION, Phase D, infant policy). |
| ROUTES-W1 | CLOSED BY EXISTING RULES | The reviewed fail-closed rule applies: auto-book only when both ends are mapped and no permit is needed; everything else is REQUEST_ONLY. The owner may name a narrower list. |
| B2-INPUTS | DATA INPUT REQUIRED | Actual vehicle / fleet evidence: Comfort title / slug, Comfort physical seat count, Minibus / Coach bag capacity. |
| REGISTERS-W1 | DATA INPUT REQUIRED | Driver / rep, vehicle and supplier / operator records, entered in the M14 admin (never in Git or the dashboard). Unknown physical capacity = UNKNOWN / REQUEST_ONLY. |
| WHATSAPP-W1 | DATA INPUT REQUIRED | The approved number, the receiving role and the coverage hours. |
| PAY-W1 | GENUINE OWNER DECISION | Commercial payment policy for Wave 1. |
| INFANT-RESTRAINT-1 | GENUINE OWNER DECISION | Interim business / safety policy only. |

### Lane plan (no two writers on one scope)

| Workstream | Writer | Scope (exclusive) | Start |
|---|---|---|---|
| SEATS-S1 | Lane C | Seats unit (T1 seats files, SeatAddOns, seat-addons.json, CONTRACTS #104 text) | Running (01:32Z) |
| M04 typed driver seat projection | Lane C, after SEATS-S1 freezes | A pure projection / formatter (sealed booking → typed seat breakdown for the Ops screen and the driver job text). It touches no TB-pinned file. M13 calls it. | After the SEATS-S1 freeze |
| M14 registers | Lane F | A new registers module: driver / rep, vehicle, supplier / operator records, admin CRUD, status / availability, and a read interface for M13. No T1 lineage, G3, engine or TB edits. B2 data stays separate (G3 VehicleConfig) and resumes when evidence arrives. | Now |
| M13 dispatch + lifecycle | NEW lane (bridge session on the owner's machine) | Job record, Ops notification, assignment (via the M14 read interface), execution / cancellation, closure, collection / payment state. Brings the F admin UI (00f57fb4, 792f4e23, ab4d235b) into the lineage. Includes the EMAIL-W1 clone proof. | When the lane is opened. Fallback: Lane F continues to M13 after the M14 freeze. |
| Public form equivalence report → G4 | NEW lane | First a read-only equivalence report (T1 form vs G4, against the 10 owner criteria), then the G4 successor if required. | When the lane is opened. Fallback: Lane B after the Phase D freeze. |
| Phase D | Lane B | tools/release/step15/**, contracts, payload | Running |
| Reviews | Lane E | SEC1 packs → SEATS-S1 → Phase D → M14 → M04 → M13 → report / G4 | Running |
| Security | SEC-1 | SSH read-only check → F14 desk-only lookup → F03 plan after Lane E's review | Now |

**Capacity constraint:** the controller can create only cloud sessions. Cloud sessions cannot reach the platform code on the owner's
machine, which has no Git remote. The new M13 and FORM / G4 lanes must therefore be Remote Control sessions opened on the owner's
machine. The controller dispatches to them as soon as they appear.
