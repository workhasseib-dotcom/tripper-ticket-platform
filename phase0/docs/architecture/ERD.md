# Entity-Relationship Model (logical)

Status: **PROPOSED — pending Architecture Gate.** Column lists are the contract for MVP 1;
physical DDL is produced as migrations in Phase 1+. State machines for every status column
are specified in [STATE-MACHINES.md](STATE-MACHINES.md).

## 0. Global conventions (apply to every table unless listed as an exception)

1. `id uuid pk` (UUIDv7); `created_at`, `created_by`, `updated_at`, `updated_by`,
   `version int` on mutable records.
2. **Tenant scope.** Every table in §1–§13 — **including child, join and history
   tables** — has `business_entity_id uuid NOT NULL → business_entity`, shown as `be_id`.
   Where a column list below does not print it, it is still required. Entity RLS policy
   applies to all of them (ARCHITECTURE §5).
   **Global (non-tenant) exceptions — the complete list:** `business_entity`, `user`
   (global, but RLS-visible only to itself and to users sharing an ACTIVE/SUSPENDED
   membership in the current entity), the **credential tables** `user_credential`,
   `user_mfa`, `auth_token`, `login_attempt`, `rate_limit_bucket` (no grants to any
   runtime role; reachable only through `tt_auth` definer functions),
   `role`, `permission`, `role_permission`, reference tables in §2 marked *global*, and
   the job-queue schema (`pgboss.*`, accessible to `tt_worker` only; each job payload
   carries its entity, taken from the outbox or scheduler row, never from a caller).
   **Dual-policy tables:** `session` and `membership` carry `business_entity_id NOT NULL`.
   SELECT policy: `user_id = app.user_id OR business_entity_id = app.business_entity_id`;
   INSERT/UPDATE/DELETE policy: `business_entity_id = app.business_entity_id` only (so an
   entity ADMIN can invite/suspend/revoke and revoke sessions in their entity, and nobody
   can insert a membership into another entity). Before an entity is chosen they are read
   only through SECURITY DEFINER `resolve_session(token_hash)` and
   `list_memberships(token_hash)` (ARCHITECTURE §5).
   **Nullable-entity table:** `audit_event.business_entity_id` is NULL only for pre-entity
   events (e.g. failed logins); they are written only through SECURITY DEFINER
   `write_pre_entity_audit(...)` and read only via `tt_reporting` with the explicit clause
   `business_entity_id IS NULL AND current_setting('app.platform_audit', true) = 'on'`, set only
   for users holding `audit.log.view` in every entity (OWNER); never through `tt_app`.
   **Session writes:** login creates the first session via SECURITY DEFINER
   `create_session(user_id, entity_id, new_token_hash, …)` after credential/MFA
   verification; entity switch = rotation via `switch_entity(old_token_hash, entity_id,
   new_token_hash)` which revokes the old row and inserts the new one. Both check that the
   user, the membership and the business entity are ACTIVE. `revoke_my_sessions()` revokes
   all own sessions across entities. Admin session lists use a view without `token_hash`/`ip_hash`.
3. **Same-tenant FKs.** Every tenant parent has `UNIQUE (id, be_id)`; every tenant→tenant
   FK is composite: `(parent_id, be_id) → parent(id, be_id)`. A row can therefore never
   reference a row of another business entity, even though FK checks bypass RLS.
4. **Money** = `<name>_minor bigint` + `<name>_currency char(3) → currency` (CHECK
   `^[A-Z]{3}$`; actor columns such as `recorded_by`/`posted_by`/`approved_by` reference
   `user`). Rates and
   percentages in basis points (`_bp int`). Money inside JSONB uses the shape
   `{"minor": "<integer string>", "currency": "EUR"}` validated by Zod.
5. **Status** = `text` + `CHECK` of allowed values; every transition writes a row in the
   generic `status_history` table (§1) and an `audit_event`.
6. **PII class** annotations: `[C]` confidential, `[R]` restricted (application-level
   envelope encryption; SECURITY-MODEL §3).
7. Arrays are not used for references that need FKs; join tables are used instead.

## 1. Platform & identity

