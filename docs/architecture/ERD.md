# Entity-Relationship Model (logical)

Status: **PROPOSED — pending Architecture Gate.** Column lists are the contract for MVP 1;
physical DDL is produced as migrations in Phase 1+.

Conventions (all tables unless stated): `id uuid pk (v7)`, `business_entity_id uuid not
null` (tenant tables), `created_at`, `created_by`, `updated_at`, `updated_by`, `version int`.
Money = `<name>_minor bigint` + `<name>_currency char(3)`. `→` means FK.

## 1. Platform & identity

```
business_entity (id, code, legal_name, country, default_currency, timezone, status)
user            (id, email citext unique, display_name, status, mfa_enabled, last_login_at)
user_credential (user_id → user, password_hash argon2id, password_changed_at)
user_mfa        (user_id → user, totp_secret_encrypted, recovery_codes_hashed[])
session         (id, user_id, business_entity_id, created_at, expires_at, last_seen_at,
                 ip_hash, user_agent_hash, revoked_at)          -- token stored hashed
membership      (user_id → user, business_entity_id → business_entity, status)
role            (id, code, name, is_system)                     -- OWNER, ADMIN, ...
permission      (code pk, description)                          -- 'rfq.offer.verify'
role_permission (role_id → role, permission_code → permission)
membership_role (membership_id → membership, role_id → role)
audit_event     (id, business_entity_id null, actor_user_id, actor_type, action,
                 resource_type, resource_id, before jsonb redacted, after jsonb redacted,
                 request_id, ip_hash, occurred_at)              -- append-only
outbox_event    (id, business_entity_id, event_type, event_version, payload jsonb,
                 occurred_at, published_at null, attempts)
idempotency_key (key, business_entity_id, request_hash, response jsonb, created_at)
```

## 2. Reference data (tables, not enums)

```
currency        (code char(3) pk, minor_unit smallint, name)
country         (code char(2) pk, name)
language        (code pk, name, direction ltr|rtl)
partner_type    (code pk, name)                    -- seeded list, extensible
revenue_model   (code pk, name)
channel         (id, business_entity_id, code, name, kind paid|owned|earned|partner)
destination     (id, business_entity_id, name, country_code, parent_id → destination)
board_basis     (code pk, name)                    -- RO, BB, HB, FB, AI, UAI ...
```

## 3. Marketing OS

```
market          (id, be_id, code, name, primary_language, currencies char(3)[],
                 average_lead_value_minor, average_lead_value_currency,
                 commercial_restrictions text, status)
market_group    (id, be_id, code, name)                          -- EUROPE, GCC, CIS, MENA
market_group_member (market_group_id, market_id)                 -- many-to-many
market_language (market_id, language_code)
market_channel  (market_id, channel_id, priority)
market_season   (id, market_id, name, starts_on, ends_on, demand_level, notes)
market_destination_affinity (market_id, destination_id, score, evidence)
market_product_affinity     (market_id, product_category, score, evidence)
market_learning (id, market_id, learning, source_type, source_id, created_by)
segment         (id, be_id, market_id null, name, definition jsonb)
persona         (id, be_id, key, name, description, status)      -- FAMILY, DIVER, ... data
persona_attribute (persona_id, kind interest|destination|product|behavior, value)
persona_market  (persona_id, market_id, fit_score)
offer           (id, be_id, name, offer_type, description, valid_from, valid_to,
                 terms text, approval_status, approved_by, approved_at)
                 -- offer never stores a price; priced items live in quotes/contracts
strategy_brief  (id, be_id, market_id, segment_id null, persona_id, destination_id null,
                 product_category, objective, funnel_stage, value_proposition,
                 primary_angle, offer_id null, budget_minor, budget_currency,
                 target_cac_minor, target_roas_bp int, margin_floor_bp int,
                 starts_on, ends_on, owner_user_id, approval_status, approved_by,
                 approved_at)                                     -- bp = basis points
experiment      (id, be_id, campaign_id, hypothesis, metric, status, result_summary)
```

## 4. Campaigns

```
campaign        (id, be_id, code, name, strategy_brief_id → strategy_brief NOT NULL,
                 objective, status, owner_user_id, starts_on, ends_on)
campaign_channel(campaign_id, channel_id, planned_budget_minor, currency)
campaign_approval (id, campaign_id, step, decided_by, decision, reason, decided_at)
spend_entry     (id, be_id, campaign_id, channel_id, spend_date, amount_minor, currency,
                 source manual|import, external_ref, entered_by)
campaign_status_history (campaign_id, from_status, to_status, actor, reason, at)
```

## 5. Content & creative

