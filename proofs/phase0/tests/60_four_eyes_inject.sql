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
