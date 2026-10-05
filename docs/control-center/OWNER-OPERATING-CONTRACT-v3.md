# OWNER OPERATING CONTRACT — v3

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER DECISION — TRANSFER 4-HOUR CUT-OFF / DUAL STATUS MODEL" (chat, received 2026-10-05T01:26Z), plus the owner decisions of 2026-10-05 recorded in OWNER-DECISIONS-CONSOLIDATED-v1 (d560e0ab…) and OWNER-DECISIONS-TRANSFER-LAUNCH-v1 (51603917…) |
| Status | AUTHORITATIVE · REQUIRED READING · immutable (a change means v4, a new file and a new hash) |
| Supersedes | OWNER-OPERATING-CONTRACT-v2 (sha256 f71cddd72981d362cbefa89f7eb6ce3cbeee8bff8f07d66e6fcfb0266e7192e0, commit c1b5ff87), kept unchanged as historical evidence; v1 (e22a3075…) likewise |
| Scope | All future Travel Hub Egypt tourism, transfer, DMC, commercial and operations work, in every lane and agent |
| Precedence | Overrides any earlier lane assumption, pack, default or recommendation that conflicts with it. Earlier explicit owner decisions stay in force where they do not conflict. |
| Change control | Changed only by a direct owner instruction, never by a relayed claim. |
| Frozen candidates | Publishing v3 changes no frozen candidate. Conformance gaps are reported and fixed only through normal reviewed deltas. |

Sections 1–13 carry v2 unchanged, except for the amendments marked "v3" in §7, §8 and §11. Sections 14 and 15 consolidate the
owner decisions of 2026-10-05. Section 16 is the new owner decision. Nothing here is a controller inference.

---

## 1. OWNER QUESTION PROTOCOL (unchanged from v1 §1 / v2 §1)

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
| Hyundai H1 / similar | Leaving the Red Sea operating zone — **2 Adults + 2 Children** | booking may be accepted; **internal OPS_STATUS = PENDING_SECURITY_APPROVAL** until approval is returned (customer status per §16) |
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
- **Amended in v3 (see §16):** PENDING_PERMIT and PENDING_SECURITY_APPROVAL are **internal OPS_STATUS values only**, never
  customer booking statuses. The customer status follows the 4-hour cut-off rule in §16.
- Permit completion is an Ops responsibility before vehicle movement.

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

**Amended in v3:** the Comfort mapping question is closed; the class-to-vehicle mapping is in §14.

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

## 14. COMMERCIAL VEHICLE CLASSES, UPGRADES AND DISCOUNT (owner 2026-10-05, from OWNER-DECISIONS-CONSOLIDATED-v1)

| Class | Vehicle | Sellable capacity |
|---|---|---|
| Economy | Sedan | — |
| Comfort | SUV / MPV / Hyundai H1 class | H1 per §7 |
| Minbus | Toyota Hiace / similar | 8 |
| Coaster | Toyota Coaster | 16 |
| Bus | Large Coach | 40 |

- Comfort unavailable: **no automatic upgrade engine in v1**; Ops handles the upgrade manually based on availability.
- Upgrade discount v1: **OPS_SELECT {5%, 10%, 15%}**. The system calculates and **displays the margin before approval**. AI never
  chooses the discount in v1.
- Security refusal: Ops offers a suitable larger-vehicle upgrade with an Ops-selected 5% / 10% / 15% discount; no silent
  cancellation; no free automatic upgrade.
- Launch payment = **COD_ONLY**.

## 15. TRANSFER-LAUNCH RULES (owner 2026-10-05, from OWNER-DECISIONS-TRANSFER-LAUNCH-v1; T8 amended by §16)

- **INTER_ZONE_REVERSE = EXPLICIT_RULE_ONLY.** A forward operating rule never authorizes or prices the reverse route. A reverse
  without its own explicit approved rule → REQUEST_ONLY / OPS_QUOTE. Never infer symmetry. (Base↔Zone same price both ways,
  §3–§4, is unaffected.)
- **Jaz Aquaviva: KEEP HOLD.** A pricing regeneration may correct the regenerated CANDIDATE data only when refreshed evidence
  gives one unambiguous canonical zone. Never an automatic Production update; release only through the pricing review /
  deployment gate. Ambiguity → keep the hold and report.
- **BOOSTER SEAT** (Travel Hub-owned; supplier pricing does not set it): ARRIVAL transfers **FREE**; all other transfers
  **EUR 2 per booster seat**, per booster. Not generalized to any other child-restraint product.
