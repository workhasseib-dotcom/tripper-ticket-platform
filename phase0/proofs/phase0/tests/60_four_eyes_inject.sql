-- The EXECUTION-time four-eyes layer on its own: approval-time checks are bypassed by injecting (superuser,
-- triggers off) APPROVED requests whose approver IS the requester; executing them must still be refused.
\set ON_ERROR_STOP 1
SET session_replication_role = replica;
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('ab000000-0000-0000-0000-0000000000b1', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by) VALUES
  ('ab000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-0000000000b1', 'customer_payment', 'in', 100000, 'EUR', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('ab000000-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-0000000000b1', 'supplier_payable', 500, 'EUR', 'credit', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, amount_minor, amount_currency,
  reason, idempotency_key, status, requested_by, decided_by, decided_at) VALUES
  ('ab400000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund',   'ab000000-0000-0000-0000-0000000000b1', NULL, NULL, 1000, 'EUR', 'self', 'self-1', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f001', now()),
  ('ab400000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ab000000-0000-0000-0000-0000000000b1', 'ab000000-0000-0000-0000-0000000000a1', NULL, NULL, NULL, 'self', 'self-2', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f001', now()),
  ('ab400000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout',   'ab000000-0000-0000-0000-0000000000b1', NULL, NULL, 500, 'EUR', 'self', 'self-3', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f001', now()),
  ('ab400000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ab000000-0000-0000-0000-0000000000b1', NULL, 'ab000000-0000-0000-0000-0000000000e1', NULL, NULL, 'self', 'self-4', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f001', now());
RESET session_replication_role;
-- the remaining seven executable kinds: real targets on their own booking (legitimate path), then self-approved
-- requests injected for each (Y covers all 11 kinds: money review NOTE 3)
DO $$ DECLARE A constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; F1 constant uuid := 'a0000000-0000-0000-0000-00000000f001';
             bk constant uuid := 'ab000000-0000-0000-0000-0000000000b2'; c text; t uuid; BEGIN
  PERFORM set_config('app.business_entity_id', A::text, false); PERFORM set_config('app.user_id', F1::text, false);
  INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES (bk, A, 'EUR');
  PERFORM tt.record_customer_payment(bk, 100000, 'EUR');
  FOREACH c IN ARRAY ARRAY['refund_reversal','adjustment','rev_settlement','rev_adjustment','rev_supplier_cost','rev_partner_payable','rev_affiliate_payable'] LOOP
    t := CASE WHEN c = 'adjustment' THEN NULL ELSE tt_test.mx_target(c, bk) END;
    PERFORM set_config('session_replication_role', 'replica', true);
    INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, amount_minor, amount_currency,
      reason, idempotency_key, status, requested_by, decided_by, decided_at)
    VALUES (gen_random_uuid(), A, CASE WHEN c = 'adjustment' THEN 'adjustment' ELSE 'reversal' END, bk,
      CASE WHEN c = 'refund_reversal' THEN t END, CASE WHEN c LIKE 'rev\_%' THEN t END,
      CASE WHEN c = 'adjustment' THEN 500 END, CASE WHEN c = 'adjustment' THEN 'EUR' END,
      'self', 'self-' || c, 'APPROVED', F1, F1, now());
    PERFORM set_config('session_replication_role', 'origin', true);
  END LOOP;
  PERFORM set_config('app.business_entity_id', '', false); PERFORM set_config('app.user_id', '', false);
END $$;
