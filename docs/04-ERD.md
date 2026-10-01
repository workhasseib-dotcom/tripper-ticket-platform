# 04 — ERD v1

Status: PROPOSED v1 (logical model). Physical DDL is written only after owner approval, as
reviewed SQL migrations (ADR-0005). Column lists show the defining columns; every table also
has `created_at`, `updated_at` (where mutable), `created_by` and a row version where relevant.

## 1. Physical conventions (apply to every table)

| Rule | Detail |
|---|---|
| Schemas | One PostgreSQL schema per bounded context: `tenancy`, `iam`, `audit`, `rules`, `customer`, `catalog`, `supply`, `sales`, `quote`, `booking`, `ops`, `pay`, `fin`, `fx`, `comm`, `doc`, `integ`, `intake`, `wf`, `ai`, `report`, `outbox`, the non-tenant `platform` schema (aggregates only) and the technical `sys` schema (migration ledger, table classification, tenant-context and UUIDv7 helpers) |
| Keys | `id uuid` (UUIDv7) primary key; tenant tables also `UNIQUE (tenant_id, id)` so children can reference `(tenant_id, x_id)` |
| Tenant column | `tenant_id uuid NOT NULL` on every tenant-owned table; RLS **ENABLE + FORCE**; policies compare to the transaction's tenant context (`05-TENANCY.md`) |
| Foreign keys | Composite `(tenant_id, parent_id) → parent (tenant_id, id)` between tenant tables — a row can never point into another tenant |
| Money | `<name>_minor bigint` + `<name>_currency char(3)`; CHECK on ISO format; no floats, no `numeric` money in core tables (FX rates use `numeric(20,10)`) |
| Time | `timestamptz` for instants; travel events store `local_date` (or `local_start_date`/`local_end_date` for spans), `local_time`, `tz` (IANA) as the **authoritative** fact and a derived `starts_at` instant that is recomputed when tz rules (tzdata) change — Egypt has changed DST rules at short notice |
| Status | `text` + CHECK constraint listing exactly the UPPER_CASE values of the aggregate's state machine in `23-STATE-MACHINES.md` (master data uses the shared lifecycle `23` §16); transitions enforced in the domain layer **and** by a guard trigger for money/audit-critical tables |
| Soft delete | Not used for financial, audit or external-record tables. Master data uses `archived_at` |
| PII | Columns classified in a data dictionary (`16-SECURITY.md` §6); sensitive values (passport number, document images) encrypted (envelope encryption) |
| JSONB | Only for raw provider payloads, extraction evidence, configuration and type-specific details that are validated by a versioned schema — never for data that is queried as a relation |

## 2. Core relationships (logical)

```mermaid
erDiagram
  TENANT ||--o{ BRANCH : has
  TENANT ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : "belongs via"
  MEMBERSHIP ||--o{ ROLE_ASSIGNMENT : has
  ROLE ||--o{ ROLE_ASSIGNMENT : granted

  CUSTOMER ||--o{ BOOKING : places
  ORGANIZATION ||--o{ CUSTOMER : "employs / is"
  BOOKING ||--|{ BOOKING_ITEM : contains
  BOOKING_ITEM ||--o{ SERVICE_SEGMENT : "executes as"
  BOOKING ||--o{ BOOKING_TRAVELLER : lists
  TRAVELLER ||--o{ BOOKING_TRAVELLER : "travels in"
  BOOKING_ITEM }o--|| PRODUCT_VARIANT : "sold from (optional)"
  BOOKING_ITEM }o--o| SUPPLIER : "fulfilled by"
  BOOKING_ITEM ||--o{ RESERVATION : "confirmed by supplier"
  BOOKING ||--o{ BOOKING_CHANGE : "amended by"

  SERVICE_SEGMENT ||--o{ OPERATION_JOB : "executed as (none, 1 or parts)"
  RUN ||--o{ OPERATION_JOB : groups
  OPERATION_JOB ||--o{ ASSIGNMENT : has
  ASSIGNMENT }o--o| DRIVER : to
  ASSIGNMENT }o--o| VEHICLE : uses
  OPERATION_JOB ||--o{ ISSUE : raises
  SERVICE_SEGMENT }o--o| FLIGHT_WATCH : tracks

  QUOTE ||--|{ QUOTE_VERSION : versions
  QUOTE_VERSION ||--|{ QUOTE_LINE : lines
  QUOTE_VERSION ||--o| BOOKING : "accepted into"

  BOOKING ||--o{ PAYMENT : "paid by"
  PAYMENT ||--o{ REFUND : "refunded by"
  JOURNAL_ENTRY ||--|{ JOURNAL_LINE : balanced
  LEDGER_ACCOUNT ||--o{ JOURNAL_LINE : posts
  BOOKING ||--o{ RECEIVABLE : owes
  SUPPLIER ||--o{ PAYABLE : "is owed"

  INTEGRATION ||--o{ EXTERNAL_RECORD : syncs
  EXTERNAL_RECORD }o--o| BOOKING : "maps to"
  INTAKE_ITEM ||--o| INTAKE_PROPOSAL : proposes
  INTAKE_PROPOSAL }o--o| BOOKING : commits

  CONVERSATION ||--o{ MESSAGE : contains
  CUSTOMER ||--o{ CONVERSATION : with
  AI_RUN ||--o{ AI_ACTION : proposes
  AI_ACTION ||--o| AI_APPROVAL : "decided by"
```

