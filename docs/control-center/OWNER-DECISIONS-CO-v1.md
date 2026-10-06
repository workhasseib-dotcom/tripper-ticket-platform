# OWNER-DECISIONS-CO-v1 — Content & Search OS owner decisions (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "CONTENT OS — OWNER DECISIONS + DISCOVERY GATE" (chat, received 2026-10-06, before 2026-10-06T11:48:47Z) |
| Baseline | CONTENT-OS-ARCHITECTURE-v1 (sha256 ab4fc97c…) **accepted as the working architecture baseline** |
| Production | No Production write, no plugin installation, no impact on Theme / Public Booking / Transfer candidates |

## Decisions (recorded as given)
| # | State | Decision |
|---|---|---|
| CO-1 | **APPROVED** | Human approval and publishing only in WordPress admin for v1. Claude may ingest, draft, optimize, QA, recommend, schedule proposals and prepare publication packages, but may not self-approve or self-publish. |
| CO-2 | **APPROVED IN PRINCIPLE** | Real named authors / reviewers with roles and short bios. Exact people may stay TBD until the publishing pilot. Do not invent author identities. |
| CO-3 | **APPROVED** | AR and RU require native-speaker review before publishing. |
| CO-4 | **DEFER** | Blog URL base and language URL pattern not chosen until discovery proves the current permalink and multilingual architecture. |
| CO-5 | **DEFER** | SEO metadata / schema ownership not chosen until discovery identifies any existing SEO plugin / system and its current ownership of titles, meta, canonical, schema and sitemap output. The final design must have **exactly one authoritative owner per field**. |
| CO-6 | **APPROVED** | Only owned or properly licensed content may be published. Provenance / rights tracked for imported content. |
| CO-7 | **APPROVED** | Architecture, build and clone pilot may start now. **No Content OS Production installation until Transfer launch is PRODUCTION_ACCEPTED.** |
| CO-8 | **APPROVED** | Create a new isolated **Lane G** for Content OS. Transfer / Theme engineering lanes are not reused for Content OS implementation. |

## Additional architecture requirement — SOURCE / EVIDENCE REGISTRY (for Architecture v2)
Per article, provenance for factual claims, where applicable:
- source URL / document / reference;
- source type;
- retrieval / verification date;
- the factual claim or fact group it supports;
- owner / internal first-party source where applicable;
- confidence / verification state;
- expiry or re-check date for time-sensitive facts;
- commercial price provenance;
- rights / licence provenance for imported content and media.

**Claude must never silently invent a factual source.** Time-sensitive facts must be eligible for freshness / revalidation workflows.

## Controller notes (implementation, not owner text)
- CO-1 maps to the v1 role design: `content_agent` has no `publish_posts`; EDITOR_APPROVED / SCHEDULED / PUBLISHED are human-only
  transitions. "Schedule proposals" = a proposed date stored on the item; only a human sets WP `future`.
- CO-7 + Step15: the plugin sits under `plugins/travel*` (Step15 manifest scope) — Production install is a later, separately gated
  change with a declared manifest delta, after Transfer PRODUCTION_ACCEPTED.
- CO-8 + least privilege: Lane G gets the WordPress platform repository (new worktree / branch) and a local or clone environment
  only — **no SSH agent identity, no Production credentials**. Production reads go only through an authorized read-only lane.

Open Content OS owner questions: **CO-4, CO-5 (deferred to discovery)**.
