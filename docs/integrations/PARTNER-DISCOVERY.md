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

## P01 Intui — first pilot research target

| Item | Status | Evidence / note |
|---|---|---|
| Supplier onboarding | CONFIRMED (E1) | register in the sales system, fill account and payment details, contact Intui for API access |
| API credentials | REQUIRES_PARTNER_CONTACT | issued after the steps above |
| Test / sandbox | UNCONFIRMED | not mentioned in the public summary |
| Inventory / rate publishing | CONFIRMED (E1) | "set up and manage offers and prices on your side with real-time display in the partner network" |
| New booking receipt | CONFIRMED (E1) | "receive new orders in your system with detailed transfer details" |
| Confirm / decline | CONFIRMED (E1) | "confirm or decline new orders" |
| Amendments | CONFIRMED (E1) | "receive amended order information with confirmation/declination options" |
| Cancellations | CONFIRMED (E1) | "receive information about canceled orders" |
| Driver / vehicle updates | UNCONFIRMED | not in the public summary |
| Polling / webhook model | UNCONFIRMED | documentation (`fleet.intui.travel/en/apifleet/`) not yet read |
| Commercial prerequisites | partly CONFIRMED (E1) | registration + payment details; commission/settlement terms UNCONFIRMED |
| Reseller (consume) | UNCONFIRMED | an "API solution for travel trade" page exists (`partner.intui.travel`), capabilities not read |
| Suitability note | E1 | Intui states the API suits carriers with "a large fleet, a CRM system, and IT specialists" |

Gates: G0 likely (existing channel — owner to confirm account) · G1 pending (read docs) · G2 partly (mock mapping
of a **hypothetical** payload) · G3 met for the hypothetical mock · G4–G9 not started.
**Next action:** owner confirms the Intui carrier account → read the API documentation (allow
`fleet.intui.travel` in the environment or provide the PDF) → request API access/sandbox through Intui support →
replace the hypothetical mock payload with the documented one. **No call to the live API** until credentials and
written authorization exist.

## P02 OnWayTransfers

| Item | Status | Evidence / note |
|---|---|---|
| Consumer / reseller API | owner-reported public evidence of an XML API for agencies/resellers; **not verified in this session** | to read directly |
| Supplier / provider API | **REQUIRES_PARTNER_CONTACT** | not inferred from the agency API |
| Existing relationship | channel export is business-known (P14 S03) | how bookings arrive today to confirm |

Gates: G0 to establish per direction · G1 pending · G2/G3 hypothetical mock only.
**Next action:** read the agency API documentation (reseller direction); send the integration inquiry asking
specifically whether a **supplier/provider** API exists.

## P03 FindTransfers

| Item | Status |
|---|---|
| Supplier relationship | **CONFIRMED** (owner) |
| API | **UNCONFIRMED** |
| Supplier portal | used today (owner context) — **not scraped or automated** |
| Supplier terms | page exists (`findtransfers.com/terms-supplier`), not yet read (blocked here) |

**Next action:** formal integration inquiry (`INTEGRATION-INQUIRY-TEMPLATE.md`); read the supplier terms for
automation clauses, cancellation liability and payment timing.

## P04 World Transfer

| Item | Status |
|---|---|
| Provider cooperation | known (owner) |
| Public provider API | **UNCONFIRMED** |
| Identity | to confirm with the owner: exact company/website. A different brand, "World Airport Transfer", markets a reseller XML/JSON API through integrators; it must not be assumed to be the same company |
| Web portal | not automated without written permission |

**Next action:** request API/XML/webhook capabilities, supplier integration documentation, sandbox/test access
and the booking lifecycle contract (`INTEGRATION-INQUIRY-TEMPLATE.md`).

## P05 TripperTicket

Separate business of the owner (OD-02): no API yet; integration only through a published, versioned contract
after OD-02 and its own discovery (`../11-TRIPPERTICKET.md`). No data, code or credentials are shared with Travel OS.
**Status:** blocked by OD-02.
