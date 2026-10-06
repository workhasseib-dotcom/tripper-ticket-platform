# CONTENT-OS-STAGE1-PLAN-RECORD-v1 — Lane G Stage-1 build plan recorded with owner dispositions (implementation NOT released)

| | |
|---|---|
| Authority | OWNER — "CONTENT OS STAGE-1 BUILD PLAN — OWNER REVIEW" (chat, received 2026-10-06, before 2026-10-06T12:59:52Z) |
| Plan | `docs/content-os/CONTENT-OS-STAGE1-BUILD-PLAN-v1.md` in the Lane G worktree (`D:/travelhub-platform-worktrees/content-os-lane-g`, branch `content-os/lane-g-v1`) · **sha256 4ed7deb91149d24eb37240ca52111780605796cb76ca6f4722a0b297d8f8b812** |
| Evidence state | owner-relayed; consistent with Lane G session session_01QReNkaWNueVx8kUwp3obUX (summary: plan drafted, D1–D6 open, no code). Plan file not readable from the controller; no dashboard event yet — Lane G authorized to post exactly one (step STAGE1-BUILD-PLAN, status PLAN_REVIEWED) |
| Status | **PLAN_REVIEWED — RECORDED; implementation NOT released** |
| Safety | code written 0 · Production access 0 · Production writes 0 |

## Owner dispositions (recorded as given)
| # | Topic | Disposition |
|---|---|---|
| D1 | Database migrations | **APPROVED WITH PLATFORM GATE.** Lane G may design and locally test Stage-1 table definitions. Migration IDs, table ownership and activation / install migration registration must go through the canonical **travelhub-contracts** ownership path before the real plugin install path is complete. Until then: local schema / unit tests allowed; real / Production activation migration NOT complete; Lane G must not edit travelhub-contracts (out of scope). Separate contracts dependency / gate. |
| D2 | Table names | **APPROVED:** tables `travelhub_content_*`; `thcs_*` for capabilities, post meta and internal identifiers. |
| D3 | content_agent role ownership | **REJECTED** (Content Studio must not create the role). Lane G defines the exact required `thcs_*` capabilities, enforces them in the plugin, and uses local fixture / mocked role provisioning for tests only. The canonical `content_agent` role is created / registered by the **access-control owner** through a separate reviewed successor. |
| D4 | Source verification | **APPROVED:** only a human may mark a source / evidence item VERIFIED. Claude / content_agent may submit sources, attach provenance, request verification and flag stale sources — never self-verify. |
| D5 | Scheduling | **APPROVED:** in Stage 1 SCHEDULED = a planned publication date only; no automatic WordPress publishing; a human publisher remains required. |
| D6 | Prices | **APPROVED FOR STAGE 1:** any commercial price amount blocks QA_PASS. Later phases may allow prices only through an approved live pricing / provenance source. |

## SEO repository finding
Lane G found `travelhub-seo` code in the repository. **Not inferred as active on Production**: CONTENT-OS-DISCOVERY-v1 proved live
Production has no active SEO-plugin output for blog metadata. Recorded as a **future integration / conflict check for CO-5** (before
Stage 3 front-end output: confirm travelhub-seo is not deployed, or define its boundary so exactly one emitter exists per field).

## Platform dependencies (unresolved; outside Lane G scope)
| ID | Dependency | Owner | Gate |
|---|---|---|---|
| **DEP-CONTRACTS-CS1** | Register Content Studio migration IDs + table ownership (`travelhub_content_*`) and the activation / install migration registration in **travelhub-contracts** | the travelhub-contracts owner (core-contracts registry; 1.0.7 currently sits in the PB107 chain, untagged) | separate reviewed contracts successor **after** core-contracts 1.0.7 is settled, so registry versions do not collide with the Public Booking chain; Lane E review; required before Content Studio's real install path is complete; never on the launch critical path |
| **DEP-ACCESS-CS1** | Create / register the canonical `content_agent` role with exactly the `thcs_*` capabilities Lane G specifies (no publish_posts, edit/delete_published_posts, unfiltered_html, manage_options, plugin / theme capabilities) | the platform access-control owner (component that defines the existing `travelhub_*` roles — to be identified read-only) | separate reviewed successor; required before the Content OS Production gate; Lane E review |
| DEP-SEO-CS1 | travelhub-seo boundary vs CO-5 (above) | controller + Lane G (read-only) | before Stage 3 |

## Stage-1A recommendation (pending owner authorization — not dispatched)
Implementation **can begin safely** in a restricted **Stage-1A** scope that does not depend on DEP-CONTRACTS-CS1 / DEP-ACCESS-CS1:
- **Allowed writes only:** `travelhub-content-studio/**` (new plugin directory), Content Studio tests (the plugin's own test dir or
  the repo's test path for this plugin only), `docs/content-os/**`. Nothing in travelhub-contracts, access-control / role code, other
  plugins, mu-plugins, theme, Step15 tooling, CI / config outside the new directories.
- **Schema:** `travelhub_content_*` table definitions + a local test installer used by the test bootstrap only; the real activation
  path is **fail-closed** (no table creation, no platform migration registration; an admin notice "platform registration pending")
  until DEP-CONTRACTS-CS1 lands.
- **Roles:** no role creation in plugin code; capabilities `thcs_*` enforced; tests provision a fixture role.
- **Rules:** D4 human-only VERIFIED; D5 no auto-publish; D6 any price amount blocks QA_PASS; no front-end output.
- Exit: tests green → freeze → Lane E review. No Production.
