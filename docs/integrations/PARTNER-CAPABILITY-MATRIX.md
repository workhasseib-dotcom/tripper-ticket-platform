# Partner capability matrix

Statuses: **CONFIRMED** (with evidence level), **UNCONFIRMED**, **NOT_AVAILABLE**, **REQUIRES_PARTNER_CONTACT**.
Nothing is CONFIRMED without evidence (`README.md`, evidence levels). As of 2026-10-02.
Per-capability, per-role detail in the SUPPORTED / UNSUPPORTED / UNKNOWN model: [`partner-capabilities.v1.yaml`](partner-capabilities.v1.yaml).
This matrix shows **technical** capability; what Travel Hub may do commercially is partner policy (`CAPABILITY-AND-POLICY.md`).

| | P01 Intui | P02 OnWayTransfers | P03 FindTransfers | P04 World Transfer | P05 TripperTicket |
|---|---|---|---|---|---|
| Relationship type | marketplace; Travel Hub as carrier; **PILOT CONNECTOR #1** | aggregator; existing channel (owner) | marketplace; supplier | provider network | separate business of the owner (OD-02) |
| Supplier opportunity | CONFIRMED (EV-01) | UNCONFIRMED | CONFIRMED (EV-07) | CONFIRMED (EV-08) | OD-02 |
| Reseller opportunity | **CONFIRMED** (EV-05) — separate mode and credentials | **CONFIRMED** agency XML API (EV-06) | UNCONFIRMED | UNCONFIRMED | OD-02 |
| Public API? | CONFIRMED (EV-01, EV-05) | CONFIRMED agency XML API (EV-06) | UNCONFIRMED | UNCONFIRMED (CrewMobility API is a different offering, EV-09) | NOT_AVAILABLE |
| Supplier API? | **CONFIRMED** (EV-01, EV-02) | **UNKNOWN** — not inferred from the agency API; formal supplier inquiry (`inquiries/`) | UNCONFIRMED | REQUIRES_PARTNER_CONTACT | OD-02 |
| Booking receive? | CONFIRMED (EV-01, EV-02 "API IN") | REQUIRES_PARTNER_CONTACT | UNCONFIRMED via API | REQUIRES_PARTNER_CONTACT | — |
| Availability? | UNCONFIRMED (offers/prices managed; availability model to read in EV-03) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Price push? | CONFIRMED (EV-01 offers/prices) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Booking create (as reseller)? | CONFIRMED (EV-05 booking functions) | CONFIRMED (EV-06, agency) | UNCONFIRMED | UNCONFIRMED | — |
| Confirm / decline? | CONFIRMED (EV-01, EV-02) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Amend? | CONFIRMED (EV-01, EV-02 amendment testing) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Cancel? | CONFIRMED (EV-01, EV-02) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Driver data? | CONFIRMED (EV-01 driver/car information, meeting instructions) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Webhook? | UNCONFIRMED (read EV-03) | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Polling? | order retrieval CONFIRMED (EV-01); mechanism UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Auth model | UNCONFIRMED (read EV-03) | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Sandbox? | **CONFIRMED** Test Mode / sandbox (EV-02) | UNCONFIRMED | UNCONFIRMED | REQUIRES_PARTNER_CONTACT | — |
| Documentation access | CONFIRMED location (EV-03); **content not captured** (blocked here) | agency docs: REQUIRES_PARTNER_CONTACT for full spec | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Rate limits | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Commercial agreement required? | CONFIRMED — public carrier agreement (EV-04); mapping pending text capture | agency agreement: REQUIRES_PARTNER_CONTACT | supplier terms, referral-fee model (EV-07) | provider application (EV-08) | OD-02 |
| Technical contact | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Status | pilot #1: G0 ✓, G1 blocked (capture), G2–G9 pending; docs/sandbox request ready | reseller G0 likely; supplier inquiry ready | supplier CONFIRMED; public API UNCONFIRMED; inquiry ready; no scraping/automation | provider CONFIRMED; provider API REQUIRES_PARTNER_CONTACT; identity check (OD-25A), then inquiry | blocked by OD-02 |
| Company identity | Intui | OnWayTransfers | FindTransfers Ltd | **PROBABLE**: World Transfer TNC GmbH (world-transfer.com) — compare with Travel Hub's actual World Transfer correspondence before CONFIRMED (OD-25A); CrewMobility is not the supplier API | — |

## Discovery backlog (not yet researched)

| ID | Candidate | Why | First step |
|---|---|---|---|
| B-01 | TUI (and other tour operators sending transfer work) | possible supplier channel | owner: which TUI entity and current relationship |
| B-02 | Hotel partners | room/transfer requests, B2B | owner: which hotels send bookings and how |
| B-03 | Travel agencies (B2B) | inbound bookings, Partner API consumers | owner: top agencies by volume |
| B-04 | Other OTAs / marketplaces | distribution | only after P01–P04 show the pattern |
