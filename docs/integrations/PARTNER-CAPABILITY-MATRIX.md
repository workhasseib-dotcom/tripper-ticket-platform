# Partner capability matrix

Statuses: **CONFIRMED** (with evidence level), **UNCONFIRMED**, **NOT_AVAILABLE**, **REQUIRES_PARTNER_CONTACT**.
Nothing is CONFIRMED without evidence (`README.md`, evidence levels). As of 2026-10-02.

| | P01 Intui | P02 OnWayTransfers | P03 FindTransfers | P04 World Transfer | P05 TripperTicket |
|---|---|---|---|---|---|
| Relationship type | marketplace; Travel Hub as carrier (owner: existing channel) | marketplace / aggregator; existing channel (owner) | marketplace; **supplier relationship CONFIRMED** (owner) | **provider cooperation known** (owner) | separate business of the owner (OD-02) |
| Supplier opportunity | CONFIRMED (E1) | UNCONFIRMED | CONFIRMED (owner; existing) | CONFIRMED (owner; existing) | OD-02 |
| Reseller opportunity | UNCONFIRMED — an "API solution for travel trade" page exists (E1, title only) | owner reports public evidence of an XML API for agencies/resellers — **not verified in this session** | UNCONFIRMED | UNCONFIRMED | OD-02 |
| Public API? | CONFIRMED (E1) — carrier API page | UNCONFIRMED (agency XML API per owner) | UNCONFIRMED | UNCONFIRMED | NOT_AVAILABLE (no API yet, owner context) |
| Supplier API? | CONFIRMED (E1) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | OD-02 |
| Booking receive? | CONFIRMED (E1) "receive new orders" | REQUIRES_PARTNER_CONTACT | UNCONFIRMED via API (portal/e-mail today — to confirm) | REQUIRES_PARTNER_CONTACT | — |
| Availability? | UNCONFIRMED | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Price push? | CONFIRMED (E1) "set up and manage offers and prices on your side … real-time display" | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Booking create (Travel Hub as reseller)? | UNCONFIRMED | UNCONFIRMED (owner-reported) | UNCONFIRMED | UNCONFIRMED | — |
| Confirm / decline? | CONFIRMED (E1) | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Amend? | CONFIRMED (E1) "amended order … confirmation/declination" | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Cancel? | CONFIRMED (E1) "information about canceled orders" | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Driver data? | UNCONFIRMED | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Webhook? | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Polling? | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Auth model | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Sandbox? | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | REQUIRES_PARTNER_CONTACT | — |
| Documentation access | CONFIRMED (E1): docs at `fleet.intui.travel/en/apifleet/`; access after registration, account and payment details, and contacting Intui | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Rate limits | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | — |
| Commercial agreement required? | CONFIRMED (E1): registration + payment details before API access; terms UNCONFIRMED | REQUIRES_PARTNER_CONTACT | existing supplier terms (to read) | existing cooperation (terms to read) | OD-02 |
| Technical contact | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | REQUIRES_PARTNER_CONTACT | — |
| Status | research target #1 — gate G0 likely, G1 pending | G0 to establish for each direction separately | G0 met (relationship); formal inquiry next | G0 met (cooperation); identity of the API product to confirm; inquiry next | blocked by OD-02 |
| Evidence | Intui carrier API pages (`fleet.intui.travel/en/api-integration/`, `/apiin-integration/`) via search summaries, 2026-10-02 | owner statement; no document found in this session | owner statement; FindTransfers supplier terms page exists (`findtransfers.com/terms-supplier`), not read (blocked) | owner statement; note: "World Airport Transfer" (a different brand with a reseller XML/JSON API marketed by integrators) must not be assumed to be the same company | owner context (OD-02, `../11-TRIPPERTICKET.md`) |

## Discovery backlog (not yet researched)

| ID | Candidate | Why | First step |
|---|---|---|---|
| B-01 | TUI (and other tour operators sending transfer work) | possible supplier channel | owner: which TUI entity and current relationship |
| B-02 | Hotel partners | room/transfer requests, B2B | owner: which hotels send bookings and how |
| B-03 | Travel agencies (B2B) | inbound bookings, Partner API consumers | owner: top agencies by volume |
| B-04 | Other OTAs / marketplaces | distribution | only after P01–P04 show the pattern |
