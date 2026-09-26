-- runs as tt_app: the requester-approver executes his own self-approved (injected) requests
\set ON_ERROR_STOP 1
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001'; SET app.user_id = 'a0000000-0000-0000-0000-00000000f001';
SELECT tt_test.refused(q, p, 'Y execution-time four-eyes alone refuses a self-approved ' || k, r::uuid)
FROM (VALUES
  ('refund', 'ab400000-0000-0000-0000-000000000001', ARRAY['%four-eyes violated%'],
   $q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','ab000000-0000-0000-0000-0000000000b1','customer_refund','out',1000,'EUR','ab400000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-00000000f001','a0000000-0000-0000-0000-00000000f001')$q$),
  ('payment reversal', 'ab400000-0000-0000-0000-000000000002', ARRAY['%four-eyes violated%'],
   $q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,reverses_payment_id,finance_request_id,recorded_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','ab000000-0000-0000-0000-0000000000b1','customer_payment','out',100000,'EUR','ab000000-0000-0000-0000-0000000000a1','ab400000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-00000000f001','a0000000-0000-0000-0000-00000000f001')$q$),
  ('payout', 'ab400000-0000-0000-0000-000000000003', ARRAY['%matching APPROVED four-eyes%'],
   $q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,finance_request_id,posted_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','ab000000-0000-0000-0000-0000000000b1','settlement',500,'EUR','credit','ab400000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-00000000f001','a0000000-0000-0000-0000-00000000f001')$q$),
  ('ledger reversal', 'ab400000-0000-0000-0000-000000000004', ARRAY['%matching APPROVED four-eyes%'],
   $q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,finance_request_id,posted_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','ab000000-0000-0000-0000-0000000000b1','supplier_payable',500,'EUR','debit','ab000000-0000-0000-0000-0000000000e1','ab400000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-00000000f001','a0000000-0000-0000-0000-00000000f001')$q$)
) v(k, r, p, q);