```
business_entity (id, code, legal_name, country_code, default_currency, timezone, status)
user            (id, email citext unique [C] (stored lower-case: CHECK email = lower(email)), display_name, status, mfa_enabled,
                 last_login_at, locked_at null, locked_by null, lock_reason null)
                 -- LOCKED is a deliberate security action (STATE-MACHINES), never a timer
                 --   triggered by failed logins; locking revokes all live sessions
user_credential (user_id → user, password_hash argon2id, password_changed_at)
user_mfa        (user_id → user, totp_secret_encrypted, recovery_codes_hashed[])
auth_token      (id, user_id → user, purpose reset|invite|mfa_reset|email_verify,
                 token_hash, expires_at, used_at null, created_by)
login_attempt   (id, email_hmac, ip_hmac, succeeded bool, occurred_at)  -- keyed HMAC
rate_limit_bucket (key pk, tokens int, refilled_at)
session         (id, token_hash, user_id, business_entity_id, created_at, expires_at,
                 idle_expires_at, last_seen_at, ip_hmac, user_agent_hmac, revoked_at,
                 mfa_verified_at null, reauth_at null)
                 -- rows created only by create_session / switch_entity (tt_auth);
                 --   tt_app: column SELECT without hashes, UPDATE(revoked_at) NULL→time only
membership      (id, user_id → user, be_id, status)          -- UNIQUE(user_id, be_id)
                 -- status machine: INVITED → ACTIVE ⇄ SUSPENDED → REVOKED (terminal);
                 --   user/entity immutable; created INVITED via invite_member (definer);
                 --   tt_app: UPDATE(status) only
role            (id, code, name, is_system, is_commercial_authority bool)
permission      (code pk, description, ai_allowed bool default false)
role_permission (role_id → role, permission_code → permission, scope own|team|all,
                 access read|write)       -- read = view only; write implies read
membership_role (be_id, membership_id, role_id → role, granted_by, approved_by null)
                 -- FK (membership_id, be_id) → membership(id, be_id)
team            (id, be_id, name)
team_member     (be_id, team_id, membership_id)  -- FKs (team_id, be_id), (membership_id, be_id)
status_history  (id, be_id, subject_type, subject_id, from_status, to_status,
                 actor_user_id null, actor_type user|system|ai, reason_code,
                 reason_note_enc bytea null, occurred_at)   -- no plaintext free text
audit_event     (id, be_id null, actor_user_id, actor_type, action, resource_type,
                 resource_id, before jsonb redacted, after jsonb redacted, request_id,
                 ip_hmac, occurred_at)                          -- append-only
                 -- actor_user_id = session user (trigger); app-written actions must match
                 --   app.<module>.<verb> ([a-z_]); every other name is reserved for the
                 --   fixed list of database-emitted events (trigger depth ≥ 2)
                 -- before/after = field names
                 --   + non-PII values only (SECURITY-MODEL §5); TRUNCATE blocked
outbox_event    (id, be_id, event_type, event_version, payload jsonb, occurred_at,
                 published_at null, attempts)
idempotency_key (key, be_id, request_hash, response jsonb, created_at)
approval_policy (id, be_id, policy_type margin_floor|offer_four_eyes|refund|
                 campaign_budget_envelope, scope_type entity|market|product|
                 partner|campaign, scope_ref text null (uuid of market/partner/campaign,
                 or product_category code), floor_bp null, threshold_minor null,
                 threshold_currency null, valid_from, valid_to null, status
                 DRAFT|ACTIVE|RETIRED, created_by, approved_by)
                 -- DRAFT by policy.approval.propose; activation by policy.approval.manage
                 -- (OWNER, re-auth, audited).
                 -- No adjustment or payout policy types: manual adjustments/reversals,
                 --   payouts and settlements always need four-eyes.
                 -- Fail-closed defaults when no ACTIVE policy: STATE-MACHINES §8.
```

## 2. Reference data (tables, not enums)

```
currency        (code char(3) pk, minor_unit smallint, name)              -- global
country         (code char(2) pk, name)                                   -- global
language        (code pk, name, direction ltr|rtl)                        -- global
partner_type    (code pk, name)                                           -- global, seeded
revenue_model   (code pk, name)                                           -- global, seeded
board_basis     (code pk, name)                                           -- global
product_category (code pk, name)   -- global, fixed: hotel, package, transfer, activity,
                                   --   mice, service
channel         (id, be_id, code, name, kind paid|owned|earned|partner, status)
public_form     (id, be_id, form_key UNIQUE GLOBALLY, name, allowed_origins text[],
                 default_market_id null, default_channel_id null, status)
lead_sla_policy (id, be_id, market_id null, channel_id null, first_response_minutes)
destination     (id, be_id, name, country_code, parent_id → destination)
lost_reason     (id, be_id, code, name)
```

## 3. Marketing OS

