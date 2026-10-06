# THEME-G1-PREP-v1 — Theme Production gate prerequisites: read-only verification (no Production action)

Prepared 2026-10-06T00:32:15Z under OWNER-DECISIONS-TH1-TH2-v1. Source: BUILDER event theme-theme-g1-ro-20261006T001100Z (AGENT_DIRECT;
production_mutation false; runs 00:08:42–00:10:19Z; evidence theme-g1-ro.out dda880c4…, SHA256SUMS-THEME-G1). Controller-verified
against the order (trig_014wmyBuVogbhPe7udqbCbVc, delivered 00:04:36Z into BUILDER's own session).

## 0. Safety — NO unexpected Production mutation
Live wp-content vs accepted manifest d19a79de = 0/0/0; theme files changed after 21:39Z = 0 (newest theme mtime 2026-09-24);
no *hiace* file and no asset with sha256 c917d080… on Production; homepage (200) does not reference it. Lane D's summary "Hiace
photo live on homepage" therefore did not refer to Production (Lane D asked to state its environment).

## Owner checks
| # | Question | Result | Consequence for the gate |
|---|---|---|---|
| 1 | Does the Step15 manifest cover the active theme? | **No.** Active theme = `theme-travelhub` (206 files). Manifest d19a79de covers 0 theme files (scope = plugins/travel* + mu-plugins). A theme change is not seen as drift by manifest.sh / manifest-delta.php. | A theme deploy will not trip the Transfer windows' drift checks — but the theme lane has **no drift detection**. W-THEME needs its own theme manifest (before / after, 206 files) and a declared delta = the reviewed file list. |
| 2 | Does the Hajj 302 exist? | **No — and no legacy Hajj page exists on the main site.** No post/page of any type/status with hajj/umrah (EN/AR) in slug or title; 9 likely paths (/hajj/, /umrah/, /hajj-umrah/, /ar/…) all 404, no redirect; .htaccess, mu-plugins and plugins contain no Hajj redirect. | TH-2's "retain the legacy Hajj page only as a 302" has **no source URL today**. EVIDENCE_REQUIRED: the legacy URL(s) (old sitemap / repo history / search-console evidence). If evidence finds none, it becomes one owner question (no redirect needed vs. name the path). Creating any redirect is a non-theme Production change and must be named in the gate. |
| 3 | Header/footer Hajj links: theme or menu? | **Theme files.** Hard-coded in `template-parts/header-markup.php:31` and `template-parts/footer-markup.php:92`; menu 16 (primary + footer, 7 items) has 0 Hajj items. The external link is already live (homepage ×3; target 200). | No menu / database step needed for the link. |
| 4 | Old inactive `travelhub-egypt` theme with stale transfer images? | **Absent.** Themes on disk: theme-travelhub (active, 0.7.0-redesign-phase1), twentytwentyfive (inactive). | Nothing stale to remove or expose. |

Also: #457 v1 3205078e… and **v2 f316451a… unchanged** (aggregate identical; no component compare needed).

## Observations (not gate items)
- `page-search-hajj-umrah.php` ("Search - Hajj & Umrah" hub, sha256 f79b09f7…) exists in the live theme but no page uses it
  (unreachable). TH-2 forbids recreating Hajj booking in the main site; removing the file is a code change, so it is not part of the
  asset-only successor. Backlog: remove in a later reviewed theme change; meanwhile it must not be assigned to any page.
- error_log grew 21958 → 22301 (+343 lines) between 21:47Z and 00:08Z, after Phase 4 set T2 ON (21:05Z); not caused by these
  checks. Read-only triage by signature requested from BUILDER (trig_01YUmU6rngAP4FiW3q5PYnm8, 00:34Z).

## TH-1 successor status
Lane D was idle at 00:05Z with "awaiting go-ahead to obscure" after the 00:04Z order. The owner's TH-1 text was re-sent verbatim as
the go-ahead (trig_01XdSANg1CQD6BrWPzzQCHRK, 00:34Z). Not frozen yet.

## THEME-G1 remaining before the Theme Production gate
1. TH-1 asset-only successor frozen → controller check (1 file; plate-only pixel mask) → Lane E short delta review.
2. Theme deploy pack (Lane D → Lane E): reviewed file list; theme manifest before/after (206 files); live theme backup + restore;
   cache / opcache handling; narrow EN/AR 1440/390 post-install check; logo files identical.
3. TH-2 302 source URL evidence (or owner question if none).
4. W-THEME after the Transfer/Core gates (LANE-D-THEME-FINAL-v3), own owner gate, named operator, fresh backup, controller lock,
   #457 v2 before/after.

## Follow-up (2026-10-06T01:00:45Z)
**error_log growth — NO T2 / transfer failure** (BUILDER transfer-post-p4-errorlog-ro-20261006T003800Z, read-only; evidence
errlog-sig2-ro.out 0b0179bb…). The growth is the unchanged background rate (~147 lines/h, identical before and after T2 ON at
21:05Z); 0 signatures mention T2 / transfer / step15. New lines since 21958 = 418 (to 00:35:04Z):
| Signature | Lines | Class | Seen before 21:05Z |
|---|---|---|---|
| debug `consumers.already_subscribed` (11 travelhub event-bus consumers × 34) | 374 | travelhub plugins, debug level, not an error | yes (1,303–1,407 each since 2026-09-30) |
| cron reschedule `mnx_versions_cron_event` invalid_schedule | 34 | third-party | yes (1,736) |
| cron reschedule `travelhub_payment_recover` invalid_schedule | 9 | known P2 defect TRIAGE-PAY-RECOVER-1 | yes (356) |
| cron `action_scheduler_run_queue` could_not_set (cron option save) | 1 | WooCommerce Action Scheduler / WP cron | same error 4× before (sporadic save race) |
php-error.log unchanged (last write 2026-10-05T20:01:12Z). No PII in the evidence.

**TH-1 successor — BLOCKED on a direct owner confirmation to Lane D.** The go-ahead (trig_01XdSANg1CQD6BrWPzzQCHRK) was delivered
00:34:43Z into Lane D's own session. Lane D did not act: it treats an approval relayed by an automated routine as unverifiable and
asks for the owner to confirm in its chat (e.g. "TH-1 go: obscure the plates"). The Lane D session is now **ARCHIVED and
disconnected** (00:54:45Z). Nothing was built; 768ee365 unchanged; Production writes 0. The controller does not unarchive it.
Owner action: confirm TH-1 directly to Lane D (unarchive / reconnect Lane D, or open a fresh Lane D session on the theme worktree
from 768ee365). No Lane E delta request until the successor is frozen.

