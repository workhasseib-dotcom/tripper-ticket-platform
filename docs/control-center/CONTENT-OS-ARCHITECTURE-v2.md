# CONTENT-OS-ARCHITECTURE-v2 — Travel Hub Content & Search OS (discovery-resolved; Stage-1 build package)

| | |
|---|---|
| Supersedes | CONTENT-OS-ARCHITECTURE-v1 (ab4fc97c…), where they differ; v1 stays the record of the original baseline |
| Inputs | CONTENT-OS-DISCOVERY-v1 (event content-os-discovery-20261006T122945Z, report b4479e93…) · OWNER-DECISIONS-CO-v1 · owner requirement SOURCE / EVIDENCE REGISTRY |
| Status | PROPOSED — CO-4 and CO-5 carry evidence-based recommendations awaiting owner confirmation; Stage 1 is independent of both |
| Production | none. No plugin install before Transfer PRODUCTION_ACCEPTED (CO-7). Launch candidates untouched. |

v1 sections not repeated here (workflow states, bundle format, rule set, internal linking, admin UX, review plan) stand unchanged
except where amended below.

## 1. What discovery changed
| v1 assumption | Evidence (DISCOVERY-v1) | v2 consequence |
|---|---|---|
| Possible SEO plugin owning meta / schema | None. Core / theme / mu-plugins own fragments; no meta descriptions, no OG, no post schema | Content Studio can be the single owner **for posts** without conflicting with an SEO plugin; no Rank Math / Yoast install |
| Possible multilingual plugin | None. `thc-i18n` prefix routing re-renders the **same** content in AR / RU UI; blanket hreflang on every URL; no per-post translation storage | Language variants must be Content Studio data; post hreflang needs a scoped hook in `thc-i18n` (dependency DEP-I18N-1) |
| Existing blog to migrate | 1 sample post; 0 tags; no posts page | Greenfield: no migration; the sample post is SEO-hygiene work, not Content OS |
| Scheduled publishing risk | System cron every 5 min, 0 overdue | Core `future` status is reliable (≤ 5 min latency) |
| Page cache staleness | No HTML cache | Publish is visible immediately; no purge integration needed |
| Editor roles in use | 0 editors / authors; 4 users | Human approver = administrator / owner account(s) in v1; dedicated `content_agent` user created only at the Production gate |
| Analytics | None; GSC property DNS-verified, owner unknown | Monitoring phase blocked on GSC access, not on code |

## 2. CO-4 — blog URL base and language URL pattern (recommendation; owner confirmation required)
**Facts:** `/%postname%/` (posts share the root with pages), no posts page, language prefixes `/ar/` `/ru/` via thc-i18n, CPT slugs
tour / hotels / transfer / red-sea-destinations.

**Recommendation CO-4 = R1 "no global permalink change":**
- **Keep `/%postname%/`.** Changing the site-wide permalink structure (e.g. `/blog/%postname%/`) would also re-prefix every CPT
  registered with `with_front = true` and all category / tag archives — a Production URL change across tours / hotels / transfers that
  is out of proportion to the benefit. Not recommended.
- **Hub instead of base:** a single EN hub page (proposed slug `travel-guide`, title owner-chosen) set as the WordPress posts page,
  plus cluster pillar articles. AR / RU hubs are served through the existing prefixes (`/ar/travel-guide/`, `/ru/travel-guide/`).
- **Collision guard:** Content Studio refuses a post slug that equals an existing page / CPT / reserved slug (cart, checkout, shop,
  transfers, transfer-booking, tours, hotels, packages, …) in the same namespace.
- **Language URL pattern:** EN at root, `/ar/<slug>` and `/ru/<slug>` — the existing thc-i18n pattern; no new multilingual plugin.
  Each language variant is a **separate native post** (v1 §8) with its own localized slug; requests for a variant under the wrong
  language prefix 301 to its own prefixed URL (implemented through DEP-I18N-1, not by editing thc-i18n logic wholesale).

Owner choice still needed: approve R1 and name the hub (default proposal "Travel Guide", `/travel-guide/`).

## 3. CO-5 — SEO metadata / schema ownership (recommendation; owner confirmation required)
**Recommendation CO-5 = "Content Studio owns posts only; everything else unchanged".** Exactly one owner per field:

| Field | Posts (Content Studio scope) | Pages / tours / hotels / transfers / Woo (unchanged) |
|---|---|---|
| `<title>` | Content Studio via `pre_get_document_title` / `document_title_parts` for `is_singular('post')` and the hub only | core + theme filters |
| meta description | Content Studio | none today (category index via `zz-thc-category-index`) |
| canonical | Content Studio (self, or the deliberate canonical) | core singular + `zzz-thtour-container-seo` |
| robots meta | Content Studio (index / noindex per item) | core + Woo + containers |
| Open Graph / Twitter | Content Studio | none |
| JSON-LD | Content Studio: BlogPosting + BreadcrumbList + Person; publisher = **reference** to the site Organization `@id` used by theme `tour-detail-v3` (to be read in Stage 0 of build; never a second Organization definition) | theme `tour-detail-v3` (tours only) |
| hreflang | Content Studio for posts and the hub, **only between published counterparts** — requires DEP-I18N-1 so thc-i18n's blanket hreflang is suppressed for those URLs | thc-i18n (unchanged) |
| sitemap | core `wp-sitemap.xml` stays the owner; Content Studio only filters post inclusion (noindex / unpublished / non-approved excluded) | core |
| breadcrumbs (visible) | template part in a later theme release; until then JSON-LD BreadcrumbList must match the visible path, so visible breadcrumbs come first | theme |