```
market          (id, be_id, code, name, primary_language_code, commercial_restrictions,
                 average_lead_value_minor, average_lead_value_currency, status)
market_currency (market_id, currency_code)
market_group    (id, be_id, code, name)                          -- EUROPE, GCC, CIS, MENA
market_group_member (market_group_id, market_id)                 -- many-to-many
market_language (market_id, language_code)
market_channel  (market_id, channel_id, priority)
market_season   (id, market_id, name, starts_on, ends_on, demand_level, notes)
market_destination_affinity (market_id, destination_id, score, evidence)
market_product_affinity     (market_id, product_category, score, evidence)
market_learning (id, market_id, learning, source_type, source_id, created_by)
segment         (id, be_id, market_id null, name, definition jsonb)
persona         (id, be_id, key, name, description, status)      -- FAMILY, DIVER … as data
persona_attribute (persona_id, kind interest|destination|product|behavior, value)
persona_market  (persona_id, market_id, fit_score)
marketing_offer (id, be_id, name, offer_type, description, valid_from, valid_to, terms,
                 status, approved_by, approved_at)     -- never stores a price
strategy_brief  (id, be_id, brief_key uuid, revision_no int, revision_of null,
                 market_id, segment_id null, persona_id, destination_id null,
                 product_category, objective, funnel_stage, value_proposition,
                 primary_angle, marketing_offer_id null,
                 budget_minor, budget_currency, target_cac_minor, target_cac_currency,
                 target_roas_bp, margin_floor_bp, starts_on, ends_on, owner_user_id,
                 status, approved_by, approved_at)       -- UNIQUE(brief_key, revision_no)
strategy_brief_channel (strategy_brief_id, channel_id, planned_share_bp)
experiment      (id, be_id, campaign_id, hypothesis, metric, status, result_summary)
experiment_variant (id, experiment_id, label, creative_asset_id null)
```

## 4. Campaigns

```
campaign        (id, be_id, code, name, strategy_brief_id → strategy_brief NOT NULL
                 (must reference an APPROVED revision to activate), objective, status,
                 owner_user_id, starts_on, ends_on,
                 budget_minor, budget_currency, budget_status PENDING|APPROVED|REJECTED,
                 budget_approved_by, budget_approved_at)
campaign_channel(campaign_id, channel_id, planned_budget_minor, planned_budget_currency)
campaign_approval (id, campaign_id, step strategy|budget|launch, decided_by, decision,
                 reason, decided_at)
spend_entry     (id, be_id, campaign_id, channel_id, spend_date, amount_minor,
                 amount_currency, source manual|import, import_batch_id null,
                 external_ref, entered_by)
spend_import_batch (id, be_id, file_id, row_count, status VALIDATED|APPLIED|REJECTED,
                 imported_by, applied_at)
```

## 5. Content & creative

```
content_item    (id, be_id, title, status, campaign_id null, strategy_brief_id null,
                 owner_user_id, due_on, publish_at null, published_url null)
creative_asset  (id, be_id, content_item_id null, hook_id, angle_id, persona_id,
                 market_id, destination_id, product_category, format, language_code,
                 cta, campaign_id, variant_label, creator_user_id, status)
creative_version(id, be_id, creative_asset_id, version_no, file_id → file_object,
                 copy_text, change_note, created_by)
creative_hook   (id, be_id, text, category)
creative_angle  (id, be_id, name, description)                   -- price | experience …
brand_check     (id, be_id, creative_version_id, checklist jsonb, result pass|fail,
                 checked_by)
content_calendar_slot (id, be_id, channel_id, content_item_id, scheduled_at)
```

## 6. Attribution

```
visitor         (id, be_id, anonymous_key_hash, first_seen_at, consent_state)
                 -- created only when analytics consent is given
web_session     (id, be_id, visitor_id null, started_at, landing_page, referrer_host,
                 utm_source, utm_medium, utm_campaign, utm_content, utm_term,
                 click_id_type, click_id_hash)
tracking_link   (id, be_id, code UNIQUE GLOBALLY, target_url (allow-listed domain),
                 campaign_id, creative_asset_id null, channel_id, partner_id null,
                 created_by, status)
promo_code      (id, be_id, code UNIQUE GLOBALLY, kind promo|referral|affiliate,
                 partner_id null, campaign_id null, valid_from, valid_to, status)
touchpoint      (id, be_id, visitor_id null, web_session_id null, lead_id null,
                 occurred_at, touch_type click|visit|form|call|whatsapp|email|referral|
                 offline, campaign_id null, creative_asset_id null, channel_id null,
                 tracking_link_id null, promo_code_id null, landing_page, is_direct bool)
lead_attribution(lead_id pk, be_id, status ATTRIBUTED|UNATTRIBUTED|SOURCE_PENDING,
                 first_touchpoint_id null, last_touchpoint_id null, resolved_at,
                 resolved_by)                          -- owned by attribution module
attribution_record (id, be_id, lead_id, model first_touch|last_touch|assisted,
                 touchpoint_id, weight_bp null, computed_at)     -- immutable snapshot
```

