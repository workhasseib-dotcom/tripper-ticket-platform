-- CHECK CONSTRAINTS, each proven on its own (superuser, disposable DB): triggers are switched off
-- for this session so no guard can mask the constraint; every row violates exactly ONE CHECK.
\set ON_ERROR_STOP 1
SET session_replication_role = replica;
\set E '''aaaaaaaa-0000-0000-0000-000000000001'''
\set U '''a0000000-0000-0000-0000-00000000f001'''
SELECT tt_test.expect_fail(q, '%"' || c || '"%', 'K ' || c || ' enforced on its own')
FROM (VALUES
  ('business_entity_status_check', $q$INSERT INTO tt.business_entity (id, code, status) VALUES (gen_random_uuid(), 'K1', 'CLOSED')$q$),
  ('app_user_email_check',  $q$INSERT INTO tt.app_user (id, email) VALUES (gen_random_uuid(), 'Mixed@Case.test')$q$),
  ('app_user_status_check', $q$INSERT INTO tt.app_user (id, email, status) VALUES (gen_random_uuid(), 'k3@x.test', 'ROOT')$q$),
  ('membership_status_check', $q$INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'OWNER')$q$),
  ('booking_collected_amount_minor_check', $q$INSERT INTO tt.booking (id, business_entity_id, sell_currency, collected_amount_minor) VALUES (gen_random_uuid(), gen_random_uuid(), 'EUR', -1)$q$),
  ('finance_request_kind_check', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'gift', gen_random_uuid(), 1, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_amount_minor_check', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 0, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_status_check', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by, status)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 1, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid(), 'DONE')$q$),
  ('finance_request_check', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), NULL, NULL, 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check1', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'reversal', gen_random_uuid(), 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check2', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by, executed_at)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 1, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid(), now())$q$),
  ('payment_record_amount_minor_check', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'in', 0, 'EUR', gen_random_uuid())$q$),
  ('payment_record_amount_currency_check', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'in', 1, 'eur', gen_random_uuid())$q$),
  ('payment_record_check', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'out', 1, 'EUR', gen_random_uuid())$q$),
  ('payment_record_check1', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id, finance_request_id, recorded_by, approved_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'in', 1, 'EUR', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid())$q$),
  ('financial_entry_entry_type_check', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'bonus', 1, 'EUR', 'debit', gen_random_uuid())$q$),
  ('financial_entry_amount_minor_check', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'supplier_cost', 0, 'EUR', 'debit', gen_random_uuid())$q$),
  ('financial_entry_amount_currency_check', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'supplier_cost', 1, 'eur', 'debit', gen_random_uuid())$q$),
  ('financial_entry_direction_check', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'supplier_cost', 1, 'EUR', 'sideways', gen_random_uuid())$q$),
  ('financial_entry_check', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'refund', 1, 'EUR', 'debit', gen_random_uuid())$q$)
) t(c, q);
RESET session_replication_role;

-- UNIQUE constraints and unique indexes, each on its own (triggers off; one duplicate per test)
SET session_replication_role = replica;
SELECT tt_test.expect_fail(q, '%duplicate key%"' || c || '"%', 'U ' || c || ' enforced on its own')
FROM (VALUES
  ('business_entity_code_key', $q$INSERT INTO tt.business_entity (id, code) VALUES (gen_random_uuid(), 'TRIPPER')$q$),
  ('app_user_email_key', $q$INSERT INTO tt.app_user (id, email) VALUES (gen_random_uuid(), 'fin1@a.test')$q$),
  ('session_token_hash_key', $q$INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at)
     VALUES (gen_random_uuid(), 'tok-fin1', gen_random_uuid(), gen_random_uuid(), now())$q$),
  ('membership_user_id_business_entity_id_key', $q$INSERT INTO tt.membership (id, business_entity_id, user_id, status)
     VALUES (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f001', 'INVITED')$q$),
  ('financial_entry_one_per_payment', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, payment_record_id, posted_by)
     SELECT gen_random_uuid(), business_entity_id, booking_id, 'refund', amount_minor, amount_currency, direction, payment_record_id, posted_by
     FROM tt.financial_entry WHERE entry_type = 'refund' LIMIT 1$q$),
  ('financial_entry_reversal_of_key', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, reversal_of, posted_by)
     SELECT gen_random_uuid(), business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, reversal_of, posted_by
     FROM tt.financial_entry WHERE reversal_of IS NOT NULL AND entry_type <> 'refund' LIMIT 1$q$),
  ('payment_record_one_per_request', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, finance_request_id, recorded_by, approved_by)
     SELECT gen_random_uuid(), business_entity_id, booking_id, 'customer_refund', 'out', amount_minor, amount_currency, finance_request_id, recorded_by, approved_by
     FROM tt.payment_record WHERE kind = 'customer_refund' AND reverses_payment_id IS NULL AND finance_request_id IS NOT NULL LIMIT 1$q$),
  ('financial_entry_one_per_request', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, finance_request_id, posted_by, approved_by)
     SELECT gen_random_uuid(), business_entity_id, booking_id, 'settlement', amount_minor, amount_currency, 'credit', finance_request_id, posted_by, approved_by
     FROM tt.financial_entry WHERE entry_type = 'settlement' AND reversal_of IS NULL AND finance_request_id IS NOT NULL LIMIT 1$q$)
) t(c, q);
RESET session_replication_role;

