# Evidence register (P14-J)

Every SUPPORTED/UNSUPPORTED capability (`partner-capabilities.v1.yaml`) and every CONFIRMED matrix cell points to a
row here (test-enforced for the capability file).

## Evidence classes (owner, 2026-10-02)

| Class | Meaning | What must be recorded |
|---|---|---|
| `LOCAL_AUTHORITATIVE_CAPTURE` | the official document is **in this environment** (captured page, PDF, export) | file path in the repository or evidence store, source URL, capture date, hash |
| `EXTERNALLY_VERIFIED_OFFICIAL_SOURCE` | an official source verified outside this environment (by the owner) | URL, page title, verification date, capability supported, capture status |
| `PARTNER_PROVIDED_DOCUMENT` | documentation or terms sent by the partner (e-mail, portal download) | sender, date, file name, hash, where it is stored |
| `OWNER_PROVIDED_DOCUMENT` | a document supplied by the owner (agreement copy, correspondence) | file name, date received, hash, where it is stored |

**Capture rule:** documentation capture is never marked COMPLETE until the documents are in this environment or
supplied as files (`LOCAL_AUTHORITATIVE_CAPTURE`, `PARTNER_PROVIDED_DOCUMENT` or `OWNER_PROVIDED_DOCUMENT`).
External verification proves that a capability exists; it does not provide field names, formats or rules.

Capture status values: `NOT_CAPTURED` · `CAPTURED` (with location) · `NOT_APPLICABLE`.

## Register

Page titles were not recorded by the external verification; they are recorded at capture ("not recorded" below —
not invented).

| # | Partner | Class | Source | Page title | Supports | Verified by | Verification date | Capture status | Level |
|---|---|---|---|---|---|---|---|---|---|
| EV-01 | Intui | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | https://fleet.intui.travel/en/api-integration/ | not recorded | carrier API for automated order integration: new orders, amendments, cancellations, confirm/decline, offers/prices, meeting instructions, driver/car information, order retrieval | owner; search summary seen here | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-02 | Intui | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | https://fleet.intui.travel/en/how-to-create-a-test-booking-to-check-the-api-in-methods/ | not recorded | API IN methods, Test Mode / sandbox, confirm, decline, cancellation, booking update/amendment testing | owner | 2026-10-02 | NOT_CAPTURED | E2 (owner-read) |
| EV-03 | Intui | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE (location only) | https://fleet.intui.travel/en/apifleet/ | not recorded | authoritative API documentation (payload schema, auth, webhooks/polling, errors, limits) | owner registered the location; **content not read** | 2026-10-02 | NOT_CAPTURED | — |
| EV-04 | Intui | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | official public carrier agreement | not recorded | obligations, liabilities, settlement, NPU rules → `intui/INTUI-COMMERCIAL-REQUIREMENTS.md` | owner registered; **text not captured** | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-05 | Intui | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | official partner (travel trade) pages, partner.intui.travel | not recorded | API integration for OTAs, tour operators and travel-technology companies incl. booking functions; order-list retrieval | owner | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-06 | OnWayTransfers | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | official agency material | not recorded | XML API connecting an agency system or website to OnWay's transfer portfolio (agency/reseller) | owner | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-07 | FindTransfers | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | https://www.findtransfers.com/terms-supplier | not recorded | supplier accounts, quotation/service offering, booking relationship, referral-fee model | owner | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-08 | World Transfer | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | world-transfer.com (World Transfer TNC GmbH) | not recorded | Transfer Service Provider application | owner | 2026-10-02 | NOT_CAPTURED | E1 |
| EV-09 | World Transfer | EXTERNALLY_VERIFIED_OFFICIAL_SOURCE | official CrewMobility page | not recorded | API-based central booking technology **in the CrewMobility offering** — not evidence of a supplier API | owner | 2026-10-02 | NOT_CAPTURED | E1 (scope-limited) |
| EV-10 | All | LOCAL_AUTHORITATIVE_CAPTURE (environment fact) | this environment's network policy | — | partner domains blocked from this environment (`EGRESS_BLOCKED`) | session | 2026-10-02 | NOT_APPLICABLE | — |

No row is of class `PARTNER_PROVIDED_DOCUMENT` or `OWNER_PROVIDED_DOCUMENT` yet. Intui documentation capture:
**NOT COMPLETE** (OD-25C: allow the domains or supply the documentation as files).
