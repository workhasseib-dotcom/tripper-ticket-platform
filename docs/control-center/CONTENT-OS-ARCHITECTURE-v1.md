# CONTENT-OS-ARCHITECTURE-v1 — Travel Hub Content & Search OS (architecture only)

| | |
|---|---|
| Authority | OWNER — "NEW WORKSTREAM — TRAVEL HUB CONTENT & SEARCH OS" (chat, 2026-10-06) |
| Workstream | **content_os** — new, isolated. Business: Travel Hub Egypt only (no other brand / site / database). |
| Status | ARCHITECTURE_PROPOSED — no code, no Production read or write, no deployment |
| Must not touch | Theme candidates (c8d92b25 / 0.7.1 successor), Public Booking 47055a4d and its successors, Step15 / Phase 3–4 tooling, pricing r3, production_lock |

Evidence key: **[V]** verified in Control Center records (source cited) · **[I]** inferred · **[U]** unknown — needs discovery.

---

## 1. Current WordPress content-system discovery requirements

Known today:
- [V] Active theme `theme-travelhub` 0.7.0-redesign-phase1, 206 files; EN/AR with RTL QA (THEME-G1-E2-v1, THEME-REVIEW-STATE-v1).
- [V] mu-plugins `thc-hotel-hub-seo`, `zzz-thtour-container-seo`, `zzzz-thc-transfers-redirect-v1` (BUILDER theme-theme-g1-ro-20261006T001100Z). Hotels and tours already have their own SEO layer.
- [V] Travel Hub plugins include `travelhub-system-foundation` (event bus), `travelhub-inquiry`, `travelhub-commerce`, `travelhub-crm`, `travelhub-booking-engine`, `travelhub-operations` (BUILDER transfer-post-p4-errorlog-ro-20261006T003800Z).
- [V] The Step15 drift manifest covers `plugins/travel*` and `mu-plugins` only (THEME-G1-PREP-v1). **A plugin named `travelhub-content-studio` falls inside that scope**, so installing it changes the Transfer release baseline (see §16).
- [V] WooCommerce is live; about 145 published products (W-PHASE4-1 re-capture). Public Transfer Booking is OFF (PB107-NEXT-GATES-v1).

Read-only discovery (one run, no writes, no PII in the output):

| # | Question | Why it matters |
|---|---|---|
| D1 | Existing posts: count by status / language / category / tag; date range; authors; featured-image coverage | Migration scope; duplicate baseline |
| D2 | **Language mechanism** in use for EN/AR (multilingual plugin, separate sites, custom, or theme strings only); whether `/ar/` routes are real content | Drives the whole multilingual model (§8) |
| D3 | **SEO plugin**, if any (meta, sitemaps, schema, breadcrumbs, canonical owner); what the two SEO mu-plugins output (JSON-LD types, `@id`s, Organization entity) | One source of truth for meta and schema; avoid duplicate JSON-LD |
| D4 | Sitemap(s) served (core `wp-sitemap.xml` or plugin), robots.txt, noindex rules | Sitemap participation |
| D5 | Permalink structure, category base, existing blog URL base (`/blog/`?), existing redirects | URL design; no broken legacy URLs |
| D6 | Theme templates for `single.php` / archive / author / breadcrumbs / FAQ styling / TOC; block editor vs classic | What content can render without a theme change |
| D7 | User roles and capabilities; who can publish today; application-password support; REST API exposure | Security gates (§12) |
| D8 | Media library size, image sizes, WebP/AVIF support, upload limits, allowed MIME types | Import of images |
| D9 | Cron health (WP-cron vs system cron) | Scheduled publishing reliability (known cron reschedule errors exist: TRIAGE-PAY-RECOVER-1, mnx cron) |
| D10 | Commercial page registry: canonical URLs of transfer, tour, hotel and inquiry pages, with index status | Internal links to commercial pages (§9) |
| D11 | Search Console / Analytics: property exists, verified owner, who holds access | Phase 7 only |
| D12 | Cache behaviour for posts (HTML cache, 7-day static asset cache found in E2) | Publish freshness |

Discovery runs on Production read-only (a Production-capable lane) and repo read-only. Output: `CONTENT-DISCOVERY-v1` with evidence hashes.

## 2. Proposed architecture