`crm.lead` stores **no** source columns; the lead's source is read from
`lead_attribution` (DOMAIN-OWNERSHIP §3.3).

## 7. CRM & sales

```
customer        (id, be_id, kind person|company, display_name [C], primary_market_id,
                 residence_country, nationality, language_code, status)
contact         (id, be_id, customer_id null, partner_id null, hotel_id null,
                 full_name [C], email [C], phone_e164 [C], whatsapp_e164 [C], role_title)
                 -- owned by crm for all subjects (DOMAIN-OWNERSHIP §3.5)
contact_consent (id, be_id, contact_id, purpose marketing_email|marketing_whatsapp|
                 analytics|transactional, granted bool, source, captured_at,
                 withdrawn_at null)
lead            (id, be_id, ref, customer_id null, contact_id, market_id,
                 persona_id null, interest, status, qualified_at, disqualify_reason,
                 owner_user_id, duplicate_of null)
opportunity     (id, be_id, ref, lead_id null, customer_id, partner_id null, title,
                 stage, expected_value_minor, expected_value_currency, expected_close_on,
                 lost_reason_id null, owner_user_id)
inquiry         (id, be_id, opportunity_id, kind → product_category (not `service`),
                 details jsonb, status)          -- hotel inquiries are realized as hotel_request
task            (id, be_id, subject_type, subject_id, title, due_at, assignee_user_id,
                 status, priority)
follow_up       (id, be_id, subject_type, subject_id, due_at, channel, purpose,
                 assignee_user_id, status, outcome, next_follow_up_id null)
conversation    (id, be_id, subject_type, subject_id, channel, direction, summary [C],
                 occurred_at, author_user_id, external_ref)
```

## 8. Partners

```
partner         (id, be_id, legal_name, trade_name, country_code, website, lifecycle,
                 owner_user_id, tier)
partner_role    (partner_id, partner_type_code)                   -- many-to-many
partner_agreement (id, be_id, partner_id, revenue_model_code, terms jsonb (validated),
                 valid_from, valid_to, status, proposed_by, reviewed_by, approved_by,
                 document_file_id null, supersedes_id null)
partner_meeting (id, be_id, partner_id, occurred_at, attendees, notes, next_step)
```

## 9. Hotels & contracting

```
hotel           (id, be_id, name, destination_id, address, geo, star_rating, chain,
                 timezone, partner_id null,
                 derived_status CONTRACTED|ON_REQUEST|STOP_SALE,
                 override_status null SUSPENDED|ON_REQUEST, override_reason,
                 override_by, override_at, override_until null)
                 -- effective status precedence: STATE-MACHINES §3
hotel_room_type (id, be_id, hotel_id, code, name, max_adults, max_children, max_occupancy)
hotel_board     (be_id, hotel_id, board_code)
hotel_market    (be_id, hotel_id, market_id, allowed bool, notes)  -- hotel-level restriction
hotel_note      (id, be_id, hotel_id, kind commercial|operational, body, author)
contract        (id, be_id, hotel_id, ref, lifecycle, valid_from, valid_to,
                 currency, rate_type net|commissionable, commission_bp null,
                 payment_terms, cancellation_policy jsonb, signed_file_id null,
                 entered_by, reviewed_by, approved_by, terminated_reason null)
contract_market (be_id, contract_id, market_id)      -- markets the contract rates apply to
contract_rate   (id, be_id, contract_id, room_type_id, board_code, season_from,
                 season_to, occupancy_code (e.g. SGL|DBL|TPL|CHD1…), pricing_basis
                 per_room_night|per_person_night, rate_minor, rate_currency, min_stay,
                 release_days, supplements jsonb, status)
                 -- EXCLUDE USING gist (contract_id, room_type_id, board_code,
                 --   occupancy_code, daterange(season_from, season_to, '[]') WITH &&)
                 --   WHERE status = 'ACTIVE'
allotment       (id, be_id, contract_id, room_type_id, date_from, date_to, rooms,
                 release_days)
allotment_usage (id, be_id, allotment_id, booking_line_id, stay_date, rooms,
                 released_at null)   -- created when a contract-sourced booking_line
                                     -- becomes CONFIRMED; released when it is CANCELLED
stop_sale       (id, be_id, hotel_id, room_type_id null, date_from, date_to, reason,
                 source, entered_by)                 -- sole source of date-bounded stops
```