## 3. Table catalogue

### tenancy
| Table | Defining columns |
|---|---|
| `tenant` | id, slug, legal_name, display_name, status, base_currency, default_locale, timezone, data_region, plan |
| `branch` | tenant_id, id, name, timezone, status |
| `tenant_setting` | tenant_id, key, value (validated JSON), version |
| `tenant_branding` | tenant_id, logo_file_id, colors, document footer, sender identities |
| `feature_flag` | tenant_id, key, enabled, rollout |

### iam
| Table | Defining columns |
|---|---|
| `user_account` | id, email (citext, unique), display_name, status, locale — **global** table, read through restricted views/definers |
| `credential` | user_id, kind (password/webauthn), secret_hash (argon2id), created_at — no runtime read of hashes except auth path |
| `mfa_factor` | user_id, kind (totp/webauthn), secret_enc / public_key, enrolled_at |
| `membership` | tenant_id, id, user_id, kind (staff/field/supplier/customer), status, branch_id, supplier_id (supplier users), driver_id (field users), customer_id (portal users) |
| `team`, `team_member` | tenant_id, id, name, branch_id / team_id, membership_id |
| `role_template`, `role_template_permission` | id, name / permission key — **global** system templates (no tenant data), copied into tenant roles at provisioning |
| `role`, `role_permission` | tenant_id, id, name, template_id / permission key |
| `role_assignment` | tenant_id, membership_id, role_id, scope (GLOBAL/BRANCH/TEAM/ASSIGNED/OWN), scope_ref (branch/team id) |
| `session` | id, user_id, tenant_id, token_hash, surface (console/field/portal/api), mfa_verified_at, reauth_at, expires_at, revoked_at, ip_hash, user_agent_hash |
| `field_device` | tenant_id, id, membership_id, label, enrolled_at, revoked_at — sessions of the field surface are bound to a device |
| `magic_link` | tenant_id, id, token_hash, purpose (trip_access/login/supplier_job), subject_ref, expires_at, used_at, max_uses |
| `api_client` | tenant_id, id, integration_id, key_hash, scopes, status, last_used_at |

### audit, rules, outbox
| Table | Defining columns |
|---|---|
| `audit.audit_event` | tenant_id (NOT NULL), id, occurred_at (server), actor_type (user/ai/system/integration/automation/api_client), actor_id, requested_by, approved_by, action, resource_type, resource_id, before (redacted JSON), after (redacted JSON), reason, source, session_id, request_id, trace_id — append-only |
| `audit.platform_event` | id, occurred_at, kind (pre-tenant auth: login attempt, magic-link resolution; platform admin actions incl. break-glass), user_id, tenant_id (nullable), details (redacted), request_id — **non-tenant table**, append-only, readable only by platform security roles |
| `rules.rule_set`, `rules.rule` | tenant_id, id, scope (service type/route/segment kind), condition (versioned DSL JSON), effect (block/warn/require_field/require_approval), message keys, version, status (`23` §16) |
| `rules.rule_evaluation` | tenant_id, subject_type, subject_id, rule_id, rule_version, result, evaluated_at (latest per subject kept; history in events) |
| `outbox.event` | tenant_id, id, type, version, aggregate_type, aggregate_id, payload, occurred_at, correlation_id, causation_id, published_at, attempts |
| `outbox.inbox_dedup` | consumer, event_id (unique) — **non-tenant technical table** (ids only, no business data; event ids are globally unique), readable only by the worker roles |
| `idempotency_key` | tenant_id, scope (api/webhook/import/action), key, request_hash, response_ref, created_at, expires_at |