```
Claude (operator)  ──REST (app password, content_agent role)──►  travelhub-content-studio (WP plugin)
   │  converts DOCX/CSV/paste locally                               │
   │  into the canonical bundle (§6)                                ├─ Ingestion ledger + dedupe        (custom table)
   ▼                                                                ├─ Normalizer (sanitize, headings, links, media)
Owner / editor ──WP admin "Content Studio"──────────────────────►   ├─ Workflow engine + audit log      (custom table)
                                                                    ├─ Rule engine (SEO / AEO / GEO checks)
                                                                    ├─ Schema + meta renderer (single source, §10)
                                                                    ├─ Language relations + hreflang (§8)
                                                                    ├─ Link graph + suggestions          (custom table)
                                                                    └─ Scheduler (core `future` status) + monitor hooks
Canonical published entity = native WordPress Post (+ post meta, taxonomies)
```

Principles:
- **Native posts are canonical.** Drafts are real `post` objects in `draft` status from INGESTED onwards, so the editor, revisions, preview and media work unchanged. No parallel CMS.
- **The Production server never parses DOCX.** Claude converts DOCX, CSV and pasted text into the canonical JSON or Markdown bundle before upload. This removes zip-bomb and XXE risk from the server; the plugin accepts only JSON, JSONL and Markdown with front matter.
- **Single owner per concern.** If an SEO plugin already owns meta, sitemaps and schema (D3), Content Studio writes into that plugin's fields and never emits a second set. Otherwise Content Studio owns the output, and the existing mu-plugins keep hotels and tours.
- **Isolation.** Content Studio is its own plugin with its own tables, namespace (`thcs_` / `/travelhub-content/v1`) and capabilities. It reads commercial URLs from a registry; it never calls booking, pricing or transfer code.
- **Event bus (optional).** It can publish `content.*` events on the existing travelhub-system-foundation bus for CRM / analytics later, read-only to other systems. It is not required in v1.

## 3. Data model / metadata model