```
content_item    (id, be_id, title, status, campaign_id null, strategy_brief_id null,
                 owner_user_id, due_on, publish_at null)          -- factory workflow
content_status_history (...)
creative_asset  (id, be_id, content_item_id null, hook_id, angle_id, persona_id,
                 market_id, destination_id, product_category, format, language_code,
                 cta, campaign_id, variant_label, creator_user_id, status)
creative_version(id, creative_asset_id, version_no, file_id → file_object,
                 copy_text, change_note, created_by)
creative_hook   (id, be_id, text, category)                       -- taxonomy as data
creative_angle  (id, be_id, name, description)                    -- price | experience ...
brand_check     (id, creative_version_id, checklist jsonb, result pass|fail, checked_by)
content_calendar_slot (id, be_id, channel_id, content_item_id, scheduled_at)
```

## 6. Attribution

```
visitor         (id, be_id, anonymous_key hashed, first_seen_at, consent_state)
web_session     (id, visitor_id, started_at, landing_page, referrer_host,
                 utm_source, utm_medium, utm_campaign, utm_content, utm_term,
                 click_id_type, click_id_hash)
tracking_link   (id, be_id, code unique, target_url, campaign_id, creative_asset_id,
                 channel_id, partner_id null, created_by)
promo_code      (id, be_id, code unique, kind promo|referral|affiliate, partner_id null,
                 campaign_id null, valid_from, valid_to, status)
touchpoint      (id, be_id, visitor_id null, lead_id null, occurred_at, touch_type
                 click|visit|form|call|whatsapp|email|referral|offline,
                 campaign_id, creative_asset_id, channel_id, tracking_link_id,
                 promo_code_id, landing_page)
attribution_record (id, be_id, lead_id, model first_touch|last_touch|assisted,
                 touchpoint_id, weight_bp, computed_at)            -- immutable snapshot
```

## 7. CRM & sales

```
customer        (id, be_id, kind person|company, display_name, primary_market_id,
                 residence_country, nationality, language_code, pii_class, status)
contact         (id, be_id, customer_id null, partner_id null, hotel_id null,
                 full_name, email, phone_e164, whatsapp_e164, role_title, consent jsonb)
lead            (id, be_id, ref, customer_id null, contact_id, source_channel_id,
                 first_touchpoint_id, last_touchpoint_id, market_id, persona_id null,
                 interest text, status NEW|CONTACTED|QUALIFIED|DISQUALIFIED|CONVERTED,
                 qualified_at, owner_user_id)
opportunity     (id, be_id, ref, lead_id null, customer_id, partner_id null, title,
                 stage NEW|CONTACTED|QUALIFIED|PROPOSAL|NEGOTIATION|WON|LOST,
                 expected_value_minor, currency, expected_close_on, lost_reason,
                 owner_user_id)
inquiry         (id, be_id, opportunity_id, kind hotel|package|transfer|activity|mice,
                 details jsonb, status)
task            (id, be_id, subject_type, subject_id, title, due_at, assignee_user_id,
                 status OPEN|DONE|CANCELLED, priority)
follow_up       (id, be_id, subject_type, subject_id, due_at, channel, purpose,
                 assignee_user_id, status DUE|DONE|SKIPPED, outcome)
conversation    (id, be_id, subject_type, subject_id, channel, direction, summary,
                 occurred_at, author_user_id, external_ref)
```

## 8. Partners

```
partner         (id, be_id, legal_name, trade_name, country, website, lifecycle
                 PROSPECT|CONTACTED|REPLIED|QUALIFIED|NEGOTIATING|CONTRACTED|ACTIVE|DORMANT|LOST,
                 owner_user_id, tier)
partner_role    (partner_id, partner_type_code)                   -- many-to-many
partner_agreement (id, be_id, partner_id, revenue_model_code, terms jsonb (validated),
                 valid_from, valid_to, status DRAFT|PROPOSED|APPROVED|ACTIVE|EXPIRED|TERMINATED,
                 approved_by, document_file_id)
partner_meeting (id, partner_id, occurred_at, attendees, notes, next_step)
partner_status_history (...)
```

## 9. Hotels & contracting

```
hotel           (id, be_id, name, destination_id, address, geo, star_rating, chain,
                 timezone, commercial_status CONTRACTED|ON_REQUEST|STOP_SALE|SUSPENDED,
                 status_override_reason, partner_id null)
hotel_room_type (id, hotel_id, code, name, max_adults, max_children, max_occupancy)
hotel_board     (hotel_id, board_code)
hotel_market    (hotel_id, market_id, allowed bool, notes)        -- market restrictions
hotel_note      (id, hotel_id, kind commercial|operational, body, author)
contract        (id, be_id, hotel_id, ref, lifecycle NOT_CONTACTED|CONTRACT_REQUESTED|
                 NEGOTIATING|CONTRACT_RECEIVED|UNDER_REVIEW|SIGNED|ACTIVE|EXPIRING|EXPIRED,
                 valid_from, valid_to, currency, rate_type net|commissionable,
                 payment_terms, cancellation_policy jsonb, markets allowed[],
                 signed_file_id, reviewed_by, approved_by)
contract_rate   (id, contract_id, room_type_id, board_code, season_from, season_to,
                 occupancy, rate_minor, currency, per night|per person, min_stay,
                 release_days, supplements jsonb, status)
allotment       (id, contract_id, room_type_id, date_from, date_to, rooms, release_days)
stop_sale       (id, hotel_id, room_type_id null, date_from, date_to, reason, source,
                 entered_by)
contract_status_history (...)
```