### customer
| Table | Defining columns |
|---|---|
| `customer` | tenant_id, id, kind (person/organization), organization_id, display_name, language, tags, owner_membership_id, value_tier (computed), status |
| `organization` | tenant_id, id, name, kind (b2b_partner/agency/corporate/supplier_as_customer), tax_id, agreement terms (prepayment_pct, credit_limit_minor, currency, due_days), status |
| `traveller` | tenant_id, id, given_name, family_name, birth_year/age_band, nationality (only if required), passport_ref (encrypted, only if required) |
| `contact_point` | tenant_id, id, owner_type (customer/traveller/supplier/driver), owner_id, kind, value (normalized E.164 / lower-case e-mail), verified_at, preferred |
| `consent` | tenant_id, id, customer_id, purpose, channel, granted_at, withdrawn_at, source, evidence_ref |
| `customer_preference` | tenant_id, customer_id, key (from a controlled vocabulary), value, source, confidence |

### catalog & supply
| Table | Defining columns |
|---|---|
| `catalog.location` | tenant_id, id, kind (airport/hotel/port/city/poi/zone/address), name, reference_location_id (nullable, plain FK to the global table), geo, zone_id, timezone — every booking/segment/job references **tenant** locations through composite FKs; tenant airport rows are created on first use from the reference table |
| `catalog.reference_location` | id, kind (airport/port/city), iata/icao, name (i18n), geo, timezone — **global** reference data, no tenant data, read-only to runtime roles |
| `catalog.route` | tenant_id, id, origin_zone_id, destination_zone_id, est_minutes, est_km, requires_passport, requires_permit |
| `catalog.product` | tenant_id, id, service_type, name (i18n), description (i18n), duration, policies, status |
| `catalog.product_variant` | tenant_id, id, product_id, vehicle_type / room_type / tour_option, capacity rules |
| `catalog.price_list`, `catalog.rate` | tenant_id, id, product_variant_id, valid_from/to, pax_band, sell_amount_minor, currency, channel, b2b_partner_id |
| `catalog.company_fee_rule` | tenant_id, id, kind (cancellation/no-show), applies_to (service type/product), amount or %, currency, status — optional company fee on top of the supplier's charge (`13` §4b) |
| `catalog.pricing_rule` | tenant_id, id, kind (markup/discount/commission/formula), condition, value, priority |
| `supply.supplier` | tenant_id, id, kind (hotel/transport/boat/guide_agency/activity), name, payment_terms, currency, status |
| `supply.supplier_contract`, `supply.supplier_rate` | tenant_id, id, supplier_id, product_variant_id, valid_from/to, net_amount_minor, currency, cancellation_policy (versioned: deadlines, nights or % charged, non-refundable flag, no-show charge) |
| `supply.driver`, `supply.representative`, `supply.guide` | tenant_id, id, membership_id, employer (own/supplier_id), languages, licence data (restricted), rate (snapshot source), uses_field_app, status |
| `supply.vehicle` | tenant_id, id, kind, pax_capacity, luggage_capacity, plate (restricted), owner (own/supplier_id), status |
| `supply.availability` | tenant_id, resource_type, resource_id, starts_at, ends_at, kind (available/blocked) |

### sales & quote
| Table | Defining columns |
|---|---|
| `sales.lead` | tenant_id, id, source, channel, customer_id, status, owner_membership_id |
| `sales.inquiry` | tenant_id, id, lead_id, customer_id, travel_from/to, party (adults/children/infants), destinations, services_wanted, status |
| `sales.opportunity` | tenant_id, id, customer_id, stage (`23` §3), expected_value_minor, currency, owner_membership_id |
| `sales.task` | tenant_id, id, subject_type, subject_id, kind (follow_up/call/task), due_at, assignee_membership_id, status |
| `sales.offer` | tenant_id, id, booking_id, customer_id, product_variant_id, proposed_amount_minor, currency, status, outcome_reason, ai_action_id |
| `quote.quote` | tenant_id, id, customer_id, inquiry_id, status, current_version_id, owner_membership_id |
| `quote.quote_version` | tenant_id, id, quote_id, version, valid_until, currency, totals (sell/cost/markup/discount/commission/tax/margin), approved_by, accepted_at |
| `quote.quote_line` | tenant_id, id, quote_version_id, parent_line_id (package components), service_type, product_variant_id, supplier_id, dates, pax, sell/cost/markup/discount/commission/tax amounts, currency, cost_currency, fx_rate_id, detail (validated JSON) |
| `quote.package_template` | tenant_id, id, name, components (validated JSON), pricing_formula_id, date_rules |
| `quote.availability_hold` | tenant_id, id, quote_version_id, quote_line_id, booking_item_id (after acceptance), supplier_id, hold_reference, held_until, status (`23` §8a), reservation_id |