**Native:** `wp_posts` (type `post`), revisions, featured image, categories (= clusters' public navigation), tags (sparingly), author.

**Taxonomies (new, non-public unless decided):** `thcs_cluster` (destination / topic cluster), `thcs_intent` (informational / navigational / commercial-investigation / transactional-support), `thcs_entity` (places, airports, attractions, hotels/areas — linked to IDs where an internal entity exists).

**Post meta (`_thcs_*`):**

| Group | Fields |
|---|---|
| Identity | `external_id`, `source` (owner / agency / legacy / Claude-drafted), `source_rights` (owned / licensed / unknown → blocks publish), `import_batch`, `content_hash` (normalized text SHA-256), `simhash` |
| Workflow | `state`, `state_changed_at`, `state_by`, `approved_hash` (hash at EDITOR_APPROVED; any later edit resets to QA) |
| Search | `primary_query`, `supporting_queries[]`, `search_intent`, `seo_title`, `meta_description`, `canonical`, `robots` (index / noindex), `sitemap` (bool), `og_*` |
| AEO | `direct_answer` (≤ 60 words), `key_facts[]` (fact, value, unit, source_ref, as_of), `faqs[]` (q, a — visible on page only), `summary` |
| GEO / trust | `author_id`, `reviewer_id`, `reviewed_at`, `updated_at` (meaningful update only), `citations[]` (url, title, accessed_at), `first_party_basis` (ops / pricing / none), `claims_checked` (bool) |
| Language | `language` (en / ar / ru), `translation_group` (UUID), `translation_origin` (original / human / machine+human-reviewed), `translation_reviewed_by` |
| Links | `related_commercial[]` (registry IDs), `pillar_id` |

**Custom tables (only where native storage is unsuitable):**
- `thcs_import_items`: batch, item, external_id, content_hash, simhash, status, error, post_id. The idempotency and dedupe ledger.
- `thcs_audit`: append-only; post_id, from_state, to_state, actor, actor_type (human / agent), reason, hashes, at.
- `thcs_links`: source_post, target (post or registry ID), anchor, type (contextual / pillar / commercial), status (suggested / accepted / rejected / broken).
- Phase 7 only: `thcs_metrics_daily` (page, query, impressions, clicks, ctr, position, date).

## 4. Workflow states

`INGESTED → NORMALIZED → RESEARCHED → DRAFTED → SEO_READY → AEO_READY → GEO_READY → QA_PASS → EDITOR_APPROVED → SCHEDULED → PUBLISHED → MONITORED`

Side states: `NEEDS_CHANGES` (returns to DRAFTED), `ON_HOLD`, `REJECTED`, `DUPLICATE` (linked to the original), `ARCHIVED`.

| Transition | Who | Gate (machine-checked) |
|---|---|---|
| → INGESTED | agent / editor | valid bundle item; not an exact duplicate (else DUPLICATE) |
| → NORMALIZED | agent | sanitized HTML; one H1; heading order; media resolved; language set |
| → RESEARCHED | agent | every factual claim has a source or first-party basis; no unsourced price / schedule / regulation |
| → DRAFTED | agent | body complete; answer-first block present |
| → SEO_READY / AEO_READY / GEO_READY | agent | the matching rule set (§7) has 0 BLOCK findings |
| → QA_PASS | agent | all three pass on the current content hash; near-duplicate and cannibalization check clean or explicitly linked |
| → **EDITOR_APPROVED** | **human only** (`thcs_approve` capability; the agent role lacks it) | records `approved_hash` |
| → SCHEDULED / PUBLISHED | human, or the scheduler after approval | `content_hash == approved_hash`; publish window set; language counterpart rules (§8) |
| → MONITORED | system | published + monitoring enabled |

Hard rules:
- WP `post_status` stays `draft` until EDITOR_APPROVED; then `future` or `publish`.
- The agent role has no `publish_posts` capability, so Claude cannot publish even by mistake.
- Every transition is written to `thcs_audit`. No state can be skipped: the engine validates from → to pairs.

## 5. Claude interaction model

- **Channel.** REST namespace `/travelhub-content/v1`, authenticated with a WordPress application password for a dedicated user `claude-content-agent` with role `content_agent`. Credentials stay outside git and are rotatable. A WP-CLI mirror (`wp thcs …`) supports batch work in a clone.
- **Endpoints.**
  - `POST /batches` (dry_run default true): returns a plan with duplicates, clusters and issues; nothing written.
  - `POST /batches/{id}/commit`: idempotent by batch key.
  - `GET /queue?state=&cluster=&lang=`.
  - `POST /items/{id}/transition` (agent-allowed transitions only).
  - `POST /items/{id}/checks`.
  - `GET /links/suggestions`.
  - `GET /report/{batch}`.
- **Owner workflow, mapped.** "Import these 40 articles … do not publish, return the review queue" works as follows:
  1. Claude converts the files to a bundle.
  2. `POST /batches` dry-run, then shows the owner the plan (40 items: N duplicates, clusters, intents).
  3. Commit.
  4. Normalize, research, draft and run the SEO/AEO/GEO checks up to QA_PASS.
  5. Return the review queue (ID, title, language, cluster, intent, state, open issues, preview link).
  Approval happens in WP admin by a human. Scheduling follows only after that.
- **Never.** Claude does not publish, approve, delete published posts, change permalinks of published posts, edit theme / plugins / settings, or touch booking or pricing data. A failed check is reported, never silently bypassed.

## 6. Bulk-import format

Canonical **JSONL bundle**: a `manifest.json` (batch_id, created_at, operator, item_count, sha256 per item) plus `items.jsonl`, one object per line:

```json
{"external_id":"blog-2026-0001","source":"owner","source_rights":"owned","language":"en","translation_group":null,
 "title":"…","slug_hint":"…","body_markdown":"…","excerpt":"…","cluster_hint":"sharm-el-sheikh","intent_hint":"informational",
 "primary_query":"…","supporting_queries":["…"],"faqs":[{"q":"…","a":"…"}],"key_facts":[{"fact":"…","value":"…","source_ref":"…","as_of":"2026-10-01"}],
 "citations":[{"url":"…","title":"…"}],"images":[{"source":"media:123","alt":"…","credit":"…"}],"author_ref":"…","notes_for_editor":"…"}
```

- **Markdown:** one `.md` per item with the same fields as YAML front matter.
- **CSV:** a fixed column map onto the same fields. Claude converts it before upload; the server never parses CSV.
- **DOCX / paste:** converted by Claude to Markdown + front matter; the original file hash is kept in `source` for audit.
- **Images:** existing media IDs, or files uploaded with the batch. Re-encoded server-side, EXIF stripped, alt text required.
- **Limits:** max items per batch (proposal 100), max body size, max image size. Dry-run is the default.
- **Deduplication:**
  - exact: `content_hash`, and `external_id` per source;
  - near-duplicate: SimHash / shingle similarity above a threshold → `DUPLICATE` candidate for human confirmation;
  - title and slug collisions;
  - same `primary_query` + `language` + `cluster` as an existing item → cannibalization flag.

## 7. SEO / AEO / GEO rule set (checks; BLOCK stops the state, WARN is shown to the editor)

**SEO**
- BLOCK:
  - primary query set;
  - SEO title present, unique and ≤ ~60 characters;
  - meta description 120–160 characters, unique;
  - slug clean (lowercase, no stop-word stuffing, language-appropriate);
  - exactly one H1 and no skipped heading levels;
  - every image has meaningful alt text;
  - canonical set (self unless a deliberate duplicate);
  - no exact or near-duplicate unresolved;
  - no noindex/sitemap conflict.
- WARN:
  - intent mismatch between title and body;
  - fewer than 2 contextual internal links, or more than about 1 per 150 words;
  - missing pillar link;
  - thin content for the intent;
  - same primary query as another published URL (cannibalization);
  - keyword density outliers (stuffing).

**AEO**
- BLOCK: an answer-first passage (≤ 60 words) directly under the H1 or the first H2 that answers the primary query.
- BLOCK (when a section exists): FAQs are genuine questions with self-contained answers, all visible on the page; What / Where / When / How / Cost / Duration facts appear as explicit statements in `key_facts`.
- WARN: no comparison table where the intent is comparative; a long answer with no summary.

**GEO / trust**
- BLOCK:
  - real author and reviewer exist (no fabricated people);
  - reviewed_at set;
  - every number, price, schedule, duration, regulation or permit statement has a citation or a first-party basis;
  - **no prices** unless taken from approved, live pricing data with an "as of" date. Pricing r3 is REVIEWED but not live, so no transfer prices in content until W-RATES; link to booking or inquiry instead;
  - no invented reviews, ratings, awards or statistics;
  - Travel Hub Egypt entity named consistently.
- WARN: no first-party operational insight; few explicit entities; long low-information passages; no "updated" reason recorded.

**Forbidden patterns** (BLOCK at QA): doorway pages, mass near-duplicate city or area pages, fake location pages for places Travel Hub does not serve, keyword-stuffed passages, AI-targeted keyword lists, hidden text.

## 8. Multilingual model

- **Languages:** EN, AR, RU. Each language variant is its own post. Variants share a `translation_group` UUID, and each records `translation_origin` and a named `translation_reviewed_by`.
- **Publishing rule:** a non-original variant cannot reach EDITOR_APPROVED without a native-language human reviewer. Machine output alone is never publishable.
- **hreflang:** emitted only between **published, indexable** variants of the same group, plus `x-default` (proposal: EN). A missing counterpart means no hreflang, never a pointer to a draft or 404.
- **URLs and RTL:** URL structure and language switching depend on D2. The proposal is language subdirectories (`/ar/…`, `/ru/…`) if consistent with the existing EN/AR mechanism. AR uses the theme's existing RTL. RU is new and needs theme strings, fonts and a check.
- **Not duplicates:** each variant is localized, not a literal mirror. Facts stay identical across languages (shared `key_facts` source); phrasing and examples are native.

## 9. Internal-linking model

- **Clusters.** Each cluster has a pillar (hub) and spokes, all stored in `thcs_cluster`:
  - Sharm El Sheikh, Hurghada, Cairo, Luxor, Marsa Alam;
  - Egypt Travel Planning, Airports & Transfers, Tours & Experiences, Hotels / Areas, Practical Travel Guides, B2B / Travel Industry Insights.
- **Contextual links.** The engine proposes links from cluster membership, shared entities and query similarity. Each suggestion records anchor text and reason; anchors vary (no exact-match repetition). Accepted links go into the post body; rejected ones are remembered.
- **Commercial links.** A whitelisted **commercial page registry** (D10) maps entity → canonical commercial URL (transfer, tour, hotel, inquiry pages):
  - at most 1–2 commercial links per article, placed where they help the reader; articles are not sales pages;
  - links to Public Booking pages are allowed only after Public Booking is ON;
  - until then, link to the transfer information or inquiry page.
- **Hygiene checks:** no links to noindex, draft, redirected or 404 targets; orphan detection (every published post has ≥ 1 inbound link); pillars link to all spokes; spokes link back to the pillar.

## 10. Schema model (JSON-LD, one `@graph` per page, stable `@id`s)

- `BlogPosting`, with:
  - headline, description, `datePublished`, `dateModified`, `inLanguage`;
  - `author` → `Person`, `reviewedBy` / `editor` → `Person`;
  - `publisher` → the **single** `Organization` / `TravelAgency` node for Travel Hub Egypt;
  - `image`, `mainEntityOfPage`;
  - `about` / `mentions` → `Place`, `TouristDestination`, `Airport` (with `sameAs` where a real reference exists).
- `BreadcrumbList` matching the visible breadcrumb. `WebPage`, plus `WebSite` (site-wide, emitted once).
- `FAQPage` **only** when the FAQ is visible on the page (rich results for FAQ are restricted; it is used for clarity, not relied on). No `Review` or `AggregateRating` unless real, attributable reviews exist. `ItemList` for genuine list articles.
- **Single publisher entity.** D3 must confirm which component already emits the Organization node (SEO plugin or SEO mu-plugins). Content Studio references that `@id` and never duplicates it.

## 11. Admin UX (WP admin, native components, existing brand rules; no decorative effects)

Menu: **Content Studio**.
- **Inbox / Import:** upload a bundle, dry-run report, commit.
- **Review Queue:** table with title, language, cluster, intent, state, BLOCK/WARN counts, author, updated; bulk filters; no bulk publish.
- **Item review:** source vs normalized diff; checks panel (SEO / AEO / GEO, findings with fixes); facts and citations; link suggestions (accept / reject); language variants; Approve / Request changes, for humans with `thcs_approve`.
- **Clusters:** pillar/spoke map, orphan and cannibalization list.
- **Schedule:** calendar of SCHEDULED items with cron-health status.
- **Audit log:** filterable, read-only.
- **Settings:** commercial registry, thresholds, languages, roles. Admin only.

## 12. Security and publishing gates

- **Roles:** `content_agent` (Claude) can create and edit drafts and run agent transitions; no `publish_posts`, `delete_published_posts`, `unfiltered_html`, `manage_options` or `upload_files` outside batch handling. `content_editor` (human) can approve and schedule. Administrators keep everything.
- **Request hygiene:** nonces and capability checks on every admin action; REST permission callbacks per endpoint; application passwords outside git and rotatable; rate limits and batch caps.
- **Content safety:** `wp_kses_post` sanitization; no scripts or iframes from imports; external links get `rel` attributes per policy; remote images only from an allowlist, re-encoded, EXIF stripped.
- **Privacy and integrity:**
  - no PII in content or logs; no customer data, booking data or passport data ever enters content;
  - the audit log is append-only; the approved-hash rule prevents post-approval edits from publishing unreviewed;
  - dry-run by default; idempotent commits.
- **Deployment:** Production install only through its own owner-gated window, with backup, named operator, controller lock, #457 v2 before and after, and a declared Step15 manifest delta (the plugin is under `plugins/travel*`). The plugin is installed inactive first, then activated. Rollback = deactivate (data kept), then remove.

## 13. Phased implementation plan (no Production until P9)

| Phase | Output | Exit gate |
|---|---|---|
| P0 | `CONTENT-DISCOVERY-v1` (D1–D12), read-only | controller verified |
| P1 | This architecture revised with discovery + owner decisions → v2 | Lane E architecture review |
| P2 | Plugin skeleton: tables, roles, state engine, audit log, REST (dry-run / commit), JSON / Markdown import, dedupe ledger, review queue | unit + integration tests; local / clone only |
| P3 | Rule engine SEO / AEO / GEO + meta / schema renderer (per the D3 decision) | tests incl. schema validation; no duplicate JSON-LD on clone |
| P4 | Multilingual relations + hreflang (per D2) | tests with EN / AR / RU variants |
| P5 | Clusters, link graph, commercial registry, orphan / cannibalization reports | tests |
| P6 | Scheduling, publish gates, monitoring hooks, admin UX polish | full regression on a Production clone; Lane E review; freeze |
| P7 | Pilot on a clone: owner's real batch (e.g. 40 articles) end-to-end to review queue | owner reviews output quality |
| P8 | Production gate pack (install inactive → activate; rollback; manifest delta) | Lane E pack review |
| P9 | Production window (after Transfer launch acceptance, or an explicit owner exception) | owner gate + lock |
| P10 | Analytics: Search Console / GA4 read-only ingestion, decay, refresh suggestions | separate gate |

## 14. Which lane should write it

- **A new dedicated lane: Lane G — Content Studio.** A fresh session with a new worktree or branch in the WordPress platform repository; its file ownership is limited to the new plugin directory and its tests.
- Lane C (Public Booking, about 80% context, owns G1 / G4), Lane D (Theme, frozen candidate), Lane B (Step15 tooling) and BUILDER (Production) stay on the launch critical path and are not used.
- **Discovery (P0):** read-only by the existing Production-capable read-only lane.
- **Content and editorial rules:** Lane G drafts them; the owner approves the editorial policy.

## 15. Independent review plan

- **Lane E** (fresh session) reviews: architecture (P1); code at P2, P3 and P6 (security, capability model, state-engine integrity, sanitization, dedupe correctness, schema output, no duplicate JSON-LD, no PII); the Production pack (P8).
- A separate **content-quality review** of the rule set and the pilot batch output checks: no invented facts, no doorway patterns, hreflang correctness, AR / RU language quality by native reviewers.
- Each review is recorded as a dashboard event with a report hash; findings are BLOCK / MEDIUM / NIT.

## 16. Dependencies

| Dependency | Impact | Handling |
|---|---|---|
| Theme | Single-post and archive templates, breadcrumbs, author box, FAQ / TOC styling, RU fonts and strings, RTL | v1 renders through existing templates using core blocks. Any theme change waits for a later theme release after the current Theme window (c8d92b25 → 0.7.1 is frozen). |
| Step15 manifest | `plugins/travel*` scope covers `travelhub-content-studio` | Production install needs a declared manifest delta and must not overlap a Transfer window. Deploy after W-RUNTIME re-baselines, or with its own reviewed delta. |
| SEO plugin / SEO mu-plugins | Meta, schema and sitemap ownership | Decided after D3 |
| Language mechanism | Multilingual model | Decided after D2 |
| Pricing | Pricing r3 not live | No prices in content until live and approved |
| Public Booking | OFF | No booking-page links until ON |
| Search Console / GA4 | Phase 10 only | Property access by the owner; read-only API credentials outside git |
| External APIs | None required in v1 | Claude works through REST; no third-party content APIs |

## 17. What can safely be built before the current site launch

**Safe now (no Production effect):**
- P0 read-only discovery;
- P1 architecture v2 and review;
- P2–P6 code in an isolated branch, tested on local / clone;
- the editorial policy and cluster plan;
- a Claude operating skill / runbook;
- a pilot on a clone with real draft content.

**Not before launch:**
- any Production install, activation, table creation, role change or content import;
- theme changes;
- Search Console write actions;
- anything that changes the `plugins/travel*` manifest during the Transfer release chain.

## 18. Owner decisions required (proposed; none decided)

| # | Decision | Recommendation |
|---|---|---|
| CO-1 | Who may approve and publish (EDITOR_APPROVED / SCHEDULED)? May Claude ever approve on a chat instruction? | Human approval in WP admin only; Claude never approves or publishes in v1 |
| CO-2 | Named authors and reviewers (real people, roles, short bios) for E-E-A-T | Owner supplies; no pseudonymous AI authors |
| CO-3 | AR / RU translation policy | Native-speaker review required before publish; machine translation only as a draft aid |
| CO-4 | Blog URL base and category structure (e.g. `/blog/` or `/travel-guide/`; language subdirectories) | Decide after D2 / D5 with a recommendation in discovery |
| CO-5 | Meta / schema ownership if an SEO plugin exists (D3) | Single owner; Content Studio writes into it rather than duplicating |
| CO-6 | Rights policy for imported articles (owned / licensed / agency) | `source_rights` must be owned or licensed to publish |
| CO-7 | Production timing | After Transfer launch acceptance; build and pilot on a clone now |
| CO-8 | Lane G creation (new session / worktree) | Yes, isolated from launch lanes |

OPEN OWNER QUESTIONS — TRANSFER LAUNCH: 0 · THEME: 0 · CONTENT OS: 8 (CO-1 … CO-8, proposed, asked with this architecture).
