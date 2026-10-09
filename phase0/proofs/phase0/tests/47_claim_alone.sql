-- THE CLAIM LAYER ON ITS OWN (superuser, disposable DB, one transaction that is rolled back): the BEFORE-insert
-- guards are switched off, so only the AFTER-insert claim (claim_request, bound to kind and target) stands between
-- an executing row and an approved request of another kind or target. Every row below must still be refused.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL session_replication_role = replica;   -- fixtures only
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('c7000000-0000-0000-0000-0000000000b1', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR');
INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor, amount_currency, recorded_by)
SELECT id::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 'c7000000-0000-0000-0000-0000000000b1', 'customer_payment', 'in', 100000, 'EUR', 'a0000000-0000-0000-0000-00000000f001'
FROM unnest(ARRAY['c7000000-0000-0000-0000-0000000000a1','c7000000-0000-0000-0000-0000000000a2']) id;
INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
SELECT id::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 'c7000000-0000-0000-0000-0000000000b1', 'supplier_payable', 500, 'EUR', 'credit', 'a0000000-0000-0000-0000-00000000f001'
FROM unnest(ARRAY['c7000000-0000-0000-0000-0000000000e1','c7000000-0000-0000-0000-0000000000e2']) id;
INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id, target_entry_id, amount_minor, amount_currency,
  reason, idempotency_key, status, requested_by, decided_by, decided_at)
SELECT v.id::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', v.kind, 'c7000000-0000-0000-0000-0000000000b1', v.tp::uuid, v.te::uuid, v.amt, CASE WHEN v.amt IS NOT NULL THEN 'EUR' END,
  'claim', 'claim-' || v.id, 'APPROVED', 'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002', now()
FROM (VALUES
  ('c7100000-0000-0000-0000-000000000001', 'refund',     NULL, NULL, 1000),
  ('c7100000-0000-0000-0000-000000000002', 'payout',     NULL, NULL, 500),
  ('c7100000-0000-0000-0000-000000000003', 'adjustment', NULL, NULL, 500),
  ('c7100000-0000-0000-0000-000000000004', 'reversal',   'c7000000-0000-0000-0000-0000000000a1', NULL, NULL),
  ('c7100000-0000-0000-0000-000000000005', 'reversal',   'c7000000-0000-0000-0000-0000000000a2', NULL, NULL),
  ('c7100000-0000-0000-0000-000000000006', 'reversal',   NULL, 'c7000000-0000-0000-0000-0000000000e1', NULL),
  ('c7100000-0000-0000-0000-000000000007', 'reversal',   NULL, 'c7000000-0000-0000-0000-0000000000e2', NULL)
) v(id, kind, tp, te, amt);
SET LOCAL session_replication_role = origin;
ALTER TABLE tt.payment_record DISABLE TRIGGER payment_record_guard;
ALTER TABLE tt.financial_entry DISABLE TRIGGER financial_entry_guard;
SET LOCAL app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001'; SET LOCAL app.user_id = 'a0000000-0000-0000-0000-00000000f002';
-- refused by the claim alone: another kind, or the same kind with another target
SELECT tt_test.refused(tt_test.mx_sql(v.tbl, 'c7000000-0000-0000-0000-0000000000b1', v.rowtype, v.dir, v.amt, 'EUR', v.tp::uuid, v.te::uuid, v.req::uuid,
                                      'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002'),
                       ARRAY['%not approved or already executed%'], 'Z claim alone refuses ' || v.lbl, v.req::uuid)
FROM (VALUES
  ('a refund row executing a payout request',                'payment', 'customer_refund',  'out',    1000,   NULL, NULL, 'c7100000-0000-0000-0000-000000000002'),
  ('a payment reversal executing a refund request',          'payment', 'customer_payment', 'out',    100000, 'c7000000-0000-0000-0000-0000000000a1', NULL, 'c7100000-0000-0000-0000-000000000001'),
  ('a payment reversal executing a reversal of another payment', 'payment', 'customer_payment', 'out', 100000, 'c7000000-0000-0000-0000-0000000000a1', NULL, 'c7100000-0000-0000-0000-000000000005'),
  ('a payment reversal executing a ledger-entry reversal',   'payment', 'customer_payment', 'out',    100000, 'c7000000-0000-0000-0000-0000000000a1', NULL, 'c7100000-0000-0000-0000-000000000006'),
  ('a ledger reversal executing a reversal of another entry','ledger',  'supplier_payable', 'debit',  500,    NULL, 'c7000000-0000-0000-0000-0000000000e1', 'c7100000-0000-0000-0000-000000000007'),
  ('a ledger reversal executing a payment reversal request', 'ledger',  'supplier_payable', 'debit',  500,    NULL, 'c7000000-0000-0000-0000-0000000000e1', 'c7100000-0000-0000-0000-000000000004'),
  ('a ledger reversal executing a payout request',           'ledger',  'supplier_payable', 'debit',  500,    NULL, 'c7000000-0000-0000-0000-0000000000e1', 'c7100000-0000-0000-0000-000000000002'),
  ('a settlement executing an adjustment request',           'ledger',  'settlement',       'credit', 500,    NULL, NULL, 'c7100000-0000-0000-0000-000000000003'),
  ('an adjustment executing a payout request',               'ledger',  'adjustment',       'debit',  500,    NULL, NULL, 'c7100000-0000-0000-0000-000000000002')
) v(lbl, tbl, rowtype, dir, amt, tp, te, req);
-- positive control: with the same guards off, the matching row of every claim site is claimed
DO $$ DECLARE v record; BEGIN
  FOR v IN SELECT * FROM (VALUES
    ('refund',           'payment', 'customer_refund',  'out',    1000,   NULL, NULL, 'c7100000-0000-0000-0000-000000000001'),
    ('payment reversal', 'payment', 'customer_payment', 'out',    100000, 'c7000000-0000-0000-0000-0000000000a1', NULL, 'c7100000-0000-0000-0000-000000000004'),
    ('ledger reversal',  'ledger',  'supplier_payable', 'debit',  500,    NULL, 'c7000000-0000-0000-0000-0000000000e1', 'c7100000-0000-0000-0000-000000000006'),
    ('payout',           'ledger',  'settlement',       'credit', 500,    NULL, NULL, 'c7100000-0000-0000-0000-000000000002'),
    ('adjustment',       'ledger',  'adjustment',       'debit',  500,    NULL, NULL, 'c7100000-0000-0000-0000-000000000003')
  ) x(k, tbl, rowtype, dir, amt, tp, te, req) LOOP
    EXECUTE tt_test.mx_sql(v.tbl, 'c7000000-0000-0000-0000-0000000000b1', v.rowtype, v.dir, v.amt, 'EUR', v.tp::uuid, v.te::uuid, v.req::uuid,
                           'a0000000-0000-0000-0000-00000000f001', 'a0000000-0000-0000-0000-00000000f002');
    IF (SELECT executed_at IS NULL FROM tt.finance_request WHERE id = v.req::uuid) THEN
      RAISE EXCEPTION 'FAIL  Z positive control: the matching % row was not claimed', v.k; END IF;
  END LOOP;
  RAISE NOTICE 'PASS  Z positive control: with the guards off, the matching row of each of the five claim sites is claimed';
END $$;
ROLLBACK;   -- nothing of this file survives: guards back on, fixtures gone
