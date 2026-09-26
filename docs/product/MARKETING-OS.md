# Marketing OS

Marketing is a first-class revenue domain. Its job is to produce **profitable bookings**
and **learning**, not posts. The unit of truth is the chain:

```
Market → Segment → Persona → Product → Funnel Stage → Offer → Campaign → Channel
→ Creative → Lead → Opportunity → Booking → Revenue → Margin → Attribution
```

## 1. Capability map and phasing

| # | Capability | MVP | Notes |
|---|---|---|---|
| 1 | Market Intelligence | 1 (data model + manual entry) | Markets, groups, seasons, affinities, learnings |
| 2 | Strategy Engine | 1 | Strategy brief with approval, required before campaign activation |
| 3 | Audience / Persona Engine | 1 | Personas as data with attributes and market fit |
| 4 | Campaign Management | 1 | Lifecycle, channel mix, budget, approvals, manual spend |
| 5 | Content & Creative Studio | 1 (library + factory workflow) | Structured creative metadata, versions, approvals |
| 6 | Paid Media Tracking | 1 (manual spend) → 3 (API import) | |
| 7 | Landing Pages | 2 | MVP 1 uses tracked links to existing pages/forms |
| 8 | Lead Capture | 1 | Web form endpoint + manual entry + WhatsApp/phone logging |
| 9 | Attribution | 1 (foundation) → 3 (advanced) | See ATTRIBUTION-MODEL |
| 10 | Lifecycle Marketing | 2 | Needs consent + email/WhatsApp adapters |
| 11 | Affiliate / Influencer | 2 | Tracking links/promo codes exist in MVP 1 |
| 12 | Referral Engine | 2 | |
| 13 | B2B Outreach | 1 (partner CRM sequences manual) → 2 | |
| 14 | Experimentation / A-B | 1 (record variants + hypothesis) → 3 | |
| 15 | Offer Strategy | 1 | `marketing_offer` records with approval; never carry a price (distinct from supplier offers) |
| 16 | Competitor Intelligence | 3 | |
| 17 | Growth Analytics | 1 (core KPIs) → 3 | |
| 18 | AI Growth Assistant | 3 | Advisory only (AI-GOVERNANCE) |

## 2. Markets as data

A `market` is a record (Germany, UK, Saudi Arabia, Kuwait, UAE, Egypt …). Regions
(Europe, GCC, CIS, MENA) are `market_group`s with **many-to-many** membership (Saudi
Arabia can sit in both GCC and MENA). No market is hard-coded in application logic.

Each market may define: languages, currencies, source channels (with priority),
seasonality windows, personas (with fit score), preferred destinations and product
affinities (with evidence), average lead value (money), commercial restrictions (e.g.
hotel/market rate restrictions) and accumulated creative learnings.

## 3. Personas as data

Seeded examples: FAMILY, COUPLE, CULTURE_EXPLORER, DIVER, LUXURY_TRAVELLER,
BUDGET_TRAVELLER, REPEAT_TRAVELLER, CORPORATE, MICE, B2B_PARTNER. These are rows, not an
enum (DEC-006). A persona carries attributes (interests, destinations, products,
behaviors), market fit scores, and is referenced by strategy briefs, creatives and leads.
Customer-level signals (previous bookings, campaign interactions, funnel stage) are
**derived** from CRM/attribution data, never typed in twice.

## 4. Strategy brief (gate before activation)

Fields: market, segment (optional), persona, destination, product, objective, funnel
stage, value proposition, primary angle, offer, channel mix, budget, target CAC, target
ROAS, margin floor, start/end dates, owner, approval status.

Objectives: `AWARENESS`, `TRAFFIC`, `LEADS`, `QUALIFIED_LEADS`, `BOOKINGS`,
`RETARGETING`, `RETENTION`, `REPEAT_BOOKING`, `B2B_ACQUISITION` (reference data).

States and revision rules: STATE-MACHINES §7. Editing an approved brief creates a new
revision (`brief_key`, `revision_no`) requiring re-approval; campaigns reference a specific
approved revision. Channel mix is stored in `strategy_brief_channel`.

**Invariant:** a campaign cannot move to `ACTIVE` unless its strategy brief is `APPROVED`
and its budget is approved (DB check + domain rule + test).

## 5. Campaign lifecycle

```
DRAFT → PENDING_APPROVAL → APPROVED → ACTIVE ⇄ PAUSED → COMPLETED → REVIEWED
                    └→ REJECTED                 └→ CANCELLED
```

`REVIEWED` requires a post-campaign learning note (feeds `market_learning`).

## 6. Creative intelligence

Every creative asset has: hook, angle, persona, market, destination, product, format,
language, CTA, campaign, variant, creator, status. Hooks and angles are taxonomies (tables)
so they can be analysed. Formats: IMAGE, CAROUSEL, REEL, STORY, VIDEO, UGC, LANDING_PAGE,
EMAIL, WHATSAPP, BLOG, SEO_PAGE, B2B_ASSET.

Performance is attributed back to the creative through tracking links/promo codes →
touchpoints → leads → bookings. This enables the questions:

| Question | Computation (read model) |
|---|---|
| Which hooks produce bookings? | bookings & margin grouped by `creative_asset.hook_id` via attribution |
| Which creative style creates qualified leads? | qualified-lead rate by angle × format |
| Which market prefers price vs experience? | booking rate by market × angle |
| When is creative fatigue occurring? | rolling CTR/lead-rate decline per creative vs its own baseline over impressions/time (requires spend/impression import — MVP 3 for automated; MVP 1 manual) |
| Which campaign creates the highest contribution margin? | marketing contribution per campaign (ATTRIBUTION-MODEL §5) |

## 7. Content factory

```
IDEA → STRATEGY_APPROVED → BRIEF → SCRIPT → ASSET_REQUEST → PRODUCTION → REVIEW
→ APPROVED → SCHEDULED → PUBLISHED → PERFORMANCE_REVIEW → LEARNING
```

Backward transitions allowed: `REVIEW → PRODUCTION` (changes requested),
`SCHEDULED → APPROVED` (unscheduled). `APPROVED` requires a passing **brand check**
(logo usage from `brand/` only, approved tokens, language reviewed, claims contain no
invented prices). Supports content calendar, asset library, versions, language variants,
campaign links.

`PUBLISHED` in MVP 1 is a manual confirmation with the live URL/post ID; automated
publishing arrives with channel adapters (MVP 2/3) and still requires approval.

## 8. Executive marketing KPIs

Primary: qualified leads, CPQL, bookings, revenue, gross margin, CAC, ROAS, MER,
marketing contribution, repeat rate. Secondary (diagnostic only, never executive):
impressions, clicks, CTR, followers, engagement.
