# OWNER-DECISIONS-TH3-TH5-v1 — Theme-G1 owner decisions (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER DECISIONS — THEME-G1 TH-3 / TH-4 / TH-5" (chat, received 2026-10-06, before 2026-10-06T11:24:15Z) |
| Closes | TH-3, TH-4, TH-5 (raised as recommendations in THEME-G1-E2-v1) — all **OWNER_DECIDED / APPROVED** |
| Production | No Production change. No Theme window. PRODUCTION_READY not set. |

## TH-3 = APPROVED (recorded as given)
No Hajj/Umrah 302 is created on the main Travel Hub site, because NO_SOURCE_URL_FOUND has been proven. Do not invent a source URL.
Hajj & Umrah remains external-only through the approved theme links to **https://hajj.umrah.travelhubegypt.com/**.
(Supersedes the 302 part of TH-2 in OWNER-DECISIONS-TH1-TH2-v1; the TH-2 tab removal and external target stand.)

## TH-4 = APPROVED (recorded as given)
Leave the hidden rollback theme folder **untouched** during THEME-G1 and the Theme Production window — outside the deployment scope,
currently HTTP 403. Do not delete it. Do not modify it. Do not expose it. Its exact path / existence is recorded in the deploy-pack
evidence. **If a fresh check shows it publicly reachable instead of 403: STOP and report the discrepancy.**

## TH-5 = APPROVED (recorded as given)
Create **no** redirect for the historical `service-hajj.jpg` — an image asset, not a Hajj booking/page URL. No replacement routing.

## Effect on THEME-G1
- Deploy pack: no redirect / routing / .htaccess / DB item at all; the earlier "302 source URL = pending" placeholder is removed.
- Deploy pack + window pre-check: record the hidden rollback theme folder path, file count and a fresh anonymous HTTP status; 403
  expected; publicly reachable → STOP.
- D-1 successor unchanged: c8d92b25 → style.css Version 0.7.0-redesign-phase1 → 0.7.1-redesign-phase1 only.

OPEN THEME OWNER QUESTIONS: **0**.