### booking
| Table | Defining columns |
|---|---|
| `booking.booking` | tenant_id, id, reference, customer_id, branch_id, status (derived), rejected_at, reject_reason, source_channel, integration_id, primary_external_record_id (nullable; all links are in `integ.external_record.canonical_id`), quote_version_id, currency, lead_traveller_id, notes, owner_membership_id |
| `booking.booking_item` | tenant_id, id, booking_id, parent_item_id (package components are child items of the package item), service_type, product_variant_id, supplier_id, fulfilment_mode (SUPPLIER/OPERATIONS, commanded at creation — posting-rules §5.1), pre_service_state (REQUESTED/ON_REQUEST/CONFIRMED, commanded), cancelled_at, declined_at, cancel_reason, status (derived), cancellation_policy_snapshot (e.g. hotel policy at booking time), company_fee_rule_snapshot (OD-23, posting-rules §6.3), adults, children, infants, sell_amount_minor, cost_amount_minor, markup_minor, discount_minor, commission_minor, currency, cost_currency, revenue_allocation (for package components), detail (validated per service type) |
| `booking.service_segment` | tenant_id, id, booking_item_id, kind (arrival/departure/inter_hotel/tour_day/stay/activity/rep_service/extra), requires_job, local_start_date, local_time, local_end_date, tz, starts_at (derived), origin_location_id, destination_location_id, flight_number, flight_date, pax, requirements, room_number (where relevant), price_share_minor, cost_share_minor (item amounts allocated to segments; shares sum to the item amounts), cancelled_at, cancellation_charge_id, outcome, outcome_by, outcome_at, outcome_reason, outcome_charge_id, status (derived) |
| `booking.service_charge` | tenant_id, id, booking_item_id, kind (CANCELLATION/NO_SHOW), segment_ids, command_id, computed_at, policy_snapshot_ref, customer_charge_minor, company_fee_minor, currency, supplier_charge_minor, supplier_currency, fx_rate_id, override_reason, override_approved_by — append-only (posting-rules §6) |
| `booking.booking_traveller` | tenant_id, booking_id, traveller_id, booking_item_id (nullable), is_lead |
| `booking.reservation` | tenant_id, id, booking_item_id, supplier_id, supplier_reference, status, confirmed_at, document_id, hold_id (from `quote.availability_hold`) |
| `booking.booking_change` | tenant_id, id, booking_id, changed_at, actor_type, actor_id, ai_action_id, field_path, before, after, source, reason — append-only |

### ops
| Table | Defining columns |
|---|---|
| `ops.operation_job` | tenant_id, id, service_segment_id, part_no (UNIQUE (service_segment_id, part_no): a large group split across vehicles = one job per part), run_id (nullable), branch_id, kind, scheduled_at, local_date, local_time, tz, pickup_location_id, pickup_point_text, dropoff_location_id, pax, vehicle_type_required, language_required, status, risk_level, dispatch_cutoff_at |
| `ops.run` | tenant_id, id, local_date, vehicle_id, driver_id, status, planned_start_at — groups jobs executed together (shared shuttle across bookings) |
| `ops.assignment` | tenant_id, id, job_id, resource_type (driver/representative/guide/vehicle/supplier), resource_id, status, assigned_by, acknowledged_at, superseded_by, response_deadline, rate_basis (PER_JOB/PER_RUN/PER_DAY/NONE), agreed_cost_minor, late_cancel_cost_minor, cost_currency (snapshots, posting-rules §8) |
| `ops.job_event` | tenant_id, id, job_id, kind (acknowledged/en_route/arrived/client_on_board/completed/no_show/aborted/issue_reported/cash_recorded), device_id, device_seq (UNIQUE (device_id, device_seq)), device_at, received_at, applied (bool), conflict_reason, actor, geo (optional, policy-controlled), note — append-only; conflicting events are recorded, never discarded |
| `ops.manifest` | tenant_id, id, kind (driver/supplier/day), subject_id, local_date, version, document_id |
| `ops.issue` | tenant_id, id, subject_type, subject_id, kind, severity, status, owner_membership_id, sla_due_at, resolution |
| `ops.incident` | tenant_id, id, job_id, kind, severity, status — restricted access |
| `ops.flight_watch` | tenant_id, id, flight_number, flight_date, last_status, last_scheduled_at, last_estimated_at, checked_at, provider_ref — segments link through `flight_watch_segment` (tenant_id, flight_watch_id, segment_id) |