CONTRACT_CHECK market rule: a hotel is eligible for a request's market when
`hotel_market.allowed` is not false **and**, for contract-rate quoting, the market is in
`contract_market`. `market.commercial_restrictions` is descriptive text only.

## 10. RFQ & offer verification

```
hotel_request   (id, be_id, ref, opportunity_id, inquiry_id null, customer_id, market_id,
                 nationality, residence_country, check_in date, check_out date,
                 room_type_requested, board_code, special_requirements,
                 group_type FIT|GROUP, budget_minor null, budget_currency null,
                 response_deadline, request_status, owner_user_id)
hotel_request_room (id, be_id, hotel_request_id, room_no, adults, children,
                 child_ages_enc bytea [R])  -- envelope-encrypted JSON array of ages;
                                            -- count must equal children (app-validated)
hotel_request_line (id, be_id, hotel_request_id, hotel_id, status, skip_reason null,
                 contract_check jsonb, sent_at, sent_via, response_due_at)
supplier_offer  (id, be_id, hotel_request_line_id,
                 source manual|email|whatsapp|phone|pdf|contract|ai_parsed,
                 contract_id null, raw_document_file_id null, room_description,
                 board_code, rate_type net|commissionable, commission_bp null,
                 collection_mode collected_by_us|pay_at_hotel,
                 -- CHECK (collection_mode = 'collected_by_us' OR rate_type = 'commissionable')
                 total_cost_minor, total_cost_currency, tax_included bool,
                 tax_minor, supplements jsonb, cancellation jsonb, release_days,
                 payment_deadline, expires_at, status, four_eyes_required bool,
                 entered_by, verified_by, verified_at, verification_note,
                 supersedes_id null, locked_at null, ai_run_id null)
supplier_offer_rate_basis (be_id, supplier_offer_id, contract_rate_id)  -- source=contract
offer_field_provenance (be_id, supplier_offer_id, field, source ai|human, ai_value,
                 human_value, confirmed_by)
```

## 11. Quotes, bookings, fulfilment

```
quote           (id, be_id, ref, opportunity_id, hotel_request_id null, customer_id,
                 status, valid_until, sell_currency (immutable once the quote is
                 ACCEPTED; booking.sell_currency immutable — trigger), accepted_option_id null,
                 approved_by, approved_at, supersedes_id null)
                 -- trigger: accepted_option_id belongs to this quote; set on SENT → ACCEPTED
quote_option    (id, be_id, quote_id, label, total_sell_minor, total_cost_in_sell_minor,
                 margin_minor, margin_floor_bp_applied, floor_exception_approved_by null,
                 floor_exception_approved_at null, collected_total_minor,
                 pay_at_hotel_total_minor)
                 -- total_sell = collected_total + pay_at_hotel_total (all lines)
                 -- UNIQUE (quote_id, label); all amounts in quote.sell_currency;
                 -- each option is one alternative the client may accept
quote_line      (id, be_id, quote_id, quote_option_id, kind hotel|service|fee,
                 supplier_offer_id null, partner_agreement_id null, description,
                 cost_minor, cost_currency, sell_minor, sell_currency, fx_snapshot_id null,
                 cost_in_sell_minor, margin_bp, cancellation_terms jsonb null,
                 -- required for service/fee lines (hotel lines use the offer's terms)
                 collection_mode collected_by_us|pay_at_hotel)
                 -- FKs (quote_option_id, be_id), (quote_id, be_id); option belongs to quote
                 -- CHECK (kind <> 'hotel' OR supplier_offer_id IS NOT NULL)
                 -- CHECK (kind <> 'fee' OR partner_agreement_id IS NOT NULL)
                 -- trigger: fee lines only from an agreement whose revenue model is
                 --   CORPORATE_SERVICE_FEE (customer-facing fees). CONTRACTING_REVENUE and
                 --   DISTRIBUTION_REVENUE are billed to hotels/partners by FINANCE (MVP 2),
                 --   never as customer quote lines
                 -- CHECK (cost_currency = sell_currency OR fx_snapshot_id IS NOT NULL)
                 -- CHECK (kind = 'hotel' OR collection_mode = 'collected_by_us')
                 -- trigger: fx pair = (cost_currency → sell_currency); sell_currency =
                 --   quote.sell_currency; offer belongs to a line of quote.hotel_request_id;
                 --   collection_mode = offer.collection_mode; for commissionable offers
                 --   sell = cost converted (no markup)
                 -- cost_* and fx snapshotted from the VERIFIED offer at quote approval
booking         (id, be_id, ref, quote_id, quote_option_id NOT NULL, customer_id,
                 partner_id null, lead_id null, status, cancel_reason null,
                 attribution_snapshot jsonb, credit_terms_id null,
                 credit_requested_by null, credit_approved_by null, credit_approved_at null)
                 -- FK (quote_option_id, be_id) and = quote.accepted_option_id
credit_terms    (id, be_id, counterparty_type customer|partner, counterparty_id,
                 limit_minor, limit_currency, payment_days, status DRAFT|ACTIVE|RETIRED,
                 requested_by, approved_by)            -- approver ≠ requester
booking_line    (id, be_id, booking_id, quote_line_id, kind, hotel_id null,
                 supplier_offer_id null, contract_id null, partner_agreement_id null,
                 revenue_model_code CHECK IN (NET_RATE_MARKUP, BOOKING_COMMISSION,
                 SERVICE_MARGIN, CORPORATE_SERVICE_FEE, CONTRACTING_REVENUE,
                 DISTRIBUTION_REVENUE), supplier_confirmation_ref, check_in, check_out,
                 cost_minor, cost_currency, sell_minor, sell_currency,
                 fx_snapshot_id null, commission_bp null,
                 collection_mode collected_by_us|pay_at_hotel, status,
                 cancellation_charge_minor null,          -- sell currency, 0..sell_minor
                 supplier_cancellation_charge_minor null, -- cost currency, 0..cost_minor
                 cancellation_set_by null)
                 -- cost/sell/fx/collection_mode copied from quote_line; hotel_id,
                 --   contract_id, commission_bp copied from the locked supplier_offer
                 -- trigger: quote_line_id belongs to booking.quote_option_id
                 -- CHECK (status <> 'CANCELLED' OR both charges NOT NULL); set by a human
                 --   (offer's terms, or quote-line terms for service/fee lines; audited);
                 --   0 on DECLINED → CANCELLED
                 -- trigger (commissionable lines): computes cancellation_charge_minor =
                 --   supplier_cancellation_charge_minor converted at the line's fx_snapshot
                 -- CHECK (collection_mode = 'collected_by_us'
                 --        OR revenue_model_code = 'BOOKING_COMMISSION')
booking_guest   (id, be_id, booking_id, full_name [R], is_child, age_at_travel [R])
voucher         (id, be_id, booking_id, file_id, issued_at, issued_by)
```

