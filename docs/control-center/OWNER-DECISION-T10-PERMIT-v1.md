# OWNER-DECISION-T10-PERMIT-v1 — permit delay / refusal (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER DECISION — T10 APPROVED" (chat, received 2026-10-05T01:35Z) |
| Status | AUTHORITATIVE · REQUIRED READING alongside OWNER-OPERATING-CONTRACT-v3 (30c2266802b26f4ea8b81e69504502ea8b1dd36d102a3815c9242e3fe7ed6f13) for Transfer launch |
| Relation to v3 | Adds to v3 §16. v3 is not modified. A change to this decision means a new record (v2). |
| Production | No Production change from this decision. W-PHASE3-2 is not affected. |

## Decision (recorded as given)

**Customer side.** The customer booking remains **CUSTOMER_BOOKING_STATUS = AUTO_CONFIRMED**. Permit processing remains an
**internal Ops concern**.

**Permit becoming operationally late** → **OPS_STATUS = PERMIT_AT_RISK**. Ops must contact the customer **before pickup** and
offer:
1. a rescheduled pickup once the permit is valid, or
2. free cancellation.

**Permit refused** → **OPS_STATUS = PERMIT_REFUSED**. Rules:
- the vehicle **MUST NOT** move without the required permit;
- **no charge** is collected;
- the customer is offered **rebooking or free cancellation**;
- do **NOT** automatically cancel the booking without Ops intervention;
- all permit status changes, customer contact and the final resolution are logged in the **Ops / audit trail**;
- changing the Ops status must **NOT** create another booking or change the agreed selling price.

## Register
T10 = CLOSED / OWNER_DECIDED. **OPEN OWNER QUESTIONS — TRANSFER LAUNCH = 0.** Parked N1–N7 stay outside the Transfer
critical path.

## Implementation
Added to Lane C's bounded dual-status delta as **D10** (PB-DELTA-DUAL-STATUS-v1-A1). Frozen candidate 8fb22f70 is not
modified directly. Workflow: bounded delta → writer → tests → Lane E review → gate.