### pay, fin, fx
| Table | Defining columns |
|---|---|
| `pay.payment_intent` | tenant_id, id, booking_id, amount_minor, currency, due_at, provider, link_ref, status |
| `pay.payment` | tenant_id, id, booking_id, customer_id, method (CARD/BANK/CASH/B2B/MARKETPLACE), amount_minor, currency, booking_currency_amount_minor, fx_rate_id, provider, provider_txn_id / reference (unique per tenant, method and provider), payment_intent_id, received_at, status, reverses_payment_id (unique) |
| `pay.refund` | tenant_id, id, payment_id, amount_minor, currency, booking_currency_amount_minor, reason_kind (DEPOSIT_RETURN/ALLOWANCE, posting-rules §10), reason, payout (original_method/bank_transfer/cash), status, requested_by, approved_by, provider_refund_id, failure_reason |
| `pay.cash_collection` | tenant_id, id, job_id, driver_id, booking_id, payment_id, amount_minor, currency, collected_at, handed_over_at, handed_to, confirmed_by, status (RECORDED/HANDED_OVER/CONFIRMED/DISPUTED/WRITTEN_OFF/NOT_COLLECTED) |
| `fin.ledger_account` | tenant_id, id, code, name, kind (asset/liability/equity/income/expense), currency (or multi), parent_id |
| `fin.journal_entry` | tenant_id, id, posted_at, effective_date, source_type, source_id, posting_key (unique per tenant), description, reverses_entry_id (unique), period_id — append-only |
| `fin.recognition_unit` | tenant_id, unit_id (segment or cancellation charge, unique), booking_item_id, generation, current_entry_id, last_target_hash, updated_at — lock row of the recognizer (posting-rules §5.4) |
| `fin.journal_line` | tenant_id, id, entry_id, account_id, debit_minor, credit_minor, currency, base_amount_minor, fx_rate_id, booking_id, booking_item_id, unit_id, job_id, run_id, party_type, party_id — entry balances per currency and in base currency |
| `fin.receivable`, `fin.payable` | tenant_id, id, party, booking_id / booking_item_id, amount_minor, currency, due_at, status |
| `fin.settlement` | tenant_id, id, party_type, party_id, amount_minor, fees_minor, currency, method, bank_account_id, settled_at, status (`23` §7.7), reverses_settlement_id (unique) — a customer/marketplace settlement creates one payment per allocated booking |
| `fin.settlement_allocation` | tenant_id, id, settlement_id, open_item_type (receivable/payable), open_item_id, allocated_minor, currency, fx_rate_id — one settlement (e.g. a marketplace payout) can close many open items |
| `fin.commission` | tenant_id, id, beneficiary_type, beneficiary_id, booking_item_id, amount_minor, currency, status |
| `fin.financial_period` | tenant_id, id, starts_on, ends_on, status (OPEN/CLOSING/CLOSED) |
| `fin.credit_note` | tenant_id, id, booking_id, amount_minor, currency, reason, requested_by, approved_by, entry_id, number — four-eyes |
| `fin.reconciliation_run` | tenant_id, id, local_date, checks, mismatches, completed_at |
| `fx.exchange_rate` | id, base, quote, rate numeric(20,10), source, kind (reference/booking/settlement), as_of — tenant overrides in `fx.tenant_rate` |

### comm, doc
| Table | Defining columns |
|---|---|
| `comm.channel_account` | tenant_id, id, channel, provider, sender identity, credentials_ref, status |
| `comm.conversation` | tenant_id, id, channel, customer_id, booking_id, external_thread_ref, status |
| `comm.message` | tenant_id, id, conversation_id, direction, channel, customer_id, booking_id, template_version_id, language, body_ref, author_type (user/ai_draft_approved/ai_concierge (OD-22)/automation/system/inbound), author_id, ai_action_id, status, provider_message_id, sent_at |
| `comm.message_template`, `comm.template_version` | tenant_id, id, key, channel, status / language, body, variables schema, provider_approval_status (`23` §9), version |
| `comm.notification` | tenant_id, id, membership_id, kind, subject_ref, read_at |
| `doc.file` | tenant_id, id, storage_key, classification, content_type, size, sha256, retention_class, uploaded_by, subject_ref, upload_status (`23` §8b) |
| `doc.file_access_log` | tenant_id, file_id, accessed_by, purpose, at — append-only |
| `doc.document_template`, `doc.template_version` | tenant_id, id, kind (voucher/invoice/receipt/itinerary/quote/name_board/supplier_confirmation/manifest), status / language, version, body |
| `doc.generated_document` | tenant_id, id, kind, template_version_id, subject_ref, input_snapshot_hash, file_id, number (for invoices, gap-free per tenant series if required) |

