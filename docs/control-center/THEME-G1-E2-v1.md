# THEME-G1-E2-v1 — live cache evidence, technical decision D-1 (version bump), recommended owner decisions

| | |
|---|---|
| Authority | OWNER — "THEME-G1 E2 INGEST + VERSION SUCCESSOR DECISION" (chat, received 2026-10-06, before 2026-10-06T11:21:51Z) |
| Source lane | read-only live lane "Theme-G1 fresh live read-only check" (session_017EQeYESCoWwjS5GiXUHuad, created 03:04:34Z; summary: "Cache: 7-day max-age, no ETag, no CDN purge. Version bump (style.css) safe … findings documented in THEME-G1-E2-CACHE-RESULT.md") |
| Evidence state | Owner-relayed, consistent with that session's summary. **No E2 event on the dashboard yet** (none after 03:02:24Z); the lane was asked to post one with file hashes (trig_01QWPZR1yawoSFpGPkTyntEd, 11:24Z). |
| Production | writes 0 · no window · lock FREE |

## E2 classification
**THEME_G1_CACHE_RESULT = VERSION_BUMP_RECOMMENDED** — from observed live browser/cache behaviour, not configuration inference:
theme version 0.7.0-redesign-phase1 (c8d92b25 keeps it); live CSS `Cache-Control: public, max-age=604800`, Expires +7 days, no ETag;
returning-browser test served theme CSS/JS from cache with zero network transfer; no demonstrated CDN / cache layer that guarantees
invalidation. Deploying c8d92b25 unchanged could serve new markup with stale CSS/JS to returning visitors.

## Technical decision D-1 = VERSION BUMP REQUIRED (owner-directed)
- c8d92b25 is **not** the final deploy candidate (it stays the reviewed TH-1 record).
- Minimal successor of c8d92b25: `theme-travelhub/style.css` Version `0.7.0-redesign-phase1` → **`0.7.1-redesign-phase1`**; nothing
  else (no behaviour, asset, PHP, CSS or JS content change). Purpose: cache-bust every theme CSS/JS handle whose `?ver=` derives from
  TRAVELHUB_VERSION.
- Controller guard: if TRAVELHUB_VERSION turns out to be a separate literal (not read from the style.css header), Lane D stops — a
  second changed file needs a new decision.
- Lane D task: trig_0114R3CmArytCUa5eW9d965g (run_once 11:24Z). Then Lane E short delta review; no full regression unless scope grows.

## THEME-G1 live facts (E2)
| Fact | Result |
|---|---|
| Active theme | theme-travelhub, 0.7.0-redesign-phase1 |
| Live baseline | 206 files |
| Live theme drift | NONE |
| Homepage transfer image | service-transfer-branded-illustration-v1.jpg |
| service-transfer-hiace.jpg | NOT LIVE |
| Historical Hajj/Umrah source page | **NO_SOURCE_URL_FOUND** |
| Old travelhub-egypt theme | ABSENT |
| Hidden rollback theme | EXISTS · HTTP 403 · not public |
| Production writes | 0 |

**Discrepancy to reconcile (no action):** the 00:11Z read-only run listed only theme-travelhub and twentytwentyfive; E2 reports a hidden
rollback theme directory (403). Probably a directory WordPress does not list as a valid theme; its exact path, file count and why it was
absent from `wp theme list` are requested in the E2 event. It must be accounted for in the deploy pack (rollback source? left untouched?).

## Recommended owner decisions — PENDING OWNER CONFIRMATION (recommendations only, not decided)
| # | Recommendation | Basis |
|---|---|---|
| TH-3 | NO_SOURCE_URL_FOUND is proven → do **not** invent a Hajj source URL and do **not** create a 302; Hajj/Umrah stays external-only through the approved theme links to https://hajj.umrah.travelhubegypt.com/ | E2 + 00:11Z run; TH-2 target unchanged |
| TH-4 | Keep the hidden rollback theme folder **untouched** during the Theme window (403-blocked, outside the deploy scope) | E2 |
| TH-5 | Do **not** create a redirect for the historical `service-hajj.jpg` image path — an image asset, not a Hajj booking/page URL | E2 |

## Historical evidence conflicts (recorded, not repaired in this gate)
- an old runbook describes LiteSpeed cache-purge behaviour not observed live today;
- an ADR requires a theme version bump per release, while c8d92b25 kept 0.7.0 (D-1 now restores compliance);
- a stale RESKIN-STATUS.json predates the authoritative TH-1 review event (theme-e-review-th1-20261006T025813Z).
Current live evidence + the Travel OS control-plane state win over these historical notes.

## Candidate state
c8d92b25 = REVIEWED (TH-1), FROZEN, **superseded for deployment by the pending 0.7.1 successor**; 768ee365 historical only.
Theme = REVIEWED · PRODUCTION_READY NO · PRODUCTION_LIVE NO.

## Next review gate
Lane D freezes the 0.7.1 successor (1 file, 1 line; `?ver=0.7.1-redesign-phase1` proven; narrow smoke) → **Lane E short delta review**
→ THEME-G1 deploy pack against the successor (Lane D) → Lane E pack review → PRODUCTION_READY consideration. No Theme window.