## 12. Finance (foundation in MVP 1, full in MVP 2)

```
fx_snapshot     (id, be_id, base_currency, quote_currency, rate_numerator bigint,
                 rate_denominator bigint, as_of, source, entered_by)   -- tenant-scoped
financial_period(id, be_id, period_month, status OPEN|CLOSED, closed_by, closed_at)
financial_entry (id, be_id, booking_id null, booking_line_id null, payment_record_id null,
                 entry_type gross_revenue|supplier_cost|commission_receivable|
                 partner_payable|affiliate_payable|refund|adjustment|settlement|
                 gross_booking_value_memo|supplier_payable,
                 amount_minor CHECK (> 0), amount_currency, direction debit|credit,
                 counterparty_type, counterparty_id, occurred_on, due_on null,
                 settles_entry_id null, reversal_of null UNIQUE, posted_by,
                 approved_by null, finance_request_id null,
                 adjustment_reason null goodwill|dispute|fx|correction|supplier_recovery)
                 -- MANUAL entry = finance_request_id IS NOT NULL. Every
                 --   entry_type='adjustment' row and every user-initiated reversal is
                 --   manual and has approved_by NOT NULL and ≠ posted_by (trigger).
                 --   System postings (booking confirm/cancel per FINANCE-MODEL §3,
                 --   incl. their automatic reversals of revenue-model postings) have
                 --   finance_request_id NULL and never have entry_type 'adjustment'.
                 --   Enforceable rule (trigger): a reversal with finance_request_id NULL
                 --   may only reverse a system-posted revenue-model row, never an
                 --   adjustment, settlement or refund row. Revenue-model row = entry_type
                 --   IN (gross_revenue, supplier_cost, commission_receivable,
                 --   gross_booking_value_memo, supplier_payable, partner_payable,
                 --   affiliate_payable).
                 -- CHECK ((entry_type = 'adjustment') = (adjustment_reason IS NOT NULL))
                 -- CHECK (adjustment_reason NOT IN ('goodwill','dispute')
                 --        OR booking_id IS NOT NULL)
                 -- CHECK (adjustment_reason <> 'supplier_recovery'
                 --        OR booking_line_id IS NOT NULL)
                 -- trigger: goodwill/dispute adjustments in the booking sell currency
                 -- a reversal copies entry_type, adjustment_reason, the FULL amount,
                 --   currency, counterparty, booking/line ids and settles_entry_id of the
                 --   reversed row, with the opposite direction (trigger); partial
                 --   reversals do not exist.
                 -- EXCEPT refund entries: each refund payment_record row (original or
                 --   reversal) has exactly one ledger row carrying its OWN
                 --   payment_record_id; a refund-reversal ledger row's reversal_of = the
                 --   original refund entry. Refund ledger rows are only ever written by
                 --   the payment_record trigger (FINANCE-MODEL §5).
                 -- EFFECTIVE row = row with reversal_of IS NULL and no reversal row.
                 --   All sums below use effective rows only.
                 -- settlement entries point at the payable they settle (composite FK)
                 -- PAYABLE = row with entry_type IN (supplier_cost, supplier_payable,
                 --   partner_payable, affiliate_payable) AND reversal_of IS NULL.
                 --   Reversal rows are never payables and carry no due_on.
                 -- OUTSTANDING(partner/affiliate payable) = amount − Σ effective
                 --   settlements of it, or 0 if it has a reversal row (status REVERSED,
                 --   excluded from open/overdue payables and payouts).
                 -- OUTSTANDING(supplier payable row) = amount − Σ effective settlements
                 --   of it; payouts are capped by min(this, SUPPLIER LINE BALANCE).
                 -- trigger: a settlement's currency = its target payable's currency.
                 -- trigger: supplier_recovery adjustments: currency = the line's cost
                 --   currency; direction credit (reduces what the supplier owes back);
                 --   amount ≤ −(current SUPPLIER LINE BALANCE) at decision time.
                 -- Supplier payables (supplier_cost, supplier_payable): status comes from
                 --   the SUPPLIER LINE BALANCE (FINANCE-MODEL §3), not per row.
                 --   OPEN|PARTIAL|SETTLED|REVERSED is DERIVED, never stored.
                 -- reversal_of must reference a row whose own reversal_of IS NULL (a
                 --   reversal can never be reversed).
                 -- The following apply ONLY to original rows (reversal_of IS NULL):
                 --   * settles_entry_id must reference an unreversed PAYABLE; Σ effective
                 --     settlements ≤ its amount and, for supplier payables, the new
                 --     settlement ≤ the SUPPLIER LINE BALANCE; MVP 1 settlements may
                 --     target only supplier_cost / supplier_payable rows
                 --   * entry_type 'settlement' requires finance_request_id of an APPROVED
                 --     request of kind 'payout' with approved_by ≠ posted_by
                 --   * partner_payable / affiliate_payable require booking_line_id of a
                 --     line in status CONFIRMED at insert
                 -- Manual reversal of a settlement (or other non-refund row): only via
                 --   an APPROVED four-eyes finance_request of kind 'reversal' whose
                 --   target_entry_id = reversal_of (finance.entry.post), under the same
                 --   booking-then-row lock order. Refund rows are reversed only by
                 --   reversing their payment_record.
                 -- Manual rows must equal their request's amount and currency; each
                 --   request is claimed exactly once (finance_request.executed_at) and a
                 --   partial UNIQUE index on finance_request_id backs this up.
                 -- CHECK ((entry_type = 'refund') = (payment_record_id IS NOT NULL))
                 -- concurrency: the settlement and reversal triggers take SELECT … FOR
                 --   UPDATE on the referenced payable row; payout approval and line
                 --   cancellation both lock the booking row first (same lock order)
                 -- append-only: UPDATE/DELETE revoked from runtime roles + trigger
finance_request (id, be_id, kind adjustment|reversal|refund|payout, booking_id null,
                 target_payment_id null, target_entry_id null, idempotency_key,
                 payload jsonb (validated; amounts as minor-unit strings), reason,
                 status PENDING|APPROVED|REJECTED|CANCELLED, requested_by,
                 decided_by null, decided_at null, executed_at null)
                 -- created PENDING only, requested_by = session user with an ACTIVE
                 --   membership (trigger); approver ≠ requester, = session user, ACTIVE
                 --   member (both re-checked at execution); decided_at = server time.
                 -- executed_at is set ONLY by an AFTER INSERT ROW trigger of the executing
                 --   payment/ledger row (so a skipped INSERT … ON CONFLICT DO NOTHING can
                 --   never claim), trigger-depth checked, audited; a direct UPDATE or
                 --   standalone claim is refused; the claim is bound to the request's
                 --   kind and target. tt.reconcile_executions() (executed requests ↔
                 --   executing rows, kind-aware; raises without entity context) must
                 --   always return nothing.
                 -- REJECTED / CANCELLED by ACTIVE members only; CANCELLED only by the
                 --   requester. APPROVED-but-not-executed is a
                 --   valid, visible state ("approved, awaiting execution").
                 -- tt_app has column-level UPDATE (status, decided_by, decided_at,
                 --   executed_at) only — no table lock, no DELETE.
                 -- idempotency replay must carry the identical payload (incl. reason).
                 -- prepared-but-unapproved items live here (payout covers supplier
                 --   settlements and partner/affiliate payouts — the latter MVP 2); changes only via its
                 --   status transition (STATE-MACHINES §8), immutable once decided.
                 -- On APPROVED the ledger / payment_record row is inserted with
                 --   posted_by|recorded_by = requested_by and approved_by = decided_by.
                 -- UNIQUE (be_id, idempotency_key): a replayed create returns the same
                 --   request. A request executes at most once (trigger).
                 -- kind 'reversal' targets EITHER a payment_record (target_payment_id —
                 --   the only way to reverse a customer payment or refund) OR a
                 --   non-refund financial_entry (target_entry_id; a refund ledger row as
                 --   target is refused at request creation — it reverses only through its
                 --   payment). Every reversal copies the full original (kind/entry type,
                 --   booking, amount, currency) with the opposite direction and never
                 --   targets a reversal. System reversals of system postings (no request)
                 --   are refused in the Phase-0 proof; Batch 1 implements that ERD rule
                 --   deliberately, with its own tests.
                 -- OD-05: no refund threshold policy is configured, so every refund goes
                 --   through a request (fail-closed).
payment_record  (id, be_id, booking_id, kind customer_payment|customer_refund,
                 direction in|out, method, amount_minor, amount_currency, received_on,
                 reference_enc bytea [C] (per-subject key; crypto-shreddable),
                 reverses_payment_id null UNIQUE, finance_request_id null,
                 recorded_by, approved_by null, created_at)   -- no card data
                 -- THE authority for customer cash (FINANCE-MODEL §5). Append-only.
                 -- originals: customer_payment ⇒ in, customer_refund ⇒ out; a REVERSAL
                 --   row (reverses_payment_id NOT NULL) copies booking, kind, full amount
                 --   and currency of its original with the opposite direction (trigger);
                 --   UNIQUE(reverses_payment_id) ⇒ at most one reversal; a reversal can
                 --   never be reversed. Supplier payouts can never be payment_records.
                 -- CHECK payment_record_request_citation: an original customer_payment
                 --   never cites a finance_request; every other row always does.
                 -- CHECK approved_by IS NOT NULL ⇔ finance_request_id IS NOT NULL (also on
                 --   financial_entry): no decorative approvers. created_at = server time.
                 -- system ledger postings (no request): posted_by = session user, ACTIVE.
                 -- every row except an original customer_payment requires an APPROVED
                 --   four-eyes finance_request (refund, or reversal with
                 --   target_payment_id), executed once; approved_by = session user.
                 -- each refund row (original or reversal) derives exactly one refund
                 --   financial_entry in the same transaction; refund ledger rows cannot be
                 --   inserted or reversed any other way (trigger depth check).
                 -- MVP 1: amount_currency = booking sell currency (trigger).
```

