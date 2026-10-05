# OWNER-DECISIONS-C1-C3-v1 — Comfort pricing and Coach capacity (owner direct)

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER COMMERCIAL DECISIONS — C1 + C3 FINAL" (chat, received 2026-10-05T11:55Z) |
| Status | AUTHORITATIVE · immutable (a change means a new version) |
| Closes | Register C1 (Comfort at launch) and C3 (Bus / Coach 36–40 pax) — both **OWNER_DECIDED** |
| Amends | OWNER-OPERATING-CONTRACT-v3 (30c22668…) §11 / §14 class names and the "Comfort = COMMERCIAL_DATA_GAP" rule; v3 stays unchanged as a file — this record governs where they differ |
| Production | No Production deployment from this instruction. Pricing reaches Production only through its gated window. |

The owner's decisions are recorded as given. Controller notes are marked as such.

## C1 — Comfort (OWNER_DECIDED)

Commercial vehicle classes: **Sedan · Comfort · Minivan · Minibus · Coach**.

Comfort vehicle mapping: **Comfort = SUV / MPV / Hyundai H1 class.**

Comfort pricing rule:
- `COMFORT_BASE = SEDAN_BASE × 1.15`
- `PUBLIC_COMFORT_PRICE = COMFORT_BASE × 1.05`, then **ROUND_UP_TO_WHOLE_EUR once**
- equivalent: `PUBLIC_COMFORT_PRICE = CEIL(SEDAN_BASE × 1.15 × 1.05)`

Composite routes:
1. Sum the approved raw Sedan component / base legs first.
2. Apply +15% once for Comfort.
3. Apply +5% once for public selling.
4. Round up once at the end.

Do NOT round individual component legs. If there is no approved Sedan base for the route: **do not invent a Comfort price**
(the route stays REQUEST_ONLY for Comfort).

Lane F regenerates pricing with Comfort as the fifth commercial class.

## C3 — Coach / Bus capacity (OWNER_DECIDED)

The existing Coach / Bus selling price applies to the full approved sellable capacity: **COACH / BUS = 17–40 PAX.**
Pricing is **VEHICLE-BASED, not per-seat**:
- 17–35 pax = existing Coach price;
- 36–40 pax = the SAME Coach price;
- no surcharge for passengers 36–40; no separate 40-seat selling price;
- do not send 36–40 pax to REQUEST_ONLY because the workbook labels the column "Coach (17-35)".

The workbook Coach value remains the selling-base source. The approved commercial capacity of 40 overrides the old passenger-range
label for capacity purposes.

## Controller notes (implementation; not owner text)

- **Class names.** The new set replaces v3 §11 / §14 names position by position: Economy → **Sedan**, Comfort → **Comfort**,
  Minbus → **Minivan**, Coaster → **Minibus**, Bus → **Coach**. Vehicles and capacities are unchanged from v3 §7 / §14
  (Hiace / similar 8; Toyota Coaster 16; large coach 40, now 17–40; H1 rules per §7 apply to Comfort). This positional mapping
  is agent-verifiable, not an owner question: Lane F confirms it against workbook columns H / I / J / K and live vehicles
  79 / 80 / 81 / 82. A genuine mismatch in that evidence goes back to the owner.
- **Approved Sedan base** = the Sedan selling base actually used for the route after OPERATING_RULE_WINS (the overriding
  approved value), never a superseded workbook value.
- **Arithmetic.** Use exact decimal arithmetic (integer cents or rationals) for `× 1.15 × 1.05` before the single ceiling, so a
  floating-point artefact can never add 1 EUR.
- **Comfort live product.** No Comfort vehicle exists live yet; creating it (and moving live vehicle 82's capacity / label from
  "17-35" to 40) are gated configuration changes in the Public Booking window, not part of this pricing regeneration.

OPEN OWNER QUESTIONS — TRANSFER LAUNCH: **0**.
