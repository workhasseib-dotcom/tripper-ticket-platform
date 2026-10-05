# OWNER OPERATING CONTRACT — v2

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER OPERATING CONTRACT v2 — CANONICAL UPDATE" (chat, received 2026-10-05T00:34Z) |
| Status | AUTHORITATIVE · REQUIRED READING · immutable (a change means v3, a new file and a new hash) |
| Supersedes | OWNER-OPERATING-CONTRACT-v1 (sha256 e22a307568926a22a7e231c671b86ab09b9426bb2b9a473328f02cd69e835f9d, commit f8b022a), kept unchanged as historical evidence |
| Scope | All future Travel Hub Egypt tourism, transfer, DMC, commercial and operations work, in every lane and agent |
| Precedence | Overrides any earlier lane assumption, pack, default or recommendation that conflicts with it. Earlier explicit owner decisions stay in force where they do not conflict. |
| Change control | Changed only by a direct owner instruction, never by a relayed claim. |
| Frozen candidates | Publishing v2 changes no frozen candidate. Conformance gaps are reported (file:line, current behaviour, clause) and fixed only through normal reviewed deltas. |

Sections 1, 2, 9 and 10 carry v1 §1, §2, §5 and §6 unchanged. Sections 3–8 and 11 record the owner's v2 decisions as
given. Nothing here is a controller inference.

---

## 1. OWNER QUESTION PROTOCOL (unchanged from v1 §1)

For every Owner-dependent operational or commercial question:

**UNDERSTAND → ANALYZE → STATE WHAT WAS UNDERSTOOD → GIVE PROFESSIONAL RECOMMENDATION → ASK OWNER → WAIT FOR one of:**
**APPROVED · DEFER · DECIDE_FOR_ME**

- Never silently infer or close an Owner question.
- Every relevant status must include **OPEN OWNER QUESTIONS: N**; if N > 0, list them explicitly.
- Questions already answered by the owner are closed and not asked again unless new contradictory evidence materially
  changes the decision.
- Agent-answerable technical facts are resolved from source/evidence and are not counted as Owner questions.
- Register: `docs/control-center/OWNER-QUESTIONS-REGISTER.md`.

## 2. BUSINESS ROLE (unchanged from v1 §2)

- Travel Hub Egypt is a **PRIVATE TOURISM TRANSFER OPERATOR / DMC**. It is **NOT** shared/group public transport.
- Private Transfer pricing is **VEHICLE / ZONE** based.
- Passenger age does **not** change the Private Transfer selling price.
- Future Shuttle pricing is a **separate product** and a separate per-seat pricing engine.
- Factory seat count is **NOT SELLABLE TOURIST CAPACITY**.

## 3. PRICING SOURCE AND FORMULA

- **THE_AllPrices_v2.xlsx = SELLING BASE.** It is **NOT** supplier net cost.
- Currency: **EUR**.
- Public selling price: **SELLING_BASE + 5%**.
- Rounding: **ROUND_UP_TO_WHOLE_EUR**.
- Composite Zone-to-Zone operating rules:
  1. take the approved raw component prices;
  2. **SUM** the raw components;
  3. apply **+5% ONCE** to the total;
  4. **ROUND_UP_TO_WHOLE_EUR ONCE** at the end.
- Never round each leg separately.

## 4. PRICE AUTHORITY

- When an explicit workbook row conflicts with an Owner-approved operating route rule: **OPERATING_RULE_WINS**.
- The conflicting workbook value remains **source evidence only**.
- No silent conflict resolution is permitted.
- Unknown or unapproved inter-zone routing: **REQUEST_ONLY / WHATSAPP**.

## 5. FUTURE ROUTE ANCHORS

APPROVED:
- Aswan → Kom Ombo
- Aswan → Edfu
- Aswan → Abu Simbel
- El Alamein → Marsa Matrouh
- El Alamein → Alexandria

Anchor approval does **NOT** authorize an invented price. Missing selling price: **REQUEST_ONLY**.

## 6. PASSENGER AGES

| Band | Age |
|---|---|
| Infant | 0–4 |
| Child | 5–11 |
| Adult | 12+ |

- An **infant counts as 1 passenger** for vehicle occupancy / capacity.
- Age affects capacity, child-seat handling, permits/security, manifests and vehicle eligibility.
- Passenger age does **NOT** change the Private Transfer selling price.

## 7. VEHICLE OPERATING CAPACITY

**IMPORTANT CORRECTION to v1 §4:** the Hyundai H1 restriction is **NOT** "outside city". It applies when the tourist movement
**LEAVES THE RED SEA OPERATING ZONE**.

| Vehicle | Case | Sellable capacity / rule |
|---|---|---|
| Hyundai H1 / similar | Inside the Red Sea operating zone | up to **6** sellable pax |
| Hyundai H1 / similar | Leaving the Red Sea operating zone — normal restricted case | **2 Adults + 1 Child** |
| Hyundai H1 / similar | Leaving the Red Sea operating zone — **2 Adults + 2 Children** | booking may be accepted; operational status must be **PENDING_SECURITY_APPROVAL** until approval is returned |
| Toyota Hiace / similar | — | **8** sellable pax |
| Toyota Coaster | — | **16** sellable pax |
| Large bus / coach | — | **40** sellable pax |

