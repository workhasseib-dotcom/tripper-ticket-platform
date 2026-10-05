# PRICING-R3-STATE-v1 — Pricing r3 = REVIEWED (owner direct)

| | |
|---|---|
| Authority | OWNER DIRECT — "PRICING R3 REVIEW RESULT — RECORD STATE CHANGE" (chat, received 2026-10-05T13:26Z) |
| Official state | **PRICING R3 = REVIEWED** — not PRODUCTION_READY, not PRODUCTION_LIVE |
| Rules applied | OWNER-DECISIONS-C1-C3-v1 (3d4af83b…) on top of the r2 rules |
| Production | No Production action. **Do not modify Pricing R3.** |

## Candidate identity
| Item | Value |
|---|---|
| Candidate | `lane-f/pricing-v2-r3/` (data file `routes-r3.csv`) |
| Routes SHA256 | `639d22389d224647ba2ce072a8a8d45420401e9702cfd84c1693ec7728535121` |
| SHA256SUMS | `3e257b79cff569b48116502b0345ecdcfd006c9ffd13f18012e98285c3d76740` (`sha256sum -c` 10/10 OK, Lane F 13:24:04Z) |
| Review report | `lane-e/REVIEW-RESULT-PRICING-V2-R3.md` sha256 `0360b65fdcbdbfbcd77b4d26f20b2a3983d27b3ed4257a685140178f36f10e8c` |
| Provenance | Lane F `pricing-f-regen-r3-done-20261005T132404Z`: data sha256 equals the hash Lane E reviewed — **MATCH**; two full runs byte-identical |
| Source data | THE_AllPrices_v2.xlsx `9360e9ff…` unchanged; geo sources unchanged; r2 (`273d6b4c…`) unchanged |

## Lane E verdict (event `pricing-e-review-20261005T130641Z`): REVIEW_GO
- Blocking findings **0**, medium findings **0**.
- **2,285** rows = **1,435 priced** + **850 REQUEST_ONLY**; per class (Sedan, Comfort, Minivan, Minibus, Coach): 287 priced / 170 REQUEST_ONLY.
- C1: all 287 Comfort prices = CEIL(Sedan base × 1.15 × 1.05), **0 errors**; 9 composites with a single ceiling; no double +5%;
  170 Comfort REQUEST_ONLY exactly where no approved Sedan base exists.
- C3: Coach 17–40 pax, column-K base unchanged, no surcharge, 0 capacity-driven REQUEST_ONLY.
- Class mapping 0 mismatches: H "Private Sedan (1-3)" = Sedan = live 79; I "Private Minivan (4-8)" = Minivan = live 80;
  J "Minibus (9-16)" = Minibus = live 81; K "Coach (17-35)" = Coach = live 82; Comfort derived from H × 1.15.
- r2 preservation: 1,828 rows byte-identical under the renamed classes; 0 missing; 0 gained a price.
- Non-blocking notes: (1) Comfort rows carry `raw_selling_base = Sedan × 1.15` while `raw_components` carry the Sedan legs — the
  importer must NOT re-sum components for Comfort (implementation rule for the Public Booking build); (2)–(3) the two gated
  configuration tasks below; (4) carried: Kalawy GEO leaf missing, OWNER-TRANSFER-PRICING-v1 wording not re-read, Jaz HOLD.

## Gated configuration tasks — later Public Booking deployment window (do NOT perform now)
| # | Task | Gate |
|---|---|---|
| G-CFG-1 | Create / map the live **Comfort** vehicle (SUV / MPV / H1 class) to the r3 Comfort class | Public Booking window; backup + restore proof; owner GO |
| G-CFG-2 | Relabel live vehicle **82** and raise its maximum capacity from **35 to 40** (Coach 17–40) | same window |

## Preserved holds
- **Jaz Aquaviva = HOLD** (unchanged).
- **Kalawy:** hotel-level REQUEST_ONLY until a geo polygon exists.

OPEN OWNER QUESTIONS — TRANSFER LAUNCH: 0.
