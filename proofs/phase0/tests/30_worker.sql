-- BACKGROUND-JOB AUTHORIZATION — runs as tt_worker.
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set BKA '''a1000000-0000-0000-0000-000000000001'''
RESET app.business_entity_id;
SELECT tt_test.check((SELECT count(*) FROM tt.booking) = 0, 'W1 job without entity context sees nothing');
SET app.business_entity_id = :A;
SELECT tt_test.check((SELECT count(*) FROM tt.booking) > 0
                 AND NOT EXISTS (SELECT 1 FROM tt.booking WHERE business_entity_id <> :A),
       'W2 job scoped to one entity sees only that entity');
-- W2b entity B holds cash, ledger and requests; a job for A reads none of them, a job without context reads nothing
SET app.business_entity_id = 'bbbbbbbb-0000-0000-0000-000000000002';
SELECT tt_test.check((SELECT count(*) FROM tt.payment_record) >= 2 AND (SELECT count(*) FROM tt.financial_entry) >= 1
                 AND (SELECT count(*) FROM tt.finance_request) >= 2,
       'W2b precondition: entity B has payment records, ledger entries and finance requests (worker, B context)');
SET app.business_entity_id = :A;
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.payment_record WHERE business_entity_id <> :A)
                 AND NOT EXISTS (SELECT 1 FROM tt.financial_entry WHERE business_entity_id <> :A)
                 AND NOT EXISTS (SELECT 1 FROM tt.finance_request WHERE business_entity_id <> :A)
                 AND EXISTS (SELECT 1 FROM tt.payment_record),
       'W2b a job scoped to A reads A cash and no payment record, ledger entry or finance request of another entity');
RESET app.business_entity_id;
SELECT tt_test.check((SELECT count(*) FROM tt.payment_record) + (SELECT count(*) FROM tt.financial_entry)
                   + (SELECT count(*) FROM tt.finance_request) = 0,
       'W1b a job without entity context reads no cash, ledger entry or finance request of any entity');
SET app.business_entity_id = :A;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,recorded_by)
  VALUES (gen_random_uuid(),%L,%L,'customer_payment','in',1,'EUR',gen_random_uuid())$q$, :A, :BKA),
  '%permission denied%', 'W3 worker cannot write customer cash (least privilege)');
SELECT tt_test.expect_fail(format($q$SELECT tt.approve_and_execute(gen_random_uuid())$q$),
  '%permission denied%', 'W4 worker cannot execute financial approvals');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()), 'W5 refund reconciliation job (as worker, with entity) finds no mismatch');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()), 'W9 execution reconciliation job (as worker, with entity) runs and finds no mismatch');
SELECT tt_test.expect_fail('SELECT * FROM tt.v_refund_reconciliation', '%permission denied%',
       'W9 the worker cannot read the raw refund view (it would look clean without an entity)');
SELECT tt_test.check((SELECT count(*) FROM tt.cash_risks()) >= 0, 'W10 cash-risk job (as worker, with entity) runs');
SELECT tt_test.expect_fail('SELECT * FROM tt.v_cash_risks', '%permission denied%',
       'W10 the worker cannot read the raw cash-risk view (it would read "no risk" without an entity)');
SELECT tt_test.expect_fail('SELECT * FROM tt.v_booking_cash', '%permission denied%', 'W10 the worker cannot read the raw cash view');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM unnest(ARRAY['tt.v_refund_reconciliation','tt.v_request_execution_mismatch','tt.v_booking_cash','tt.v_cash_risks']) v
                                 WHERE has_table_privilege('tt_worker', v, 'SELECT')),
       'W10 the worker holds no SELECT grant on any reconciliation or cash view (functions only)');
SELECT tt_test.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'tt' AND (p.proacl IS NULL OR p.proacl::text ~ '(^\{|,)=[A-Za-z]*X[A-Za-z]*/')),
  'W6 no function in the app schema is executable by PUBLIC');
RESET app.business_entity_id;
SELECT tt_test.expect_fail('SELECT * FROM tt.reconcile_refunds()', '%requires an entity context%',
       'W7 reconciliation without entity context fails closed (never reports "clean")');
SELECT tt_test.expect_fail('SELECT * FROM tt.reconcile_executions()', '%requires an entity context%',
       'W8 execution reconciliation without entity context fails closed');
SELECT tt_test.expect_fail('SELECT * FROM tt.cash_risks()', '%requires an entity context%',
       'W10 cash-risk report without entity context fails closed (never "no risk")');
SELECT tt_test.expect_fail('SELECT * FROM tt.v_request_execution_mismatch', '%permission denied%',
       'W8 jobs cannot read the raw execution view (must use the fail-closed function)');

SET app.business_entity_id = '99999999-0000-0000-0000-000000000009';
SELECT tt_test.expect_fail('SELECT * FROM ' || f, '%unknown entity%', 'W11 ' || f || ' refuses a non-existent entity (never an empty "clean")')
  FROM unnest(ARRAY['tt.reconcile_refunds()','tt.reconcile_executions()','tt.cash_risks()']) f;
