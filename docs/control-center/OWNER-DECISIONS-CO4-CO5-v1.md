# OWNER-DECISIONS-CO4-CO5-v1 — Content OS URL / language and SEO ownership; Lane G Stage 1 release (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "CONTENT OS — FINAL CO-4 / CO-5 DECISIONS + RELEASE LANE G STAGE 1" (chat, received 2026-10-06, before 2026-10-06T12:36:43Z) |
| Basis | CONTENT-OS-DISCOVERY-v1 (9e748f40…) and CONTENT-OS-ARCHITECTURE-v2 (43968093…) accepted as the working basis for Stage 1 |
| Production | none; deployment NOT authorized |

## CO-4 = APPROVED (recorded as given)
- Keep the existing site-wide permalink structure. **No global permalink migration.**
- Future Blog / Content hub: page / H1 **"Egypt Travel Guide"**, navigation label **"Travel Guide"**, canonical hub URL
  **https://www.travelhubegypt.com/travel-guide/**.
- Language architecture: EN = existing main-language URL structure; AR = existing `/ar/` prefix; RU = existing `/ru/` prefix.
- No hreflang or language links to an article variant unless that specific language version is actually published.
- No machine-spun language copies. AR and RU still require native-speaker review before publication (CO-3).

## CO-5 = APPROVED (recorded as given)
`travelhub-content-studio` is the single SEO metadata owner for **native WordPress blog posts managed by Content Studio** and **the
Egypt Travel Guide hub** — for those entities only: SEO title · meta description · canonical · robots · Open Graph / social metadata ·
Article structured data · author / reviewer structured metadata · language relationships / hreflang · content-specific sitemap
controls where supported through WordPress hooks.
Do NOT install Rank Math or Yoast. Do NOT take SEO ownership of Tours, Hotels, Transfers, Packages, WooCommerce containers or existing
commercial pages — outside Stage 1 until separately reviewed. **Exactly one emitter / owner for every metadata / schema field.**

## Lane G — RELEASED FOR STAGE 1 (local only)
Worktree `D:/travelhub-platform-worktrees/content-os-lane-g` · branch `content-os/lane-g-v1` · base
`2574c7dcccdbf0ea58073ea28e7997bcdeb409f9` · Production access NONE · Production deployment NOT AUTHORIZED.
Allowed write scope only: `travelhub-content-studio/**`, Content Studio tests, Lane G's own Content OS documentation. No changes to
Theme, Transfer, Public Booking, Pricing, existing commercial plugins, Production, Step15 tooling.

Stage 1 required capabilities: (1) plugin bootstrap + versioning; (2) state machine INGESTED · NORMALIZED · RESEARCHED · DRAFTED ·
SEO_READY · AEO_READY · GEO_READY · QA_PASS · EDITOR_APPROVED · SCHEDULED · PUBLISHED · MONITORED + NEEDS_CHANGES · ON_HOLD · REJECTED ·
DUPLICATE · ARCHIVED · NEEDS_REVALIDATION; (3) append-only audit log; (4) human approval lock — Claude cannot approve or publish;
(5) import ledger with idempotency / duplicate protection; (6) JSON / JSONL / Markdown import; (7) duplicate + near-duplicate
detection; (8) SOURCE / EVIDENCE REGISTRY (source reference, type, retrieval / verification date, claim or fact group, first-party
source, verification / confidence state, re-check date, commercial price provenance, rights / licence provenance) — **unsupported
factual claims block QA_PASS**; (9) minimal API for Claude / editor workflows; (10) content_agent capability model without
publish_posts, delete_published_posts, administrator capability or plugin / theme modification capability; (11) minimal WP admin review
queue; (12) tests for state transitions, approval lock, import idempotency, duplicate detection, evidence requirements, permissions,
audit immutability.

Not in Stage 1: Production integration, Search Console, GA4 / GTM, automatic publishing, full SEO rendering on live pages, thc-i18n
hreflang override, Theme author box, breadcrumbs, commercial-page auto-linking, live price ingestion, DOCX parsing on Production,
external AI API credentials. Stage 1 stays independently testable on local / clone.

Gate: Lane G inspects the local repository layout and returns **CONTENT_OS_STAGE1_BUILD_PLAN** (files / directories, schema / table
plan, capability model, API surface, test plan, migration strategy, dependency list, explicit scope confirmation). **No implementation
until the plan is recorded by Travel OS.** Then: write Stage 1 → freeze → Lane E independent review. No Production writes.
