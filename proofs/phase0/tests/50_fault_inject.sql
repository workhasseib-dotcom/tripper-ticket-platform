-- FAULT INJECTION (superuser, disposable DB only): write inconsistent money rows that the
-- guards would never allow, so the reconciliation jobs can be proven to DETECT them.
\set ON_ERROR_STOP 1
SET session_replication_role = replica;   -- triggers (guards, derivations, FK checks) off for this session only
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES
  ('a8000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason,
  idempotency_key, status, requested_by, decided_by, decided_at, executed_at) VALUES
  -- F1 executed, but no executing row exists
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'adjustment', 'a8000000-0000-0000-0000-000000000008',
   100, 'EUR', 'fault F1', 'fault-f1', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  -- F2 a refund request "executed" by a supplier settlement (cross-kind)
  ('f2000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'a8000000-0000-0000-0000-000000000008',
   500, 'EUR', 'fault F2', 'fault-f2', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  -- F3 a refund executed by a payment row whose derived ledger row is missing
  ('f3000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'a8000000-0000-0000-0000-000000000008',
   300, 'EUR', 'fault F3', 'fault-f3', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction,
  finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000008', 'settlement', 500, 'EUR', 'credit',
   'f2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency,
  finance_request_id, recorded_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000008', 'customer_refund', 'out', 300, 'EUR',
   'f3000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
RESET session_replication_role;
