# PUBLIC TRANSFER COMMERCIAL APPROVAL PACK — v1

Assembled by the controller 2026-10-04T22:13:03Z from AGENT_DIRECT section deliveries. Owner decides; nothing below is
decided on the owner's behalf. Production writes: 0. No price, zone, capacity or rule below was created by the controller.

> **SUPERSEDED IN PART (2026-10-04T22:50:14Z, OWNER-TRANSFER-PRICING-v1):** the owner ruled that the 264-row pack (§1 rows 1, 1b and 3) is NOT the final public pricing source; the candidate source is THE_AllPrices_v2.xlsx (see OWNER-TRANSFER-PRICING-v1.md). Rows 4 (OD-4) and 5 (OD-7) remain open as written. Zone geometry (row 2) is re-checked by Lane F against the new source's zones. The full-file assembly (§4) is CANCELLED.

| Section | Source (owner machine) | sha256 | Delivered |
|---|---|---|---|
| A rates (OQ-GEO-16), B zones, C OD-GEO-5 | `D:/travelhub-platform-worktrees/backend-core/lane-f/commercial-pack/COMMERCIAL-PACK-LANE-F-ABC.md` (+ `A-rates-264.csv` ae89e6ae…, `B-zones-11.csv` 4d62a7ba…, `C-od-geo-5-28-routes.csv` c49cb67a…, map with OSM attribution; `SHA256SUMS` 6cb70e11…) | 6f8f65c6b75a6c8d1f14de8b8ed6260ec9b297f01101d52185eecd804f9ed31a | Lane F 21:26:56Z |
| D OD-4, E OD-7 | `D:/travelhub-platform-worktrees/backend-core/booking/COMMERCIAL-PACK-LANE-C-DE.md` | 334d50aa… (file); E section 5ff7af45… | Lane C 21:42:18Z (D), earlier (E) |

The full 264-row table, the 208-hotel zone list and the polygon map are in the Lane F files above (they live only on the
owner machine). Lane F is assembling them with this summary into one local file (see the end of this pack).

---

## 1. One-page decision summary

Today, with OQ-GEO-16 open, **every public quote returns NO_AUTO_PRICE** (the booking flow then falls back to WhatsApp /
inquiry). Automatic public pricing needs the decisions marked REQUIRED below.

