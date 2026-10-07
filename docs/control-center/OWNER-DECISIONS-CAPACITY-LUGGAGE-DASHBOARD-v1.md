# Owner decisions — OD-CHILD-CAP, OD-SEAT-LIMIT, OD-INTERIM-TEXT, OD-LUGGAGE-ABSENT · G3 four rows · Marsa region · sync health · dashboard UX (v1)

Recorded: 2026-10-07T15:32Z (UTC) · Controller (Travel OS) · Authority: owner message "OWNER DECISIONS + CONTROL DASHBOARD UX
DIRECTIVE" (chat, 2026-10-07). All four decisions CLOSED. Production: NO.
Dashboard event: ctl-owner-decisions-ux-20261007T1532Z.

## 1. Decisions

| ID | Decision | Effect |
|---|---|---|
| OD-CHILD-CAP | **A** — weighted capacity is the whole composition rule; NO separate children ≤ 1 rule | Valid ⇔ (1) adults + 0.50 × children + 0.25 × infants ≤ category threshold (Sedan 2.50; Comfort outside Red Sea 2.50, inside 3.50) AND (2) headcount ≤ the verified physical / legal seat limit. 1A+2C / 1A+3C not rejected for child count alone. Supersedes OD-COMPOSITION "children ≤ 1". |
| OD-SEAT-LIMIT | **B** — read-only evidence pass over the authoritative fleet / vehicle records; publish actual passenger seat limits per category | Consistent with the owner vehicle model → proposed safety limits for review. Conflict / missing / materially different valid choices → OWNER DECISION REQUIRED. Category without a verified seat limit → automatic booking fails closed to REQUEST_ONLY. No invented limits. |
| OD-INTERIM-TEXT | **A** — the six-point Travel OS OD-PERMIT-INTERIM text is canonical | Lane B: narrow docs-only successor S3 on 94d8d2e3 aligning 16 §0; Lane E re-reviews the complete docs range c9fd8930..S3. |
| OD-LUGGAGE-ABSENT | **A** — luggage count required on every applicable booking flow | 0 = valid explicit "no luggage"; MISSING / unset ≠ 0 → fail closed REQUEST_ONLY until supplied. Luggage never a pricing dimension (consistent with Lane E A3-M1). |

## 2. G3 S1 — four additional deactivations NOT approved

Owner approved exactly 16 legacy deactivations. The 4 additional "old 63>74" rows in 04e22914 are not approved and must not silently
expand 16 → 20. Lane E reviews the four rows explicitly. Unless authoritative owner approval or deterministic evidence makes them
mandatory, they stay OUTSIDE the deactivation set (→ Lane F successor S2). If their deactivation is required for the Marsa North / South
migration → concise OWNER DECISION REQUIRED with the exact four rows and the reason.

## 3. Marsa region successor — O1 approved for engineering review

booking-status resolves the stable G3 key `_travelhub_r3_location_code` of the new Marsa North / South posts (Z-MARSA-ALAM-NORTH /
SOUTH) to the already-evidenced RED_SEA region (zones-r3.csv rows 18 / 19; post 74 RED_SEA; sha-pinned codes block). No hard-coded future
post ids; no second region truth source. Unit REGION-S1, writer Lane C, reviewer Lane E. Engineering matter unless Lane E finds a material
product-policy conflict. T1 / booking-status lineage: A1 → PI → REGION-S1 → A2 → A3 → seat add-ons (separate frozen + reviewed units;
one Phase D re-pin).

## 4. Control Center sync health

While commits exist only locally, the dashboard shows **CONTROL CENTER SYNC DEGRADED**; a local-only commit is never presented as
remotely durable; retry with backoff; the established author identity is not rewritten to work around a GitHub 500 without evidence
that authorship is the cause. Incident: GitHub push 500 from 15:07Z to 15:31Z (commits f04298e, f532df1 local-only, author identical to
0c14c56 which pushed at 15:04Z) — recovered 15:31Z, branch in sync.

## 5. Dashboard UX successor — separate non-critical frontend track (DUX)

Does not block or touch the Transfer runtime critical path (A1 / PI / REGION-S1 / A2 / G3 / G5). Direction: shadcn/ui foundation,
Uiverse restrained interaction references, GetLayers visual hierarchy; no Three.js.

Primary mobile view answers in ~5 s: (1) Is Production safe? (2) What is running now? (3) What needs the Owner? (4) What is the next gate
to LIVE?

Hierarchy: header (Travel OS · LIVE CONTROL · last data update · last UI refresh) → one compact status row (PRODUCTION · PUBLIC BOOKING ·
CONTROL SYNC · DATA FRESHNESS) → NEEDS YOUR DECISION card only when an owner decision exists, else small green NO OWNER ACTION REQUIRED
(above general warnings) → ACTIVE NOW (4–6 rows) → PATH TO LIVE chain A1 → PI → A2 → A3 → Seats → W-RUNTIME → W-RATES → G4 SHADOW →
PUBLIC ON with DONE / RUNNING / READY / BLOCKED / WAITING → expandable secondary sections (Warnings, Stale workstreams, Evidence, History,
All lanes, Technical details). STALE: <count> with expandable detail (critical stale items elevated individually). Large red alert only
for a CURRENT UNSAFE Production mutation; known / completed mutations shown compactly as history. Progressive disclosure; no engineering
evidence removed.

Execution: separate frontend writer. Phase 1 deliverables: (1) current dashboard UX audit, (2) proposed mobile information architecture,
(3) component map, (4) before / after wireframe. Phase 2: implementation as a separate reviewed successor (preview first; the live
dashboard is replaced only after independent review — the live page keeps its data store, so the successor is republished to the same
artifact after review).

Controller note: REGION-S1 sits between PI and A2 in the path; the dashboard chain shows it as part of the T1 lineage.
