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
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES
  ('ae000000-0000-0000-0000-00000000000e', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason,
  idempotency_key, status, requested_by, decided_by, decided_at, executed_at)
SELECT r.id::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', r.bk::uuid, r.amt, 'EUR', r.reason, r.reason, 'APPROVED',
       'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()
FROM (VALUES
  -- F6 two refunds (3.00 + 1.00) whose ledger rows carry swapped amounts: equal totals and counts, wrong rows
  ('f6000000-0000-0000-0000-000000000006', 'ae000000-0000-0000-0000-00000000000e', 300, 'fault F6'),
  ('f9000000-0000-0000-0000-000000000009', 'ae000000-0000-0000-0000-00000000000e', 100, 'fault F6b'),
  -- F7 a 3.00 refund approval executed as a 2.00 refund (ledger mirrors the 2.00 correctly)
  ('f7000000-0000-0000-0000-000000000007', 'a8000000-0000-0000-0000-000000000008', 300, 'fault F7'),
  -- F8 a refund approved for booking a8 paid from booking ae (ledger mirrors it correctly)
  ('f8000000-0000-0000-0000-000000000008', 'a8000000-0000-0000-0000-000000000008', 400, 'fault F8')) r(id, bk, amt, reason);
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency,
  finance_request_id, recorded_by, approved_by)
SELECT p.id::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', p.bk::uuid, 'customer_refund', 'out', p.amt, 'EUR', p.req::uuid,
       'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'
FROM (VALUES ('f6a00000-0000-0000-0000-000000000006', 'ae000000-0000-0000-0000-00000000000e', 300, 'f6000000-0000-0000-0000-000000000006'),
             ('f9a00000-0000-0000-0000-000000000009', 'ae000000-0000-0000-0000-00000000000e', 100, 'f9000000-0000-0000-0000-000000000009'),
             ('f7a00000-0000-0000-0000-000000000007', 'a8000000-0000-0000-0000-000000000008', 200, 'f7000000-0000-0000-0000-000000000007'),
             ('f8a00000-0000-0000-0000-000000000008', 'ae000000-0000-0000-0000-00000000000e', 400, 'f8000000-0000-0000-0000-000000000008')) p(id, bk, amt, req);
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction,
  payment_record_id, finance_request_id, posted_by, approved_by)
SELECT gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', e.bk::uuid, 'refund', e.amt, 'EUR', 'debit', e.pay::uuid, e.req::uuid,
       'a0000000-0000-0000-0000-00000000f001', CASE WHEN e.req IS NULL THEN NULL ELSE 'a0000000-0000-0000-0000-00000000f002'::uuid END
FROM (VALUES ('ae000000-0000-0000-0000-00000000000e', 100, 'f6a00000-0000-0000-0000-000000000006', 'f6000000-0000-0000-0000-000000000006'),
             ('ae000000-0000-0000-0000-00000000000e', 300, 'f9a00000-0000-0000-0000-000000000009', 'f9000000-0000-0000-0000-000000000009'),
             ('a8000000-0000-0000-0000-000000000008', 200, 'f7a00000-0000-0000-0000-000000000007', 'f7000000-0000-0000-0000-000000000007'),
             ('ae000000-0000-0000-0000-00000000000e', 400, 'f8a00000-0000-0000-0000-000000000008', 'f8000000-0000-0000-0000-000000000008')) e(bk, amt, pay, req);
-- F9 a customer payment "reversed" by a refund-in row (wrong kind) under an executed reversal request
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by) VALUES
  ('f9b00000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'in', 1000, 'EUR',
   'a0000000-0000-0000-0000-00000000f001');
