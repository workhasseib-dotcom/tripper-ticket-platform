# Partner discovery — per partner (P14-J)

Gates per connector (owner, 2026-10-02): **G0** commercial relationship possible · **G1** documentation obtained
(E2) · **G2** canonical contract coverage mapped · **G3** mock adapter passes · **G4** sandbox/test credentials ·
**G5** sandbox end-to-end passes · **G6** security/reconciliation review · **G7** owner approves live credentials ·
**G8** controlled live pilot · **G9** production connector approved. A partner is never "READY" on technical API
availability alone; the commercial discovery below must be complete too.

## Commercial discovery checklist (every partner)

Commission / net-rate model · settlement · invoice model · payment timing · cancellation liability · SLA · support ·
required licences · insurance · service areas · minimum volume · data-protection requirements (DPA, processing
basis, retention) · commercial contract status.

---

## P01 Intui — PILOT CONNECTOR #1

Supplier/carrier API, Test Mode and sandbox, and the reseller/travel-trade API are **CONFIRMED** from official
sources verified by the owner (`EVIDENCE-REGISTER.md` EV-01…EV-05). Two opportunities, never sharing credentials or
permissions: A. Travel Hub as transport supplier; B. Travel Hub/Travel OS as reseller. Pilot plan, connection
profiles, gates and the required test list: [`intui/INTUI-PILOT.md`](intui/INTUI-PILOT.md). The real payload schema is
**not** described until the documentation is captured (G1, blocked in this environment).

## P02 OnWayTransfers

| Item | Status | Evidence |
|---|---|---|
| Agency / reseller XML API | **CONFIRMED** | EV-06 (official agency material) |
| Supplier / provider API | **UNCONFIRMED** — not inferred from the agency API | — |

**Next action:** formal supplier-integration inquiry asking for: supplier/provider API, booking delivery,
amendments, cancellations, availability, rates, webhooks/polling, sandbox, historical bookings
(`INTEGRATION-INQUIRY-TEMPLATE.md`).

## P03 FindTransfers

| Item | Status | Evidence |
|---|---|---|
| Supplier relationship | **CONFIRMED from official terms** | EV-07: supplier accounts, quotation/service offering, booking relationship, referral-fee model |
| Public supplier API | **UNCONFIRMED** | — |
| Portal | no scraping, no browser automation | — |

**Next action:** formal technical integration inquiry.

## P04 World Transfer

| Item | Status | Evidence |
|---|---|---|
| Provider relationship | **CONFIRMED** | EV-08 (Transfer Service Provider application) |
| Company identity | **PROVISIONALLY MATCHED** to World Transfer TNC GmbH (world-transfer.com) | EV-08 |
| Provider API | **REQUIRES_PARTNER_CONTACT** | the API-based central booking in the CrewMobility offering (EV-09) is **not** taken as a supplier interface |

**Next action:** the owner compares the domain/company with Travel Hub's actual World Transfer booking/account
correspondence (OD-25A) → identity CONFIRMED → API/XML/webhook, supplier documentation, sandbox and booking
lifecycle inquiry.

## P05 TripperTicket

Separate business of the owner (OD-02): no API yet; integration only through a published, versioned contract
after OD-02 and its own discovery (`../11-TRIPPERTICKET.md`). No data, code or credentials are shared with Travel OS.
**Status:** blocked by OD-02.