## 13. Documents & AI

```
file_object     (id, be_id, storage_key, original_name, mime_type, size_bytes, sha256,
                 classification public|internal|confidential|restricted,
                 scan_status pending|clean|infected, uploaded_by)
file_link       (be_id, file_id, subject_type, subject_id, purpose)
                 -- access = permission to view the linked subject AND the file class
ai_run          (id, be_id, purpose, model, prompt_template_version, input_ref,
                 output jsonb, status QUEUED|RUNNING|SUCCEEDED|FAILED|DISCARDED,
                 requested_by, cost_estimate)
ai_suggestion   (id, be_id, ai_run_id, subject_type, subject_id, kind, body jsonb,
                 review_status PENDING|ACCEPTED|REJECTED, reviewed_by)
```

## 14. Traceability chain

```
market ─┬─ persona ─┐
        └─ strategy_brief (approved revision) ─► campaign ─► creative_asset ─► tracking_link / promo_code
                                                                   │
visitor? ─► web_session ─► touchpoint ◄────────────────────────────┘
                              │
                     lead_attribution / attribution_record
                              │
                            lead ─► opportunity ─► hotel_request ─► request_line ─► supplier_offer (VERIFIED, locked)
                                           │              │                                 │
                                           └──► quote (hotel_request_id, options) ◄── quote_line (cost + fx snapshot)
                                                   │
                                                booking ─► booking_line (revenue_model) ─► financial_entry
                                                   │
                                     attribution_snapshot (immutable) ─► analytics
```