-- F10 a supplier settlement "reversed" by a second credit (same direction) under an executed reversal request
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('f1a00000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 500, 'EUR', 'credit',
   'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, reason, idempotency_key,
  status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f9c00000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e',
   'f9b00000-0000-0000-0000-000000000009', NULL, 'fault F9', 'fault-f9', 'APPROVED',
   'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f1c00000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e',
   NULL, 'f1a00000-0000-0000-0000-00000000000a', 'fault F10', 'fault-f10', 'APPROVED',
   'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency,
  reverses_payment_id, finance_request_id, recorded_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_refund', 'in', 1000, 'EUR',
   'f9b00000-0000-0000-0000-000000000009', 'f9c00000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction,
  reversal_of, finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 500, 'EUR', 'credit',
   'f1a00000-0000-0000-0000-00000000000a', 'f1c00000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('af000000-0000-0000-0000-00000000000f', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
-- F11 one refund request executed by TWO rows (the refund payment and a settlement)
-- F12 a ledger reversal of a ledger reversal (the reversal row itself has the right shape)
-- F13 a payout request executed by a settlement that is itself a reversal row
-- F14 refund ledger rows with swapped directions: totals and counts still equal
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('f1200000-0000-0000-0000-0000000000e0', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 600, 'EUR', 'debit', 'a0000000-0000-0000-0000-00000000f001'),
  ('f1300000-0000-0000-0000-0000000000e0', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'settlement', 700, 'EUR', 'credit', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, amount_minor, amount_currency,
  reason, idempotency_key, status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f1100000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'ae000000-0000-0000-0000-00000000000e', NULL, NULL, 700, 'EUR', 'fault F11', 'fault F11', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f12a0000-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', NULL, 'f1200000-0000-0000-0000-0000000000e0', NULL, NULL, 'fault F12a', 'fault F12a', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f12b0000-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', NULL, 'f1200000-0000-0000-0000-0000000000e1', NULL, NULL, 'fault F12b', 'fault F12b', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f1300000-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'ae000000-0000-0000-0000-00000000000e', NULL, NULL, 700, 'EUR', 'fault F13', 'fault F13', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f14a0000-0000-0000-0000-000000000014', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'af000000-0000-0000-0000-00000000000f', NULL, NULL, 100, 'EUR', 'fault F14a', 'fault F14a', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f14b0000-0000-0000-0000-000000000014', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'af000000-0000-0000-0000-00000000000f', 'f14a0000-0000-0000-0000-0000000000a1', NULL, NULL, NULL, 'fault F14b', 'fault F14b', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id,
  finance_request_id, recorded_by, approved_by) VALUES
  ('f1100000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_refund', 'out', 700, 'EUR', NULL, 'f1100000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f14a0000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-00000000000f', 'customer_refund', 'out', 100, 'EUR', NULL, 'f14a0000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f14b0000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-00000000000f', 'customer_refund', 'in', 100, 'EUR', 'f14a0000-0000-0000-0000-0000000000a1', 'f14b0000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, payment_record_id,
  reversal_of, finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'refund', 700, 'EUR', 'debit', 'f1100000-0000-0000-0000-0000000000a1', NULL, NULL, 'a0000000-0000-0000-0000-00000000f001', NULL),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'settlement', 700, 'EUR', 'credit', NULL, NULL, 'f1100000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f1200000-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 600, 'EUR', 'credit', NULL, 'f1200000-0000-0000-0000-0000000000e0', 'f12a0000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 600, 'EUR', 'debit', NULL, 'f1200000-0000-0000-0000-0000000000e1', 'f12b0000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'settlement', 700, 'EUR', 'debit', NULL, 'f1300000-0000-0000-0000-0000000000e0', 'f1300000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-00000000000f', 'refund', 100, 'EUR', 'credit', 'f14a0000-0000-0000-0000-0000000000a1', NULL, 'f14a0000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-00000000000f', 'refund', 100, 'EUR', 'debit', 'f14b0000-0000-0000-0000-0000000000a1', NULL, 'f14b0000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
-- F15 an adjustment request "executed" by an adjustment row that is itself a reversal
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('f1500000-0000-0000-0000-0000000000e0', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'adjustment', 800, 'EUR', 'debit', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key,
  status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f1500000-0000-0000-0000-000000000015', 'aaaaaaaa-0000-0000-0000-000000000001', 'adjustment', 'ae000000-0000-0000-0000-00000000000e', 800, 'EUR', 'fault F15', 'fault-f15', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, reversal_of,
  finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'adjustment', 800, 'EUR', 'credit', 'f1500000-0000-0000-0000-0000000000e0', 'f1500000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
-- F16 a payment reversal with the right direction but the wrong amount
-- F17 a ledger reversal with the right direction but the wrong amount
-- F18 a payout executed by a settlement on another booking
-- F20 an UNEXECUTED request cited by a row
-- F21 a refund mirrored by a ledger row in another currency (equal minor amount)
-- F22 two equal refunds on two bookings whose ledger mirrors carry each other's booking
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('a6600000-0000-0000-0000-000000000066', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR'), ('a6700000-0000-0000-0000-000000000067', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by) VALUES
  ('f1600000-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'in', 1600, 'EUR', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('f1700000-0000-0000-0000-0000000000e0', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 1700, 'EUR', 'debit', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, amount_minor, amount_currency,
  reason, idempotency_key, status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f1600000-0000-0000-0000-000000000016', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', 'f1600000-0000-0000-0000-0000000000b0', NULL, NULL, NULL, 'fault F16', 'fault F16', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f1700000-0000-0000-0000-000000000017', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', NULL, 'f1700000-0000-0000-0000-0000000000e0', NULL, NULL, 'fault F17', 'fault F17', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f1800000-0000-0000-0000-000000000018', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'ae000000-0000-0000-0000-00000000000e', NULL, NULL, 1800, 'EUR', 'fault F18', 'fault F18', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2000000-0000-0000-0000-000000000020', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'ae000000-0000-0000-0000-00000000000e', NULL, NULL, 2000, 'EUR', 'fault F20', 'fault F20', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), NULL),
  ('f2100000-0000-0000-0000-000000000021', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'ae000000-0000-0000-0000-00000000000e', NULL, NULL, 2100, 'EUR', 'fault F21', 'fault F21', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f22a0000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'a6600000-0000-0000-0000-000000000066', NULL, NULL, 2200, 'EUR', 'fault F22a', 'fault F22a', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f22b0000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'a6700000-0000-0000-0000-000000000067', NULL, NULL, 2200, 'EUR', 'fault F22b', 'fault F22b', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id,
  finance_request_id, recorded_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'out', 16, 'EUR', 'f1600000-0000-0000-0000-0000000000b0', 'f1600000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f2100000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_refund', 'out', 2100, 'EUR', NULL, 'f2100000-0000-0000-0000-000000000021', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f22a0000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'a6600000-0000-0000-0000-000000000066', 'customer_refund', 'out', 2200, 'EUR', NULL, 'f22a0000-0000-0000-0000-000000000022', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f22b0000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'a6700000-0000-0000-0000-000000000067', 'customer_refund', 'out', 2200, 'EUR', NULL, 'f22b0000-0000-0000-0000-000000000022', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, payment_record_id,
  reversal_of, finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 17, 'EUR', 'credit', NULL, 'f1700000-0000-0000-0000-0000000000e0', 'f1700000-0000-0000-0000-000000000017', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a6600000-0000-0000-0000-000000000066', 'settlement', 1800, 'EUR', 'credit', NULL, NULL, 'f1800000-0000-0000-0000-000000000018', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'settlement', 2000, 'EUR', 'credit', NULL, NULL, 'f2000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'refund', 2100, 'USD', 'debit', 'f2100000-0000-0000-0000-0000000000a1', NULL, NULL, 'a0000000-0000-0000-0000-00000000f001', NULL),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a6700000-0000-0000-0000-000000000067', 'refund', 2200, 'EUR', 'debit', 'f22a0000-0000-0000-0000-0000000000a1', NULL, NULL, 'a0000000-0000-0000-0000-00000000f001', NULL),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a6600000-0000-0000-0000-000000000066', 'refund', 2200, 'EUR', 'debit', 'f22b0000-0000-0000-0000-0000000000a1', NULL, NULL, 'a0000000-0000-0000-0000-00000000f001', NULL);
-- F23 an executed reversal request whose row reverses a DIFFERENT (correctly shaped) target
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by) VALUES
  ('f2300000-0000-0000-0000-0000000000b1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'in', 2300, 'EUR', 'a0000000-0000-0000-0000-00000000f001'),
  ('f2300000-0000-0000-0000-0000000000b2', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'in', 2300, 'EUR', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by) VALUES
  ('f2300000-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 2300, 'EUR', 'debit', 'a0000000-0000-0000-0000-00000000f001'),
  ('f2300000-0000-0000-0000-0000000000e2', 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 2300, 'EUR', 'debit', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, reason, idempotency_key,
  status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f23a0000-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', 'f2300000-0000-0000-0000-0000000000b1', NULL, 'fault F23a', 'fault-f23a', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f23b0000-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000001', 'reversal', 'ae000000-0000-0000-0000-00000000000e', NULL, 'f2300000-0000-0000-0000-0000000000e1', 'fault F23b', 'fault-f23b', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id,
  finance_request_id, recorded_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'customer_payment', 'out', 2300, 'EUR', 'f2300000-0000-0000-0000-0000000000b2', 'f23a0000-0000-0000-0000-000000000023', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, reversal_of,
  finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-00000000000e', 'supplier_cost', 2300, 'EUR', 'credit', 'f2300000-0000-0000-0000-0000000000e2', 'f23b0000-0000-0000-0000-000000000023', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
-- F24 payout request executed by an adjustment row, and an adjustment request by a settlement row (kind-aware per ledger kind)
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('f2400000-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key,
  status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f24a0000-0000-0000-0000-000000000024', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'f2400000-0000-0000-0000-0000000000b0', 500, 'EUR', 'fault F24a', 'fault-f24a', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f24b0000-0000-0000-0000-000000000024', 'aaaaaaaa-0000-0000-0000-000000000001', 'adjustment', 'f2400000-0000-0000-0000-0000000000b0', 500, 'EUR', 'fault F24b', 'fault-f24b', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2400000-0000-0000-0000-0000000000b0', 'adjustment', 500, 'EUR', 'debit', 'f24a0000-0000-0000-0000-000000000024', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2400000-0000-0000-0000-0000000000b0', 'settlement', 500, 'EUR', 'credit', 'f24b0000-0000-0000-0000-000000000024', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
-- F25 execution reconciliation is amount-, currency- and shape-aware for every original kind (money confirmation BLOCK-1)
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('f2500000-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, amount_minor, amount_currency, reason, idempotency_key,
  status, requested_by, decided_by, decided_at, executed_at) VALUES
  ('f2510000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'f2500000-0000-0000-0000-0000000000b0', 500, 'EUR', 'fault F251: payout 5.00 executed as 500.00', 'fault-f251', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2520000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'adjustment', 'f2500000-0000-0000-0000-0000000000b0', 500, 'EUR', 'fault F252: adjustment EUR executed in USD', 'fault-f252', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2530000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'f2500000-0000-0000-0000-0000000000b0', 300, 'EUR', 'fault F253: refund executed by a refund-reversal row', 'fault-f253', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2540000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'payout', 'f2500000-0000-0000-0000-0000000000b0', 700, 'EUR', 'fault F254: payout EUR executed in USD', 'fault-f254', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2550000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'adjustment', 'f2500000-0000-0000-0000-0000000000b0', 900, 'EUR', 'fault F255: adjustment 9.00 executed as 900.00', 'fault-f255', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2560000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'f2500000-0000-0000-0000-0000000000b0', 300, 'EUR', 'fault F256: control: correctly executed refund', 'fault-f256', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now()),
  ('f2570000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'refund', 'f2500000-0000-0000-0000-0000000000b0', 400, 'EUR', 'fault F257: refund EUR executed in USD', 'fault-f257', 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now(), now());
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, finance_request_id, posted_by, approved_by) VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'settlement', 50000, 'EUR', 'credit', 'f2510000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'adjustment', 500, 'USD', 'debit', 'f2520000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'settlement', 700, 'USD', 'credit', 'f2540000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'adjustment', 90000, 'EUR', 'debit', 'f2550000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, reverses_payment_id, finance_request_id, recorded_by, approved_by) VALUES
  ('f2560000-0000-0000-0000-0000000000a6', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'customer_refund', 'out', 300, 'EUR', NULL, 'f2560000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f2530000-0000-0000-0000-0000000000a3', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'customer_refund', 'in', 300, 'EUR', 'f2560000-0000-0000-0000-0000000000a6', 'f2530000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f2570000-0000-0000-0000-0000000000a7', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-0000000000b0', 'customer_refund', 'out', 400, 'USD', NULL, 'f2570000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
-- F26 an orphan refund ledger row: it cites a customer PAYMENT, not a refund (only the ledger→payment branch sees it row by row)
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('f2600000-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by) VALUES
  ('f2600000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2600000-0000-0000-0000-0000000000b0', 'customer_payment', 'in', 2600, 'EUR', 'a0000000-0000-0000-0000-00000000f001');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, payment_record_id, posted_by) VALUES
  ('f2600000-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2600000-0000-0000-0000-0000000000b0', 'refund', 2600, 'EUR', 'debit', 'f2600000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-00000000f001');
-- F27 two refunds (3.00 + 2.00) mirrored by ONE ledger row of 5.00: equal totals, different counts (the totals branch's count)
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('f2700000-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, finance_request_id, recorded_by, approved_by) VALUES
  ('f2700000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2700000-0000-0000-0000-0000000000b0', 'customer_refund', 'out', 300, 'EUR', 'f2710000-0000-0000-0000-000000000027', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
  ('f2700000-0000-0000-0000-0000000000a2', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2700000-0000-0000-0000-0000000000b0', 'customer_refund', 'out', 200, 'EUR', 'f2720000-0000-0000-0000-000000000027', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, payment_record_id, finance_request_id, posted_by, approved_by) VALUES
  ('f2700000-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'f2700000-0000-0000-0000-0000000000b0', 'refund', 500, 'EUR', 'debit', 'f2700000-0000-0000-0000-0000000000a1', 'f2710000-0000-0000-0000-000000000027', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
RESET session_replication_role;