No Rank Math / Yoast. Sitemap hygiene (SEO-H1) and archive canonicals are a separate batch, not Content OS.

## 4. SOURCE / EVIDENCE REGISTRY (owner requirement)
**Tables**
- `thcs_sources`: id · source_type (`web_url` · `document` · `owner_statement` · `first_party_ops` · `first_party_pricing` ·
  `licence_record` · `official_authority`) · reference (URL / document id + version / internal record id) · title · publisher ·
  retrieved_at · verified_at · verified_by (human or agent id) · confidence (`verified` · `corroborated` · `single_source` ·
  `unverified`) · recheck_at · rights_licence (for content / media: owned · licensed (holder, terms, proof ref) · public_domain ·
  unknown) · notes · created_by · content_hash of the captured excerpt.
- `thcs_claims`: id · post_id · fact_group (e.g. `transfer_duration`, `entry_requirements`, `opening_hours`, `price`) · claim_text ·
  value / unit (structured where possible) · time_sensitive (bool) · recheck_at · verification_state (`unsourced` · `sourced` ·
  `verified` · `stale` · `disputed`) · price_provenance (dataset id + version + as_of; only from approved, **live** pricing data) ·
  last_checked_at.
- `thcs_claim_sources`: claim_id ↔ source_id (many-to-many) with the supporting excerpt hash.

**Rules (enforced by the workflow engine)**
1. RESEARCHED requires every factual claim in the draft to be registered and linked to ≥ 1 source; a claim without a source is
   `unsourced` = BLOCK. Claude must **never create a source record it cannot reference** (URL it retrieved, document the owner
   supplied, or an internal record id); an agent-created source stores the retrieval timestamp and excerpt hash.
2. Prices: only `first_party_pricing` from approved live data with `as_of`; pricing r3 is not live → price claims BLOCK until W-RATES.
3. Imported content and every media item need a `rights_licence` of owned / licensed / public_domain (CO-6); `unknown` = BLOCK
   at EDITOR_APPROVED.
4. Freshness: daily (system-cron driven) job marks claims past `recheck_at` as `stale`; a published post with stale claims moves to
   side state `NEEDS_REVALIDATION` in the monitoring queue (it is **not** unpublished or edited automatically); revalidation is a
   normal NORMALIZED → … → EDITOR_APPROVED pass. Default re-check periods by fact_group (e.g. prices 30 d, regulations / entry rules
   90 d, opening hours 180 d, evergreen none) — configurable.
5. Every registry change is in `thcs_audit`.

## 5. Roles and authentication (from D7)
- Stage 1–3 (local / clone): `content_agent` role created by the plugin — read, edit own drafts, `thcs_agent` capability; **no**
  `publish_posts`, `edit_published_posts`, `delete_published_posts`, `unfiltered_html`, `manage_options`, `upload_files`.
  Human approver capability `thcs_approve` granted to administrator.
- Production (later gate only): one dedicated user `claude-content-agent` with an application password (HTTPS only; secret never
  in git, rotatable); created in the Content OS Production window, not before.
- SEC-1 (`upload_files` on subscriber / customer) is a separate security item; Content Studio does not rely on or widen it.

## 6. Dependencies (updated)
| ID | Dependency | Needed for | Note |
|---|---|---|---|
| DEP-I18N-1 | a filter in mu-plugin `thc-i18n` to suppress / replace its hreflang + allow per-URL language canonical for Content Studio posts | Stage 4 (multilingual output) | mu-plugin is in the Step15 manifest scope → separate reviewed change after Transfer PRODUCTION_ACCEPTED |
| DEP-THEME-1 | post breadcrumbs + author box template parts (+ version bump) | Stage 3/4 front-end | next Theme release after the current Theme window |
| DEP-ORG-1 | the exact Organization `@id` emitted by `tour-detail-v3` | Stage 3 schema | read-only lookup |
| DEP-GSC-1 | Search Console property owner + read access | monitoring phase | owner side |
| DEP-STEP15 | plugin under `plugins/travel*` | Production install | declared manifest delta, own window, after Transfer PRODUCTION_ACCEPTED |