If security approval is **refused**:
- do **NOT** silently cancel;
- do **NOT** give a free automatic upgrade;
- offer the customer a larger suitable vehicle as an **UPGRADE**, with an Owner-authorized discount between **5% and 15%**;
- the exact discount selection policy remains a **separate commercial rule**.

Factory seat count must never be used as sellable tourist capacity.

## 8. PRIVATE TRANSFER VS TOURISM TRIP — do not mix the two operating models

**TRAVEL HUB PUBLIC PRIVATE TRANSFER v1**
- A one-way private tourist transfer that leaves the Red Sea operating zone may operate at any time of day when the required
  permit has been obtained in advance.
- An outbound journey with an overnight stay and a later return is **not** a same-day tourism round trip.
- Operational statuses include **PENDING_PERMIT · PENDING_SECURITY_APPROVAL · CONFIRMED**.
- Never auto-confirm a movement that still requires approval.

**SAME-DAY TOURISM ROUND TRIPS**
- These have separate tourist-road / security / gate operating rules.
- The owner's Cairo timing and gate operating information belongs to **TRIPPER TICKET / HOTEL TAXI DECK**, not to Travel Hub
  Public Transfer v1.
- Hotel Taxi Deck is a contracted hotel-operation model: vehicles may be stationed at the hotel or fulfilled by external
  vehicles.
- Never hard-code Tripper Ticket same-day tour gate rules into Public Transfer v1.

## 9. CHANNEL MODEL (unchanged from v1 §5)

| Channel | Rule |
|---|---|
| OnWay | B2B partner. Current booking ingestion by **email extractor**; an API can replace it later when verified cooperation / API access exists. |
| Intui | Travel Hub currently operates **PRIVATE** transfers only. |
| FindTransfers | **PRIVATE** only. |
| Kiwitaxi | **PRIVATE** only. |

- All channel bookings normalize into the **same** Travel Hub booking, operations and CRM model.
- Email extraction must remain operational until a **verified** API replaces it.

## 10. COMMERCIAL ACCOUNTING (unchanged from v1 §6)

Keep separate: **CUSTOMER SELLING PRICE · SUPPLIER COST · CHANNEL COST · LEAD / ACQUISITION COST · MARGIN**.

The OnWay **2 USD** lead/acquisition cost is commercial/channel economics, **not** automatically added to the customer's
selling price.

## 11. COMMERCIAL VEHICLE CLASSES

Owner-facing commercial class set: **Economy · Comfort · Minbus · Coaster · Bus**.

Do not infer the exact physical vehicle mapping for **Comfort** until the remaining Owner question is closed.

## 12. PHASE 4 H1

- The proposed extra ".maintenance already exists" start safeguard is **BACKLOG**.
- Do **NOT** modify or restart the current Phase 4 candidate solely for H1.
- The current Phase 4 may start only when existing evidence proves:
  - Phase 3 = **PASS**;
  - Phase 3 maintenance **released**;
  - **no** Production mutation in progress.
- Otherwise **STOP**.

## 13. PRICING REGENERATION

Lane F regenerates pricing-v2 using these Owner decisions. Required output:
- canonical normalized routes;
- workbook source/cell provenance;
- OPERATING_RULE_WINS overrides;
- raw component totals;
- +5% calculation;
- final whole-EUR price;
- REQUEST_ONLY routes;
- unresolved mapping gaps;
- SHA256 / frozen data identity.

Do not modify THE_AllPrices_v2.xlsx. Do not deploy pricing. STOP for the Lane E pricing-data review.

---

## Changes from v1 (controller index; the sections above govern)

| Topic | v1 | v2 |
|---|---|---|
| H1 restriction trigger | "outside city / intercity" | **leaving the Red Sea operating zone** |
| H1 2A + 2C status | CONFIRMED / PENDING SECURITY APPROVAL | **PENDING_SECURITY_APPROVAL** |
| Security refusal | — | upgrade offer with a 5–15% owner-authorized discount; no silent cancel, no free upgrade |
| Infant occupancy | "age affects capacity" | **infant = 1 passenger** for capacity |
| Coach | Large Coach / Mercedes-Benz coach class 40 | Large bus / coach 40 |
| Pricing source / formula / authority / anchors | — (separate decisions) | sections 3–5 |
| Operating models, statuses, Tripper Ticket separation | — | section 8 |
| Commercial classes | — | section 11 |
| Phase 4 H1, pricing regeneration | — (separate decisions) | sections 12–13 |

## Use by lanes (controller administration)

- REQUIRED READING before any work on transfers, pricing, booking, capacity, permits/security, channels, operations, CRM,
  DMC or commercial reporting. A lane states `contract_read: OWNER-OPERATING-CONTRACT-v2 <sha256>` in its ACK. A v1 ACK
  no longer satisfies this.
- A conflict between v2 and existing code, data or a pack is reported as a CONFORMANCE GAP. It is never fixed silently and
  never inside a frozen candidate.
- Anything v2 leaves open is raised through §1 and entered in the register; it is never answered by assumption.