## 10. RFQ & offer verification

```
hotel_request   (id, be_id, ref, opportunity_id, customer_id, market_id, nationality,
                 residence_country, check_in date, check_out date, rooms int,
                 room_type_requested, adults, children, child_ages smallint[], board_code,
                 special_requirements, group_type FIT|GROUP, budget_minor null, currency,
                 response_deadline, status (see HOTEL-CONTRACTING §4), owner_user_id)
hotel_request_line (id, hotel_request_id, hotel_id, status MATCHED|SKIPPED|SENT|WAITING|
                 OFFER_RECEIVED|NO_AVAILABILITY|DECLINED|EXPIRED, contract_check jsonb,
                 sent_at, sent_via, response_due_at)
supplier_offer  (id, be_id, hotel_request_line_id, source manual|email|ai_parsed,
                 raw_document_file_id, room, board_code, total_cost_minor, currency,
                 tax_included bool, tax_minor, supplements jsonb, cancellation jsonb,
                 release_days, payment_deadline, expires_at,
                 verification_status UNVERIFIED|VERIFIED|REJECTED|EXPIRED,
                 verified_by, verified_at, verification_note, ai_run_id null)
offer_field_provenance (offer_id, field, source ai|human, ai_value, human_value,
                 confirmed_by)                                    -- AI vs human per field
hotel_request_status_history (...)
```

## 11. Quotes, bookings, fulfilment

```
quote           (id, be_id, ref, opportunity_id, customer_id, status DRAFT|APPROVED|SENT|
                 ACCEPTED|REJECTED|EXPIRED|SUPERSEDED, valid_until, currency,
                 total_sell_minor, total_cost_minor, margin_minor, approved_by)
quote_line      (id, quote_id, kind hotel|service, supplier_offer_id null (VERIFIED only),
                 description, cost_minor, sell_minor, currency, margin_bp)
booking         (id, be_id, ref, quote_id, customer_id, partner_id null, status
                 REQUESTED|CONFIRMED|PAYMENT_PENDING|PAID_OR_CREDIT|VOUCHERED|
                 IN_PROGRESS|COMPLETED|CANCELLED, lead_id, attribution_snapshot jsonb)
booking_line    (id, booking_id, kind, hotel_id, supplier_confirmation_ref, check_in,
                 check_out, cost_minor, sell_minor, currency, status)
booking_guest   (id, booking_id, full_name, is_child, age_at_travel, pii_class)
voucher         (id, booking_id, file_id, issued_at, issued_by)
```

## 12. Finance (foundation in MVP 1, full in MVP 2)

```
fx_snapshot     (id, base_currency, quote_currency, rate_numerator bigint,
                 rate_denominator bigint, as_of, source)
financial_entry (id, be_id, booking_id null, entry_type gross_revenue|supplier_cost|
                 commission_receivable|partner_payable|affiliate_payable|refund|
                 adjustment|settlement, amount_minor, currency, direction debit|credit,
                 counterparty_type, counterparty_id, occurred_on, reversal_of null)
                 -- append-only; corrections by reversal
payment_record  (id, be_id, booking_id, direction in|out, method, amount_minor,
                 currency, received_on, reference, recorded_by)   -- no card data
```

## 13. Documents & AI

```
file_object     (id, be_id, storage_key, original_name, mime_type, size_bytes, sha256,
                 classification public|internal|confidential|restricted,
                 scan_status pending|clean|infected, uploaded_by)
file_link       (file_id, subject_type, subject_id, purpose)
ai_run          (id, be_id, purpose, model, prompt_template_version, input_ref,
                 output jsonb, status, requested_by, cost_estimate)
ai_suggestion   (id, ai_run_id, subject_type, subject_id, kind, body jsonb,
                 review_status PENDING|ACCEPTED|REJECTED, reviewed_by)
```

## 14. Key relationships (traceability chain)

```
market ─┬─ persona ─┐
        └─ strategy_brief ─► campaign ─► creative_asset ─► tracking_link/promo_code
                                                  │
visitor ─► web_session ─► touchpoint ─────────────┘
                              │
                              ▼
                            lead ─► opportunity ─► hotel_request ─► request_line ─► supplier_offer (VERIFIED)
                                           │                                              │
                                           └──────────────► quote ◄── quote_line ─────────┘
                                                              │
                                                           booking ─► financial_entry ─► commission/payable
                                                              │
                                              attribution_snapshot (immutable) ─► analytics
```