-- foreign keys to users / entities, each on its own (triggers ON, so the RI checks run; these tables'
-- guards do not look the ids up first)
SELECT tt_test.expect_fail(q, '%violates foreign key constraint%', 'R ' || label)
FROM (VALUES
  ('user_credential.user_id → app_user', $q$INSERT INTO tt.user_credential (user_id, password_hash) VALUES (gen_random_uuid(), 'x')$q$),
  ('user_mfa.user_id → app_user', $q$INSERT INTO tt.user_mfa (user_id, totp_secret_enc, enrolled_at) VALUES (gen_random_uuid(), '\x00', now())$q$),
  ('membership.user_id → app_user', $q$INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid(), 'INVITED')$q$),
  ('membership.business_entity_id → business_entity', $q$INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES (gen_random_uuid(), gen_random_uuid(), 'e0000000-0000-0000-0000-00000000e001', 'INVITED')$q$),
  ('session.user_id → app_user', $q$INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at) VALUES (gen_random_uuid(), 'r1', gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', now())$q$),
  ('session.business_entity_id → business_entity', $q$INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at) VALUES (gen_random_uuid(), 'r2', 'a0000000-0000-0000-0000-00000000f001', gen_random_uuid(), now())$q$),
  ('booking.business_entity_id → business_entity', $q$INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES (gen_random_uuid(), gen_random_uuid(), 'EUR')$q$)
) t(label, q);

-- CHECK operands and bounds, each on its own (condition-level sweep)
SET session_replication_role = replica;
SELECT tt_test.expect_fail(q, '%"' || c || '"%', 'K ' || c || ': ' || label)
FROM (VALUES
  ('finance_request_check', 'refund without amount', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), NULL, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check', 'refund without currency', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 1, NULL, 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check', 'refund naming a payment target', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), gen_random_uuid(), 1, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check', 'payout naming a ledger target', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_entry_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'payout', gen_random_uuid(), gen_random_uuid(), 1, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check1', 'reversal carrying an amount', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, amount_minor, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'reversal', gen_random_uuid(), gen_random_uuid(), 1, 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check1', 'reversal carrying a currency', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'reversal', gen_random_uuid(), gen_random_uuid(), 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('finance_request_check1', 'reversal naming two targets', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'reversal', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('payment_record_check', 'an original REFUND recorded as money in', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, finance_request_id, recorded_by, approved_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_refund', 'in', 1, 'EUR', gen_random_uuid(), gen_random_uuid(), gen_random_uuid())$q$),
  ('payment_record_check1', 'a refund REVERSAL recorded as money out', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id, finance_request_id, recorded_by, approved_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_refund', 'out', 1, 'EUR', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid())$q$),
  ('booking_collected_amount_minor_check', 'collected above 10^15', $q$INSERT INTO tt.booking (id, business_entity_id, sell_currency, collected_amount_minor) VALUES (gen_random_uuid(), gen_random_uuid(), 'EUR', 1000000000000001)$q$),
  ('finance_request_amount_minor_check', 'above 10^15', $q$INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 1000000000000001, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid())$q$),
  ('payment_record_amount_minor_check', 'above 10^15', $q$INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'in', 1000000000000001, 'EUR', gen_random_uuid())$q$),
  ('financial_entry_amount_minor_check', 'above 10^15', $q$INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
     VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'supplier_cost', 1000000000000001, 'EUR', 'debit', gen_random_uuid())$q$)
) t(c, label, q);
-- ... and exactly 10^15 is accepted everywhere (the bound is inclusive)
INSERT INTO tt.booking (id, business_entity_id, sell_currency, collected_amount_minor) VALUES (gen_random_uuid(), gen_random_uuid(), 'EUR', 1000000000000000);
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key, requested_by)
  VALUES (gen_random_uuid(), gen_random_uuid(), 'refund', gen_random_uuid(), 1000000000000000, 'EUR', 'k', gen_random_uuid()::text, gen_random_uuid());
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
  VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'customer_payment', 'in', 1000000000000000, 'EUR', gen_random_uuid());
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
  VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'supplier_cost', 1000000000000000, 'EUR', 'debit', gen_random_uuid());
SELECT tt_test.check(true, 'K amount bound: exactly 10^15 minor units is accepted in every money column');
RESET session_replication_role;

-- R-composite: a reversal request can never target another entity's payment or ledger entry (same-tenant composite FKs)
SET session_replication_role = replica;
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
VALUES ('bf000000-0000-0000-0000-0000000000a1', 'bbbbbbbb-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'customer_payment', 'in', 100, 'EUR', 'b0000000-0000-0000-0000-00000000b001');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
VALUES ('bf000000-0000-0000-0000-0000000000e1', 'bbbbbbbb-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'supplier_cost', 100, 'EUR', 'debit', 'b0000000-0000-0000-0000-00000000b001');
RESET session_replication_role;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001'; SET app.user_id = 'a0000000-0000-0000-0000-00000000f001';
SELECT tt_test.expect_fail(q, '%violates foreign key constraint%', 'R ' || label)
FROM (VALUES
  ('finance_request.target_payment_id is same-tenant', $q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,reason,idempotency_key,requested_by)
     VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','reversal','a1000000-0000-0000-0000-000000000001','bf000000-0000-0000-0000-0000000000a1','x','r-fk-1','a0000000-0000-0000-0000-00000000f001')$q$),
  ('finance_request.target_entry_id is same-tenant', $q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
     VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','reversal','a1000000-0000-0000-0000-000000000001','bf000000-0000-0000-0000-0000000000e1','x','r-fk-2','a0000000-0000-0000-0000-00000000f001')$q$)
) t(label, q);
RESET app.business_entity_id; RESET app.user_id;