- **Group above the selected vehicle's sellable capacity → no instant booking → REQUEST_ONLY / OPS_QUOTE.** No automatic
  multi-vehicle price in v1.
- The earlier confirmation-state rule (T8) is **superseded by §16** for customer-facing status. Its internal requirements
  (permit, security approval) are kept as OPS_STATUS.

## 16. PUBLIC TRANSFER BOOKING — 4-HOUR CUT-OFF / DUAL STATUS MODEL (owner 2026-10-05T01:26Z)

This supersedes the previous customer-facing use of PENDING_PERMIT and PENDING_SECURITY_APPROVAL.

**Two separate status fields — mandatory for Transfer v1.** Never use one field for both:
- **CUSTOMER_BOOKING_STATUS**
- **OPS_STATUS**

**Customer status.** For an otherwise valid and priced Private Transfer:
- if **PICKUP_TIME − BOOKING_TIME ≥ 4 HOURS**, and the route is eligible, the vehicle capacity is valid and the required
  commercial pricing exists → **CUSTOMER_BOOKING_STATUS = AUTO_CONFIRMED**;
- a permit or security approval still being processed must **NOT** make the customer's booking appear unconfirmed.

**4-hour cut-off.** If **PICKUP_TIME − BOOKING_TIME < 4 HOURS** → **no instant auto-confirm**; use **REQUEST_ONLY /
OPS_CONFIRMATION** (the Transfer v1 late-booking path). No automatic rejection unless an explicit operating rule requires it.

**Internal Ops status.** The permit / security workflow is an INTERNAL OPS state:
- AUTO_CONFIRMED customer booking + **OPS_STATUS = PENDING_PERMIT**, or
- AUTO_CONFIRMED customer booking + **OPS_STATUS = PENDING_SECURITY_APPROVAL**;
- when the operational requirement is completed → **OPS_STATUS = CONFIRMED_FOR_OPERATION / READY**;
- an Ops status change **never** creates a second customer booking and **never** alters the selling price.

**H1 special case** (approved restricted case 2 Adults + 2 Children), lead time ≥ 4 h → CUSTOMER_BOOKING_STATUS =
AUTO_CONFIRMED; OPS_STATUS = PENDING_SECURITY_APPROVAL. If approval is refused → the approved larger-vehicle upgrade workflow
(§14).

**Permit case** (transfer leaving the Red Sea operating zone), lead time ≥ 4 h → CUSTOMER_BOOKING_STATUS = AUTO_CONFIRMED;
OPS_STATUS = PENDING_PERMIT. Permit completion is an Ops responsibility before vehicle movement.

Lane C requirements are updated accordingly. Frozen candidate 8fb22f70 is not modified directly: the bounded delta is reported
first, then the normal writer / reviewer / gate workflow applies.

---

## Changes from v2 (controller index; the sections above govern)

| Topic | v2 | v3 |
|---|---|---|
| Customer vs Ops status | one status set (PENDING_PERMIT / PENDING_SECURITY_APPROVAL / CONFIRMED) | **two fields**: CUSTOMER_BOOKING_STATUS and OPS_STATUS (§16) |
| Customer confirmation | never auto-confirm while approval pending | **AUTO_CONFIRMED when lead ≥ 4 h** + eligible + capacity + price, even while permit/security is pending internally |
| Late bookings | — | lead < 4 h → REQUEST_ONLY / OPS_CONFIRMATION, no automatic rejection |
| PENDING_PERMIT / PENDING_SECURITY_APPROVAL | statuses | **internal OPS_STATUS only**; done → CONFIRMED_FOR_OPERATION / READY |
| Vehicle classes, upgrade, discount, COD | separate decision record | §14 |
| Reverse inter-zone, Jaz hold, booster seat, over-capacity | separate decision record | §15 |

## Use by lanes (controller administration)

- REQUIRED READING before any work on transfers, pricing, booking, capacity, permits/security, channels, operations, CRM,
  DMC or commercial reporting. A lane states `contract_read: OWNER-OPERATING-CONTRACT-v3 <sha256>` in its ACK. A v2 or v1 ACK
  no longer satisfies this for new work. (Work already gated under v2 with no conformance gap, e.g. the Phase 3 retry, is
  unaffected: Phase 3 sets no booking status.)
- A conflict between v3 and existing code, data or a pack is reported as a CONFORMANCE GAP. It is never fixed silently and
  never inside a frozen candidate.
- Anything v3 leaves open is raised through §1 and entered in the register; it is never answered by assumption.
