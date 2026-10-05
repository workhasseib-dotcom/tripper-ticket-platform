# OWNER OPERATING CONTRACT — v1

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER OPERATING CONTRACT — CANONICALIZE NOW" (chat, received 2026-10-05T00:05Z) |
| Status | AUTHORITATIVE · REQUIRED READING |
| Scope | All Travel Hub Egypt commercial, tourism, transfer, DMC and operations work, in every lane and agent |
| Precedence | Overrides any earlier lane assumption, pack, default or recommendation that conflicts with it. Earlier explicit owner decisions stay in force where they do not conflict. |
| Change control | Changed only by a direct owner instruction (never by a relayed claim). A new version gets a new file (v2, …) and a new hash; v1 is never edited in place. |
| Frozen candidates | Publishing this document does NOT alter any frozen candidate. Conformance of existing candidates is checked separately and changed only through their normal reviewed deltas. |

The owner's sections 1–6 below are recorded as given. Nothing in them is an inference by the controller.

---

## 1. OWNER QUESTION PROTOCOL

For every Owner-dependent operational or commercial question:

**UNDERSTAND → ANALYZE → STATE WHAT WAS UNDERSTOOD → GIVE PROFESSIONAL RECOMMENDATION → ASK OWNER → WAIT FOR one of:**

- **APPROVED**
- **DEFER**
- **DECIDE_FOR_ME**

Never silently infer or close an Owner question.

Every relevant status must include:

**OPEN OWNER QUESTIONS: N**

If N > 0, list them explicitly.

*Register: `docs/control-center/OWNER-QUESTIONS-REGISTER.md` (the living list; it carries the count and, for each
question, what was understood, the recommendation, and the owner answer when given).*

## 2. BUSINESS ROLE

- Travel Hub Egypt is a **PRIVATE TOURISM TRANSFER OPERATOR / DMC**.
- It is **NOT** shared/group public transport.
- Private Transfer pricing is **VEHICLE / ZONE** based.
- Passenger age does **not** change the Private Transfer selling price.
- Future Shuttle pricing is a **separate product** and a separate per-seat pricing engine.
- Factory seat count is **NOT SELLABLE TOURIST CAPACITY**.

## 3. PASSENGER AGE

| Band | Age |
|---|---|
| Infant | 0–4 |
| Child | 5–11 |
| Adult | 12+ |

These affect: capacity · child-seat handling · permits/security · manifests · vehicle eligibility.

They do **NOT** change the Private Transfer vehicle price.

## 4. FINAL VEHICLE CAPACITY RULES

| Vehicle class | Sellable capacity |
|---|---|
| Hyundai H1 / similar — inside city | up to **6 pax** sellable |
| Hyundai H1 / similar — outside city / intercity | **2 Adults + 1 Child** |
| Hyundai H1 / similar — outside city / intercity, **2 Adults + 2 Children** | booking may be accepted, but operational status must be **CONFIRMED / PENDING SECURITY APPROVAL** until approval is received |
| Toyota Hiace / similar | **8 pax** sellable |
| Toyota Coaster | **16 pax** sellable |
| Large Coach / Mercedes-Benz coach class | **40 pax** sellable |

Never use factory seat count directly as booking capacity.

## 5. CHANNEL MODEL

| Channel | Rule |
|---|---|
| OnWay | B2B partner. Current booking ingestion by **email extractor**. An API can replace the extractor later, when verified cooperation / API access exists. |
| Intui | Travel Hub currently operates **PRIVATE** transfers only. |
| FindTransfers | **PRIVATE** only. |
| Kiwitaxi | **PRIVATE** only. |

- All channel bookings normalize into the **same** Travel Hub booking, operations and CRM model.
- Email extraction must remain operational until a **verified** API replaces it.

## 6. COMMERCIAL ACCOUNTING

Keep separate:

- CUSTOMER SELLING PRICE
- SUPPLIER COST
- CHANNEL COST
- LEAD / ACQUISITION COST
- MARGIN

The OnWay **2 USD** lead/acquisition cost is commercial/channel economics, **not** automatically added to the customer's
selling price.

---

## Use by lanes (controller administration)

- REQUIRED READING before any work on transfers, pricing, booking, capacity, channels, operations, CRM, DMC or commercial
  reporting. A lane states `contract_read: OWNER-OPERATING-CONTRACT-v1 <sha256>` in its ACK.
- A conflict between this contract and a lane's existing code, data or pack is reported as a CONFORMANCE GAP (file:line,
  current behaviour, contract clause). It is never fixed silently and never fixed inside a frozen candidate.
- Any question this contract leaves open is raised through §1 and entered in the register; it is never answered by
  assumption.