## 7. Stage plan (revised)
| Stage | Content | Public output | Gate |
|---|---|---|---|
| **1** | Core engine (below) | **none** | tests + Lane E code review |
| 2 | Rule engine SEO / AEO / GEO checks (no output), link graph + commercial registry (D10 hubs), dedupe tuning | none | tests + Lane E |
| 3 | Front-end output for posts per CO-5 (title / meta / canonical / robots / OG / JSON-LD), hub page support per CO-4 | posts only | after CO-4 / CO-5 confirmation; clone verification of zero change on non-post URLs |
| 4 | Language variants + post hreflang + wrong-prefix redirects | posts only | DEP-I18N-1 reviewed |
| 5 | Scheduling UI, freshness job, monitoring queue | none new | tests |
| 6 | Clone pilot with real owner content (e.g. 40 articles) → review queue | clone only | owner quality review |
| 7 | Production pack → window (after Transfer PRODUCTION_ACCEPTED) | — | Lane E pack review + owner gate |
| 8 | Monitoring / GSC ingestion | — | DEP-GSC-1 |

## 8. STAGE-1 BUILD PACKAGE — Lane G (exact scope)
**Worktree / base:** `D:/travelhub-platform-worktrees/content-os-lane-g`, branch `content-os/lane-g-v1`, base `2574c7dc…`
(LANE-G-BOOTSTRAP-SPEC-v1). **No Production access; local WordPress only.**

**Stage 0 (read-only, first):** report the repository layout — where plugins live (path of `travelhub-*` plugins), the existing test
harness (PHPUnit / WP test suite / runner command), coding standards config, and how existing plugins declare versions. Lane G then
states the exact paths it will write under the rules below and STOPs for controller confirmation before writing code.

**Allowed write scope (only):**
- `<plugins-dir>/travelhub-content-studio/**` (new directory)
- `<tests-dir>/content-studio/**` (new directory, or the plugin's own `tests/` if that is the repo convention)
- `docs/content-os/**` (Lane G design notes, test evidence)
Nothing else: no other plugin, mu-plugin, theme, tooling, Step15 / Phase files, config, CI files outside the new directories.

**Stage-1 functionality:**
1. Plugin bootstrap (namespace `TravelHub\ContentStudio`, prefix `thcs_`), version 0.1.0, activation / deactivation (deactivation
   keeps data; no uninstall deletion in Stage 1).
2. Schema migration (versioned, idempotent, CREATE-only): `thcs_import_items`, `thcs_audit`, `thcs_sources`, `thcs_claims`,
   `thcs_claim_sources`.
3. Roles / capabilities: `content_agent` + `thcs_agent`; `thcs_approve` on administrator; capability matrix test.
4. Workflow engine: states and allowed transitions exactly as v1 §4 + side states incl. `NEEDS_REVALIDATION`; human-only
   EDITOR_APPROVED / SCHEDULED / PUBLISHED; `approved_hash` lock; every transition audited; WP `post_status` stays `draft` until
   approval.
5. Canonical bundle intake: JSON / JSONL manifest + items, Markdown + YAML front matter (server never parses DOCX / CSV);
   schema validation; size / count limits; dry-run (default) and idempotent commit; exact dedupe (content_hash, external_id) and
   near-duplicate detection (SimHash) → `DUPLICATE` candidate.
6. Source / evidence registry API + the RESEARCHED gate rules 1–3 of §4 (freshness job = Stage 5).
7. REST namespace `/travelhub-content/v1` (batches dry-run / commit, queue, item transition, sources / claims) with permission
   callbacks; nonce-protected admin actions.
8. Minimal admin: Content Studio menu → Review Queue (list) + Item view (read-only normalized content, state, audit trail,
   claims / sources) + Approve / Request changes buttons for `thcs_approve` users.
9. **No front-end output of any kind** (no title / meta / schema / hreflang / sitemap / redirect hooks) in Stage 1.

**Tests / evidence required:** unit + integration tests for transitions (allowed and forbidden, incl. agent attempting approve /
publish → denied), approved-hash reset, dedupe (exact + near), bundle validation negatives, registry BLOCK rules, capability matrix,
migration idempotency, REST permission checks, sanitization (`wp_kses_post`, no script / iframe); a test proving zero front-end
output change on a sample page / post / tour. Freeze with commit SHA, tree, file list, test counts → **STOP for Lane E review**.

**Forbidden in Stage 1:** any Production access, credentials, deployment, other lanes' files, schema / meta / hreflang output, media
sideloading from remote URLs, Search Console / analytics calls, and any change to Theme / Public Booking / Transfer candidates.

## 9. Owner decisions
| # | State | Ask |
|---|---|---|
| CO-4 | recommendation ready | Approve R1: keep `/%postname%/`, no global permalink change; EN hub page as posts page (name / slug, default "Travel Guide" `/travel-guide/`); languages `/ar/`, `/ru/` prefixes with separate native posts per language |
| CO-5 | recommendation ready | Approve: Content Studio is the single owner of title / meta / canonical / robots / OG / JSON-LD / hreflang **for posts and the hub only**; core keeps the sitemap; everything else unchanged; no Rank Math / Yoast |
Stage 1 does not depend on CO-4 / CO-5 and can be dispatched once the owner releases Lane G from HOLD.
