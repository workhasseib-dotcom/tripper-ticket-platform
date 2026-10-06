# THEME-TH1-REVIEW-v1 — TH-1 asset-only successor reviewed; active Theme candidate c8d92b25 (no Production action)

| | |
|---|---|
| Authority | OWNER — "THEME TH-1 REVIEW INGEST + NEXT GATE" (chat, received 2026-10-06, before 2026-10-06T02:53:32Z) |
| Review | Lane E **THEME_TH1_DELTA_REVIEW_RESULT = REVIEW_GO** — blocking 0; medium affecting the deploy payload 0; Production deployment NOT authorized |
| Evidence state | Owner-relayed result. Consistent with the Lane E session "Lane E Theme TH-1 delta review" (session_01MtA7seYfc7VgHB2Mbr3Qsx, created 02:48Z, completed: "image swap verified pixel-perfect; 0 blocking; M1 git history holds readable plates"). **No Lane D freeze event and no Lane E review event are on the dashboard** (none after 01:00:57Z); Lane E was asked to post its review event with the report sha256. |

## Official Theme state
| Field | Value |
|---|---|
| THEME | **REVIEWED** |
| THEME_CANDIDATE | **c8d92b25d904a8ec394fc8dbec6ffa2242691466** |
| Tree | 67edda38046fe19ca425beef78d691b5e45623a2 |
| Theme subtree | 06c93db1b6470561ee77644f89fab786bca89126 |
| Hiace asset sha256 | 04104f1b6ee8b7d9d53d05f33307df3ff2ab0b827f2c52d80afdcb8401ba9014 (was c917d080… in 768ee365) |
| Changed theme files | 1 — `theme-travelhub/assets/images/service-transfer-hiace.jpg` |
| THEME_FROZEN | YES |
| PRODUCTION_READY | NO (until the deploy pack and its independent review are complete) |
| PRODUCTION_LIVE | NO |
| 768ee365 | historical evidence only — **must not be used for deployment** |

Lane E confirmed: plate privacy PASS (all 5 visible plates unreadable); authentic Travel Hub decal unchanged; protected non-plate
regions unchanged; 0 changed decoded pixels outside the declared plate / JPEG envelope; no PHP / CSS / JS / template change;
narrow EN/AR 1440/390 QA PASS. Owner decisions in force: TH-1 APPROVED WITH PLATE PRIVACY, TH-2 APPROVED HAJJ EXTERNAL-ONLY
(OWNER-DECISIONS-TH1-TH2-v1).

## M1 — repository privacy hygiene (separate item; NOT a Theme deployment blocker)
Readable number plates still exist in historical / local evidence and git history of the Theme work (including before-images in
docs/evidence). Rule: **before that repository or its evidence is ever pushed, shared, mirrored or made accessible outside the
approved local environment** — review / redact the current readable-plate evidence; do **not** rewrite git history unless separately
approved; do **not** delete audit evidence silently. No action for the Theme Production payload now.
Controller check: this Control Center repository (GitHub, pushed) contains **no image files** (git ls-files: 0 jpg/png/webp/gif) and
no Hiace asset — M1 applies to the Theme repository / local evidence, not to this repository.

## THEME-G1 preparation status — IN PREPARATION (deploy pack not started)
Read-only Production facts (BUILDER theme-theme-g1-ro-20261006T001100Z, 00:08:42–00:10:19Z) — reconciled:
| # | Fact | State |
|---|---|---|
| 1 | Step15 manifest covers the active theme? | **RESOLVED — No** (0 of 206 theme-travelhub files; scope plugins/travel* + mu-plugins). W-THEME needs its own theme manifest before/after. |
| 2 | Hajj legacy 302 live? where configured? | **RESOLVED — does not exist**; no legacy Hajj page/URL on the main site (9 paths 404; no rule in .htaccess / mu-plugins / plugins). **Open evidence item:** the 302 source URL (old sitemap / repo history / search-console). Becomes one owner question only if no legacy URL is evidenced. |
| 3 | Header/footer Hajj links: theme or menu? | **RESOLVED — theme files** (template-parts/header-markup.php:31, footer-markup.php:92); menu has none → no DB step. |
| 4 | Old travelhub-egypt theme exposing stale assets? | **RESOLVED — directory absent.** |
| 5 | Live homepage theme / image state; "Hiace live" discrepancy | **Production side RESOLVED as of 00:10Z**: homepage 200, theme files unchanged since 2026-09-24, no Hiace asset (c917d080…) anywhere live → the Lane D "Hiace photo live on homepage" summary did not describe Production. **Open:** Lane D never stated which environment it meant (it was disconnected before answering). A fresh live re-check at the pack stage is required: BUILDER is now archived (00:54:45Z) and this controller container cannot reach the site (proxy 403). |

## Exact next reviewer / gate
**THEME-G1 deploy pack — author Lane D, against c8d92b25 only → independent review Lane E.** Pack contents: exact changed-file list
vs the live theme (theme directory only); theme manifest before/after (206 files) + declared delta; live theme backup + restore
(rollback); cache / opcache handling; narrow EN/AR 1440/390 post-install check; logo files byte-identical; fresh read-only live
homepage / asset check (fact 5); the TH-2 302 source-URL evidence (fact 2). Then PRODUCTION_READY may be considered; W-THEME
only after the Transfer/Core gates with its own owner gate, named operator, fresh backup, controller lock and #457 v2 before/after.
Lane D is disconnected (owner reconnect needed); a Production-capable read-only lane is needed for fact 5 (BUILDER archived).
