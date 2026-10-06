# CONTENT-OS-DISCOVERY-v1 — WordPress content system as it is today (read-only)

| | |
|---|---|
| Source | dashboard event `content-os-discovery-20261006T122945Z` (AGENT_DIRECT; owner GO in the lane's chat). Read-only lane session_017EQeYESCoWwjS5GiXUHuad: public GET/HEAD 11:52–12:27Z + read-only SSH 12:23:09–12:26:33Z (SELECT/SHOW, wp-cli list/get, read-only eval, file reads) |
| Evidence | report `CONTENT-OS-DISCOVERY-RESULT.md` sha256 b4479e93400282cabcad53c8bef1e9d508f19db0320de5ff9f71513836721ab4 · SHA256SUMS-CONTENT-OS-DISCOVERY (105 files) 0a9363d1… · SSH outputs co-ro.out 1b1a347c…, co2-ro.out 35c021d4…, co3-ro.out 0779aa2f… |
| Safety | production writes 0 · repository writes 0 · error_log +0 · 0 file ctime changes · #457 v2 f316451a… unchanged |
| Verified by controller | 2026-10-06T12:31:58Z — event fields cross-checked; no PII (counts / roles / code identifiers only) |

## Findings (VERIFIED unless marked)
| # | Area | Finding |
|---|---|---|
| D1 | Posts | Effectively **greenfield**: 1 published post (the WordPress sample "hello-world"), 1 category (uncategorized), 0 tags, 0/1 featured image. Pages 16 (0/16 featured). Commercial containers: tours 144 (4 featured), hotels 21, transfers 11, Woo products 145. |
| D2 | Languages | **No multilingual plugin.** Custom mu-plugin `thc-i18n` strips the `/ar` or `/ru` prefix and re-renders the same content with a translated UI (43-key dictionaries, language switcher) and prints **hreflang en/ar/ru/x-default on every URL, with no filter**; `travelhub-i18n` 1.0.1 = locale filter + theme gettext dictionaries. **No per-post translation storage.** /ar/ and /ru/ UI and tour bodies translated; titles, posts, hotels mostly English. **RU infrastructure present.** UNKNOWN: where tour-engine AR/RU copy is stored. |
| D3 | SEO ownership | **No SEO plugin.** Title = core `title-tag` + theme filters. Meta description: none (only `/product-category/` via mu `zz-thc-category-index`). Canonical: core, singular only (missing on /tours/, /hotels/, category, destination) + `zzz-thtour-container-seo` for Woo containers. Robots: core + Woo noindex (cart / my-account) + containers noindex. Open Graph: none. Schema: theme `tour-detail-v3` on tours only (TouristTrip, BreadcrumbList, ImageObject, Organization, FAQPage). Sitemap: core. hreflang: thc-i18n. **Duplicate-schema risk: none today**; latent if a site-wide SEO plugin is added. |
| D3b | SEO mu-plugins | `thc-hotel-hub-seo` 0.1.0 emits Hotel schema only through `rank_math/json_ld` for allow-listed hotels → **live no-op** (Rank Math absent; 135-ID allow-list matches 0/21 hotels). `zzz-thtour-container-seo` 1.0.0: Woo containers — sitemap exclusion, canonical → tour, noindex,follow (live-verified). |
| D4 | Sitemap / robots | Core `wp-sitemap.xml`: 9 sub-sitemaps, 208 URLs. robots.txt virtual (Woo defaults + /wp-admin/). **Unsuitable URLs listed**: sample-page, hello-world, cart, my-account, checkout, shop (301), transfers (301), category/uncategorized, 2 author archives. |
| D5 | Permalinks | `/%postname%/` — **posts share the root namespace with pages**; default category / tag bases; static front page; **no posts page**. CPT slugs tour / hotels / transfer / red-sea-destinations. Language URLs `/ar/<path>`, `/ru/<path>`. Redirects: transfers-redirect (/transfers/ → locale /transfer-booking/ 301), /shop → /tours/ 301. |
| D6 | Templates | single.php, archive.php (category / tag / author), home.php, content-post.php. **No author template or author box, no post breadcrumbs, no post schema.** Block editor ON; no editor styles / align-wide. |
| D7 | Roles | 22 roles; 4 users = administrator 1, travelhub_system_admin 1, travelhub_owner_view 1, no-role 1. Editor / author / contributor: 0 users. `content_agent` absent; `travelhub_content_marketing` exists (read-only, 0 users). `unfiltered_html`: admin + editor. **`upload_files` also granted to subscriber / customer (non-default).** Application passwords: 0 users, available over HTTPS. Registration closed. |
| D8 | Cron | `DISABLE_WP_CRON` + system cron every 5 min; 29 events, 0 overdue → **scheduled publishing OK (≤ 5 min)**. Noise: `mnx_versions_cron_event` orphan (1,915 invalid_schedule errors), `travelhub_payment_recover` (403 errors; known P2), Action Scheduler failed 24. |
| D9 | Media | PARTIAL: 14 attachments; uploads 2.7 GB (2022–2026 legacy files outside the library); 14 image sizes incl. travelhub-card / hero / thumb, post-thumbnail 1200×675; GD with WebP + AVIF, no Imagick; mimes webp / avif / heic, no svg; CLI upload 512M; web upload limit UNKNOWN. |
| D10 | Commercial pages | Hubs /tours/ /hotels/ /transfer-booking/ /packages/ /shopping/ /contact/ /about/; destinations 11, tours 144, hotels 21, transfer routes 11 (Transfer Booking OFF — WhatsApp only). Excluded: cart / checkout / my-account / shop / sample / products. |
| D11 | Analytics | No GA4 / GTM / UA, no Site Kit or analytics plugin, no verification meta or file. DNS has 3 `google-site-verification` TXT records → a Search Console property exists, **owner UNKNOWN**. |
| D12 | Caching | HTML uncached (no cache headers, no LiteSpeed Cache plugin, empty LSCACHE blocks, no drop-ins) → posts visible immediately. Theme CSS max-age 7 d (version bump needed for template CSS changes — same as Theme D-1). |

## Contradictions with historical documentation (live evidence wins)
- Repo docs (CLAUDE.md) describe Rank Math canonical and one Hotel schema → live: no Rank Math, no Hotel schema.
- CLAUDE.md / CURRENT_STATE 21-ID allow-list vs live 135-ID list (0/21 match).
- LiteSpeed purge docs vs no LiteSpeed Cache live (also seen in THEME-G1-E2).
- Code comments assume Rank Math; transfers-redirect header names old page IDs 14446 / 12785.

## Findings outside Content OS scope (flagged, not acted on)
- **SEC-1 (security):** `upload_files` granted to subscriber / customer roles (non-default) — customers can upload files to the media library. Needs a separate read-only risk review and an owner-gated fix; not part of Content OS.
- **SEO-H1 (hygiene):** core sitemap lists sample-page, hello-world, cart, my-account, checkout, 301 URLs, uncategorized and author archives; sample content is public. Separate SEO-hygiene batch.
- **SEO-H2:** `thc-hotel-hub-seo` is dead code on Production (depends on absent Rank Math) — candidate for removal or rework in a later reviewed change.
- **CRON-1:** `mnx_versions_cron_event` orphan (1,915 errors) — already known noise; separate cleanup.

## Discovery verdict
CONTENT_OS_DISCOVERY_V1 = COMPLETE. No hard blocker for Architecture V2. V2 must decide: blog URL base / hub, language model for
posts on top of thc-i18n, per-field SEO / schema ownership including post hreflang, content_agent role and authentication, and the
monitoring inputs (Search Console property access, GA4 decision).