### integ, intake, wf, ai
| Table | Defining columns |
|---|---|
| `integ.integration` | tenant_id, id, provider, kind (source/channel/payment/data), status, config (validated), credentials_ref, field_ownership_policy_id, rate_limit, health, last_success_at, last_error_at |
| `integ.external_record` | tenant_id, id, integration_id, provider, record_type, external_id, payload_hash, payload_enc_ref, normalized (validated JSON), canonical_type, canonical_id, sync_state, last_synced_at, last_error — UNIQUE (tenant_id, provider, record_type, external_id) |
| `integ.external_record_version` | tenant_id, external_record_id, version, payload_hash, received_at — append-only |
| `integ.field_ownership_policy` | tenant_id, id, provider, rules (field path → owner provider/travel_os/shared + conflict strategy) |
| `integ.sync_run` | tenant_id, id, integration_id, kind (webhook/poll/import/manual), started_at, finished_at, stats, status, error |
| `integ.webhook_inbox` | tenant_id, id, integration_id, received_at, size_bytes, signature_valid, idempotency_key — UNIQUE (integration_id, idempotency_key), raw_ref (quarantine store until verified), processed_at, status (`23` §12) |
| `intake.intake_item` | tenant_id, id, source_kind (provider/email/whatsapp/upload/paste/form/api/manual), source_authenticated (set by the hub only), source_ref, idempotency_key (UNIQUE per tenant), intent (NEW/AMEND/CANCEL/UNKNOWN), target_booking_id, status, received_at |
| `intake.extraction` | tenant_id, id, intake_item_id, method (deterministic/ai), model/prompt version, fields (with per-field confidence + evidence), created_at |
| `intake.proposal` | tenant_id, id, intake_item_id, intent, target_booking_id, proposed_changes, duplicate_candidates, overall_confidence, status, reviewed_by, committed_booking_id |
| `wf.automation_policy` | tenant_id, id, trigger (event type + conditions), action (typed action + params), risk_class, approved_by, status (`23` §15), version |
| `wf.workflow_run` | tenant_id, id, policy_id / built-in, trigger_event_id, status, steps |
| `wf.approval_request` | tenant_id, id, action_name, target_type, target_id, as_of_version, payload, requested_by, requested_at, reason, status (`23` §15a), decided_by, decided_at, expires_at |
| `ai.ai_run` | tenant_id, id, agent, task, model_class, provider, model, prompt_version, context_refs, input_tokens, output_tokens, cost_minor, latency_ms, outcome, membership_id (requesting user) |
| `ai.ai_action` | tenant_id, id, ai_run_id, requested_by (membership the AI acted for, or automation policy), action_name, risk_class, payload, as_of (map of referenced record → version), rationale, evidence_refs, status, expires_at, approved_by, executed_command_id, result |
| `ai.ai_approval` | tenant_id, id, ai_action_id, decided_by, decision, edited_payload, decided_at, reason |
| `ai.knowledge_source`, `ai.knowledge_chunk` | tenant_id, id, kind, title, version, status / source_id, text, embedding vector, classification |
| `ai.memory_item` | tenant_id, id, subject_type (customer/conversation), subject_id, kind, content, provenance_refs, expires_at |
| `ai.policy` | tenant_id, id, agent, allowed_actions, data_policy, budget, model_class |

## 4. Deliberate absences

- No `status` strings invented per module: every status column's allowed values come from
  `23-STATE-MACHINES.md` and are enforced by CHECK constraints.
- No provider columns (`tripperticket_id`, `intui_ref`) in core tables — only
  `integ.external_record`.
- No float money; no stored "total paid" on bookings that finance does not post (derived
  read models only).
- No shared "notes" blob carrying operational data that rules need (room numbers, flights and
  permits are typed columns).