| # | Decision | What the evidence says | Labelled recommendation (source) | REQUIRED_FOR_AUTOMATIC_PUBLIC_PRICING | CAN_WAIT | OWNER |
|---|---|---|---|---|---|---|
| 1 | **OQ-GEO-16 — approve the 40 APPROVED-LIVE-COPY rate rows** | 40 rows are exact copies of live rate ids 1–28 (delta 0.00 vs today); 20 of them inherited by split sub-zones. 0 currency mismatches, 0 vehicle-class gaps | Approving them changes no price customers see today (Lane F) | **YES** — without them no route auto-prices | No | APPROVE ☐ REJECT ☐ |
| 1b | OQ-GEO-16 — the 224 REVIEW rows | NULL price: 132 departures, 80 routes with no live price, 12 El Quseir. 0 live return rows, 40 reverse gaps | No values exist; nothing to approve until prices are supplied (Lane F) | No — these routes stay NO_AUTO_PRICE → WhatsApp | **YES** | Supply prices later ☐ / Keep WhatsApp ☐ |
| 2 | **11 Red Sea zones (PS-RS-PROPOSED-0.2)** | 208 hotels (21 live), 0 overlaps, 0 hotels unzoned, gaps only outside corridors. 3 border hotels ≤ 500 m: Oberoi Sahl Hasheesh 56 m, Long Beach 206 m, Coral Beach 439 m. RS-QUSEIR has 0 priced rows | Approve polygons; confirm the 3 border hotels' zone individually (Lane F) | **YES** — zone membership selects the price row | Border hotels: can be held to manual | APPROVE ☐ REJECT ☐ · border hotels: ☐ ☐ ☐ |
| 3 | **OD-GEO-5 — cut-over fallback for 7 live hotels / 28 route keys** that fail even when everything is approved | Option 2 = keep today's zone price (live ids 1–4): delta 0.00 for all 28 (Jaz = the frozen A2 price). Option 1 = no price → WhatsApp | Option 2 bounded to live hotels that have a live zone price; Option 1 everywhere else (Lane F, labelled) | Only for those 28 keys | Yes — rejecting = those 28 go to WhatsApp (safe) | Option 2 bounded ☐ · Option 1 ☐ |
| 4 | **OD-4 — payment for 1.0** | COD is the only live method (probe 2026-10-03); PayPal (PPCP) absent; staging PayPal happy path FAILED (COMPLIANCE_VIOLATION), capture never proven; refund transport + reconciliation missing; no PayPal runbook / rollback / dispute policy. COD reconfirmation hook is LIVE | COD only for 1.0 + owner COD reconfirmation policy values + fix checkout copy; PayPal later as its own gate (Lane C, labelled) | No (pricing) — **YES for public booking launch** | PayPal: yes | COD only ☐ · COD + PayPal ☐ · fields D-1..D-3 in Lane C file |
| 5 | **OD-7 — COD capacity rules** | Live vehicles 79/80/81/82: pax 3/8/16/35, luggage 3/8/12/35. Three live capacity definitions disagree (public page ignores pax — a 9-pax sedan shows a price; T1 counts adults+children; TB adds infants+luggage). Child-seat fee absent on all 4 vehicles. No Ops confirmation step | Options E-1..E-6 with Lane C's labelled recommendation and per-option flags (Lane C file) | **YES for the pax-per-vehicle rule** (it decides which vehicle, so which price) — controller reading, confirm against Lane C flags | Child seats, multi-vehicle split, Ops-confirmation rule: per Lane C flags | APPROVE option ☐ E-1 … ☐ E-6 |

**Minimum set for automatic public pricing:** 1 (40 rows) + 2 (zones) + 5 (pax rule). Add 3 to avoid sending the 7 live
hotels to WhatsApp. **Minimum for public booking launch:** the above + 4.

**Jaz Aquaviva hold stays:** MAKADI_BAY, PENDING_COMMERCIAL_APPROVAL; live pricing preserved until a Makadi rate row is
approved (OQ-GEO-01). Direct zone endpoints never auto-price.

---

## 2. Missing facts the owner must supply (no values were invented)

- **OD-4 (9 items in Lane C file):** COD reconfirmation policy values (e.g. when and how a COD booking is reconfirmed),
  PayPal runbook, rollback, dispute and refund policy, reconciliation.
- **OD-7:** minimum pax values, luggage unit definition, child age bands, seat availability and types, multi-vehicle split
  rule, Ops-confirmation rule.
- **OQ-GEO-16:** prices for 132 departure routes, 80 routes with no live price, 12 El Quseir routes (only if they should
  auto-price).

## 3. Production finding raised while preparing D (flagged, not part of the decision)

Production log 2026-10-04 20:00Z: `travelhub_payment_recover invalid_schedule` — the payment-recovery sweep ran once and
did not reschedule. 20:00Z is one second after the W-PHASE3-1 `.maintenance` removal (19:59:59Z); a link is **not**
verified. Routed as ticket TKT-PAY-RECOVER-1: read-only triage (Lane C, side task) and a V3.3 review input (Lane E).
Payment impact today: COD only is live, so no PayPal payment is waiting on this sweep — to be confirmed by the triage.

## 4. Full-pack assembly

Lane F (documentation only, Production 0) assembles `COMMERCIAL-APPROVAL-PACK-FULL-v1.md` on the owner machine:
this summary + Lane F A/B/C + Lane C D/E verbatim + the three CSVs + the map, with SHA256SUMS. It also mirrors the exact
D-1..D-3 and E-1..E-6 option texts to the dashboard so the controller can reference them without paraphrase.
