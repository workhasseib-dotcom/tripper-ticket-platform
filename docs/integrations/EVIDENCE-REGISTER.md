# Evidence register (P14-J)

Every CONFIRMED capability in the matrix points to a row here. "Verified by" says who read the source.
Sources marked *owner-verified* were checked by the owner's external official-source verification (2026-10-02);
they have **not** been re-read from this environment, where the partner domains are blocked by the network policy.

| # | Partner | Source | Kind | Supports | Verified by | Date | Level |
|---|---|---|---|---|---|---|---|
| EV-01 | Intui | https://fleet.intui.travel/en/api-integration/ | official carrier page | carrier API for automated order integration: new orders, amendments, cancellations, confirm/decline, offers/prices, meeting instructions, driver/car information, order retrieval | owner-verified; search summary seen here | 2026-10-02 | E1 |
| EV-02 | Intui | https://fleet.intui.travel/en/how-to-create-a-test-booking-to-check-the-api-in-methods/ | official documentation | API IN methods, Test Mode, sandbox, confirm, decline, cancellation, booking update/amendment testing | owner-verified | 2026-10-02 | E2 (owner) — not captured here |
| EV-03 | Intui | https://fleet.intui.travel/en/apifleet/ | official API documentation | authoritative API documentation (payload schema) | owner-registered; **content not captured** | 2026-10-02 | pending capture |
| EV-04 | Intui | official carrier agreement (public) | commercial | obligations, liabilities, settlement, NPU rules → `intui/INTUI-COMMERCIAL-REQUIREMENTS.md` | owner-registered; **text not captured** | 2026-10-02 | E1 (owner) |
| EV-05 | Intui | official partner (travel trade) pages, partner.intui.travel | official partner pages | API integration for OTAs, tour operators and travel-technology companies incl. booking functions; order-list retrieval | owner-verified | 2026-10-02 | E1 |
| EV-06 | OnWayTransfers | official agency material | official | XML API connecting an agency system or website to OnWay's transfer portfolio (agency/reseller) | owner-verified | 2026-10-02 | E1 |
| EV-07 | FindTransfers | https://www.findtransfers.com/terms-supplier | official terms | supplier accounts, quotation/service offering, booking relationship, referral-fee model | owner-verified | 2026-10-02 | E1 |
| EV-08 | World Transfer | world-transfer.com (World Transfer TNC GmbH) | official provider material | Transfer Service Provider application | owner-verified | 2026-10-02 | E1 |
| EV-09 | World Transfer | official CrewMobility page | official | API-based central booking technology **in the CrewMobility offering** — not evidence of a supplier API | owner-verified | 2026-10-02 | E1 (scope-limited) |
| EV-10 | All | environment network policy | technical | partner domains blocked from this environment (`EGRESS_BLOCKED`) | session | 2026-10-02 | — |
