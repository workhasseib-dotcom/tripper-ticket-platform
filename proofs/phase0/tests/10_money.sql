-- MONEY INTEGRITY GATE — runs as tt_app (no BYPASSRLS). Amounts in EUR cents.
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set FIN1 '''a0000000-0000-0000-0000-00000000f001'''
\set FIN2 '''a0000000-0000-0000-0000-00000000f002'''
\set BK '''a1000000-0000-0000-0000-000000000001'''
SET app.business_entity_id = :A;
SET app.user_id = :FIN1;
SELECT tt_test.check(current_user = 'tt_app', 'M0 running as tt_app');

-- M1 payment received ------------------------------------------------------------
SELECT tt.record_customer_payment(:BK, 100000, 'EUR') AS pay1 \gset
SELECT tt_test.check((SELECT received = 100000 AND refunded = 0 AND net_received = 100000
                      FROM tt.v_booking_cash WHERE booking_id = :BK), 'M1 payment received: net 1000.00');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.financial_entry WHERE booking_id = :BK),
                     'M1 receipts create no ledger refund rows');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.v_refund_reconciliation), 'M1 reconciliation clean');

-- M2 refund (collected 600.00 → refundable 400.00) ------------------------------------
SELECT tt.request('refund', :BK, NULL, 30000, 'EUR', 'client asked', 'rf-1') AS rq1 \gset
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rq1'),
       '%four-eyes%', 'M2 self-approval of a refund is refused');
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rq1') AS ref1 \gset
SELECT tt_test.check((SELECT refunded = 30000 AND net_received = 70000 FROM tt.v_booking_cash WHERE booking_id = :BK),
       'M2 refund 300.00: net received 700.00');
SELECT tt_test.check((SELECT count(*) = 1 FROM tt.financial_entry WHERE payment_record_id = :'ref1'
                      AND entry_type = 'refund' AND direction = 'debit' AND amount_minor = 30000),
       'M2 exactly one derived ledger refund row');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.v_refund_reconciliation), 'M2 reconciliation clean');

-- M3 partial + multiple refunds and the cap -------------------------------------------
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 10000, 'EUR', 'partial 2', 'rf-2') AS rq2 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rq2') AS ref2 \gset
SELECT tt_test.check((SELECT refunded = 40000 AND net_received = 60000 FROM tt.v_booking_cash WHERE booking_id = :BK),
       'M3 second partial refund 100.00: refunded 400.00, net 600.00');
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 1, 'EUR', 'over cap', 'rf-3') AS rq3 \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rq3'),
       '%exceeds refundable excess%', 'M3 refund beyond refundable excess is refused');
SELECT tt_test.check((SELECT status = 'PENDING' FROM tt.finance_request WHERE id = :'rq3'),
       'M3 failed approval rolled back (request still PENDING)');

-- M4 refund reversal (refund 1 was recorded in error) ------------------------------------
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK, :'ref1', NULL, NULL, 'refund 1 bounced back', 'rv-1') AS rv1 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rv1') AS rev1 \gset
SELECT tt_test.check((SELECT refunded = 10000 AND net_received = 90000 AND received = 100000
                      FROM tt.v_booking_cash WHERE booking_id = :BK),
       'M4 refund reversal restores net received (900.00) and refunded total (100.00)');
SELECT tt_test.check((SELECT count(*) = 1 FROM tt.financial_entry e
                      JOIN tt.financial_entry o ON o.id = e.reversal_of
                      WHERE o.payment_record_id = :'ref1' AND e.payment_record_id = :'rev1'
                        AND e.direction = 'credit' AND e.amount_minor = 30000),
       'M4 ledger reversal row derived, linked to the original refund entry');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.v_refund_reconciliation),
       'M4 reconciliation clean after refund reversal');

-- M5 duplicate reversal -------------------------------------------------------------------
SET app.user_id = :FIN1;
SELECT tt_test.check(tt.request('reversal', :BK, :'ref1', NULL, NULL, 'refund 1 bounced back', 'rv-1') = :'rv1',
       'M5 idempotent replay (same key) returns the same request');
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rv1'),
       '%already APPROVED%', 'M5 re-approving an executed request is refused');
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK, :'ref1', NULL, NULL, 'duplicate attempt', 'rv-1-dup') AS rvdup \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rvdup'),
       '%duplicate key%reverses_payment_id%', 'M5 second reversal of the same refund is refused');
SELECT tt_test.check((SELECT count(*) = 1 FROM tt.payment_record WHERE reverses_payment_id = :'ref1'),
       'M5 still exactly one reversal row');

-- M6 reversal of a reversal ------------------------------------------------------------------
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK, :'rev1', NULL, NULL, 'reverse the reversal', 'rv-rv') AS rvrv \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rvrv'),
       '%reversal can never be reversed%', 'M6 reversing a reversal is refused');

-- M7 bypass attempts -------------------------------------------------------------------------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,payment_record_id,posted_by) VALUES (gen_random_uuid(),%L,%L,'refund',
  500,'EUR','debit',%L,%L)$q$, :A, :BK, :'ref2', :FIN2),
  '%derived from payment_record only%', 'M7 direct ledger refund insert is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,payment_record_id,reversal_of,posted_by) SELECT gen_random_uuid(),%L,%L,'refund',
  amount_minor,'EUR','credit',%L,id,%L FROM tt.financial_entry WHERE payment_record_id=%L$q$, :A, :BK, :'ref2', :FIN2, :'ref2'),
  '%derived from payment_record only%', 'M7 ledger-only reversal of a refund is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,
  amount_minor,amount_currency,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L)$q$,
  :A, :BK, :FIN1, :FIN2), '%APPROVED finance_request%', 'M7 refund without an approved request is refused');
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 500, 'EUR', 'spoof', 'rf-spoof') AS rqs \gset
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :FIN2, :'rqs'),
  '%decided_by must be the session user%', 'M7 approving as someone else (spoofed decided_by) is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,
  amount_minor,amount_currency,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',
  500,'EUR',%L,%L,%L)$q$, :A, :BK, :'rqs', :FIN1, :FIN2),
  '%approved_by must be the session user%', 'M7 refund row with a spoofed approver is refused');
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET amount_minor = 999999 WHERE id=%L$q$, :'rqs'),
  '%permission denied%', 'M7 changing a pending request amount is refused (column-level grant; trigger is the second layer)');

-- M8 supplier payouts can never touch customer cash ---------------------------------------------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,
  amount_minor,amount_currency,recorded_by) VALUES (gen_random_uuid(),%L,%L,'supplier_payout','out',100,'EUR',%L)$q$, :A, :BK, :FIN1),
  '%must be customer cash%', 'M8 a payment_record row of kind supplier_payout is rejected');
SELECT tt_test.check((SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'payment_record_kind_check')
                     = 'CHECK ((kind = ANY (ARRAY[''customer_payment''::text, ''customer_refund''::text])))',
       'M8 payment_record kinds are customer cash only (constraint definition)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,payment_record_id,posted_by,approved_by,finance_request_id)
  VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L,%L)$q$, :A, :BK, :'pay1', :FIN1, :FIN2, :'rqs'),
  '%only refund entries may reference a payment_record%', 'M8 a settlement cannot reference a customer payment_record');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,posted_by) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L)$q$, :A, :BK, :FIN1),
  '%four-eyes%', 'M8 a settlement without four-eyes approval is refused');
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,posted_by,approved_by,finance_request_id)
  VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :FIN1, :FIN2, :'rqs'),
  '%matching APPROVED four-eyes%', 'M8 a settlement citing a pending/non-payout request is refused');
SELECT net_received AS net_before FROM tt.v_booking_cash WHERE booking_id = :BK \gset
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 25000, 'EUR', 'pay hotel', 'po-1') AS po1 \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status = 'APPROVED', decided_by = :FIN2, decided_at = now() WHERE id = :'po1';
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  posted_by,approved_by,finance_request_id)
VALUES (gen_random_uuid(), :A, :BK, 'settlement', 25000, 'EUR', 'credit', :FIN1, :FIN2, :'po1');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,
  amount_minor,amount_currency,direction,posted_by,approved_by,finance_request_id)
  VALUES (gen_random_uuid(),%L,%L,'settlement',25000,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :FIN1, :FIN2, :'po1'),
  '%already executed%', 'M8 an approved payout request executes only once');
SELECT tt_test.check((SELECT net_received = :net_before AND received = 100000 FROM tt.v_booking_cash WHERE booking_id = :BK),
       'M8 an approved supplier settlement leaves customer received/refunded/net unchanged');

-- M9 immutability ---------------------------------------------------------------------------------
SELECT tt_test.expect_fail(format('UPDATE tt.payment_record SET amount_minor = 1 WHERE id = %L', :'pay1'),
       '%permission denied%', 'M9 tt_app cannot UPDATE payment_record');
SELECT tt_test.expect_fail(format('DELETE FROM tt.financial_entry WHERE payment_record_id = %L', :'ref1'),
       '%permission denied%', 'M9 tt_app cannot DELETE ledger rows');
SELECT tt_test.expect_fail(format('DELETE FROM tt.finance_request WHERE id = %L', :'rq1'),
       '%permission denied%', 'M9 tt_app cannot DELETE finance requests');
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='REJECTED', decided_by=%L WHERE id=%L$q$, :FIN2, :'rq1'),
       '%already decided%', 'M9 a decided request cannot be changed');

-- M10 failed write / rollback ---------------------------------------------------------------------
\set BK3 '''a3000000-0000-0000-0000-000000000003'''
SET app.user_id = :FIN1;
SELECT tt.record_customer_payment(:BK3, 5000, 'EUR') AS pay3 \gset
SELECT count(*) AS n_pay_before FROM tt.payment_record \gset
SELECT count(*) AS n_fe_before FROM tt.financial_entry \gset
SELECT count(*) AS n_audit_before FROM tt.audit_event \gset
BEGIN;
SELECT tt.request('refund', :BK3, NULL, 2000, 'EUR', 'will roll back', 'rf-rb') AS rqrb \gset
SET LOCAL app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rqrb');
ROLLBACK;   -- e.g. the connection or a later statement failed
SELECT tt_test.check((SELECT count(*) FROM tt.payment_record) = :n_pay_before
                 AND (SELECT count(*) FROM tt.financial_entry) = :n_fe_before
                 AND (SELECT count(*) FROM tt.audit_event) = :n_audit_before
                 AND NOT EXISTS (SELECT 1 FROM tt.finance_request WHERE idempotency_key = 'rf-rb'),
       'M10 rolled-back refund leaves no payment, ledger, audit or request rows');
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'USD')$q$, :BK3),
       '%must equal booking sell currency%', 'M10 failing trigger (currency) aborts the whole write');
SELECT tt_test.check((SELECT count(*) FROM tt.payment_record) = :n_pay_before
                 AND (SELECT count(*) FROM tt.audit_event) = :n_audit_before,
       'M10 no partial rows after a failed statement');

-- M11 bounced customer payment (payment reversal) ---------------------------------------------------
SELECT tt.request('reversal', :BK3, :'pay3', NULL, NULL, 'bank returned payment', 'rv-pay3') AS rvp \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rvp');
SELECT tt_test.check((SELECT received = 0 AND refunded = 0 AND net_received = 0 FROM tt.v_booking_cash WHERE booking_id = :BK3),
       'M11 payment reversal nets received to zero; no refund recorded');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.financial_entry WHERE booking_id = :BK3),
       'M11 payment reversal creates no ledger refund rows');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.v_refund_reconciliation), 'M11 reconciliation clean');
SELECT tt_test.check((SELECT count(*) FROM tt.audit_event WHERE action LIKE 'payment_record.%') =
                     (SELECT count(*) FROM tt.payment_record),
       'M12 every payment/refund/reversal is audited exactly once');

-- M13–M17: attacks from the independent money review --------------------------------------------
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,amount_minor,
  amount_currency,reason,idempotency_key,requested_by) VALUES (gen_random_uuid(),%L,'refund',%L,100,'EUR','x','spoof-rq',%L)$q$,
  :A, :BK, :FIN2), '%requested_by must be the session user%', 'M13 creating a request in someone else''s name is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,amount_minor,
  amount_currency,reason,idempotency_key,requested_by,status,decided_by) VALUES (gen_random_uuid(),%L,'refund',%L,100,'EUR','x',
  'pre-approved',%L,'APPROVED',%L)$q$, :A, :BK, :FIN1, :FIN1),
  '%must be created PENDING%', 'M13 creating an already-approved request is refused');
SET app.user_id = 'b0000000-0000-0000-0000-00000000b001';
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 100, 'EUR', 'x', 'non-member')$q$, :BK),
  '%not an active member%', 'M13 a non-member cannot open requests in this entity');
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$SELECT tt.request('reversal', %L, %L, NULL, NULL, 'replay other payload', 'rf-1')$q$, :BK, :'ref2'),
  '%different payload%', 'M14 reusing an idempotency key with a different payload is refused');
-- M15 an executed payment-reversal approval cannot be reused on another table / target
SET app.user_id = :FIN2;
SELECT id AS settle1 FROM tt.financial_entry WHERE finance_request_id = :'po1' \gset
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,
  amount_currency,direction,reversal_of,posted_by,approved_by,finance_request_id)
  VALUES (gen_random_uuid(),%L,%L,'settlement',25000,'EUR','debit',%L,%L,%L,%L)$q$, :A, :BK, :'settle1', :FIN1, :FIN2, :'rv1'),
  '%must target exactly the entry%', 'M15 a payment-reversal approval cannot reverse a ledger settlement');
-- M16 a ledger reversal needs its own approval naming exactly that entry, and executes once
SET app.user_id = :FIN1;
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
VALUES ('c0000000-0000-0000-0000-00000000e001', :A, 'reversal', :BK, :'settle1', 'settlement to wrong hotel', 'rv-settle-1', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2, decided_at=now() WHERE id='c0000000-0000-0000-0000-00000000e001';
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,
  posted_by,approved_by,finance_request_id)
VALUES (gen_random_uuid(), :A, :BK, 'settlement', 25000, 'EUR', 'debit', :'settle1', :FIN1, :FIN2, 'c0000000-0000-0000-0000-00000000e001');
SELECT tt_test.check((SELECT executed_at IS NOT NULL FROM tt.finance_request WHERE id='c0000000-0000-0000-0000-00000000e001'),
       'M16 an approved ledger reversal executes and is marked executed');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,
  direction,amount_minor,amount_currency,reverses_payment_id,finance_request_id,recorded_by,approved_by)
  VALUES (gen_random_uuid(),%L,%L,'customer_payment','out',100000,'EUR',%L,%L,%L,%L)$q$, :A, :BK, :'pay1',
  'c0000000-0000-0000-0000-00000000e001', :FIN1, :FIN2),
  '%reversal must match its reversal request%', 'M16 the same approval cannot also reverse a customer payment');
-- M17 payout rows are bound to the approved amount and currency
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 1, 'EUR', 'tiny approval', 'po-tiny') AS potiny \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2, decided_at=now() WHERE id=:'potiny';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,
  amount_currency,direction,posted_by,approved_by,finance_request_id)
  VALUES (gen_random_uuid(),%L,%L,'settlement',999999,'USD','credit',%L,%L,%L)$q$, :A, :BK, :FIN1, :FIN2, :'potiny'),
  '%match its request amount and currency%', 'M17 a payout for 0.01 EUR cannot execute as 9,999.99 USD');
SELECT tt_test.expect_fail(format($q$UPDATE tt.booking SET sell_currency = 'JPY' WHERE id = %L$q$, :BK),
  '%permission denied%', 'M18 booking sell currency / amounts are not app-updatable');
SELECT tt_test.expect_fail('SELECT tt.claim_request(gen_random_uuid(), ''refund'', NULL, NULL)', '%not approved or already executed%',
  'M19 claiming a non-approved request fails');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()), 'M20 reconciliation (fail-closed function) clean');

-- M21–M24: executed_at can only be set by the executing write (money re-review N1)
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'claim attack', 'rf-claim') AS rqc \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2, decided_at='1999-01-01' WHERE id=:'rqc';
SELECT tt_test.check((SELECT decided_at > now() - interval '1 minute' FROM tt.finance_request WHERE id=:'rqc'),
       'M21 decided_at is server time (a backdated value is ignored)');
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET executed_at='2000-01-01' WHERE id=%L$q$, :'rqc'),
       '%set only by the executing%', 'M21 executed_at cannot be set by a direct UPDATE');
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$SELECT tt.claim_request(%L, 'refund', NULL, NULL)$q$, :'rqc'),
       '%set only by the executing%', 'M21 the requester cannot mark an approved request executed via claim_request');
SELECT tt_test.check((SELECT executed_at IS NULL FROM tt.finance_request WHERE id=:'rqc'), 'M21 request still unexecuted after the attacks');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'supplier_cost',100,'EUR','credit',%L,%L)$q$, :A, :BK, :FIN1, :'rqc'),
       '%never cite a finance_request%', 'M22 a system posting cannot squat an approved request id');
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET decided_by=%L WHERE id=%L$q$, :FIN2, :'rqs'),
       '%only together with the status%', 'M23 decision columns cannot be pre-filled on a pending request');
SELECT tt_test.check((SELECT count(*) FROM tt.audit_event WHERE resource_id = :'rqc' AND action = 'finance_request.approved') = 1,
       'M24 approvals are audited');
SELECT tt_test.check((SELECT count(*) FROM tt.audit_event WHERE resource_id = :'rv1' AND action = 'finance_request.execute') = 1,
       'M24 executions are audited');
-- M25 a suspended member cannot approve
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'suspended approver', 'rf-susp') AS rqsu \gset
SET app.user_id = 'a0000000-0000-0000-0000-00000000f003';
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by='a0000000-0000-0000-0000-00000000f003' WHERE id=%L$q$, :'rqsu'),
       '%not an active member%', 'M25 a SUSPENDED member cannot approve');

-- M26 INSERT … ON CONFLICT DO NOTHING cannot forge execution (final money review B1)
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK3, NULL, 100, 'EUR', 'on-conflict attack', 'rf-oc') AS rqoc \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'on-conflict payout', 'po-oc') AS pooc \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rqoc', :'pooc');
SELECT tt.record_customer_payment(:BK3, 1000, 'EUR') AS pay3b \gset
INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by)
VALUES (:'pay3b', :A, :BK3, 'customer_refund', 'out', 100, 'EUR', :'rqoc', :FIN1, :FIN2) ON CONFLICT DO NOTHING;
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by,approved_by,finance_request_id)
VALUES (:'settle1', :A, :BK, 'settlement', 100, 'EUR', 'credit', :FIN1, :FIN2, :'pooc') ON CONFLICT DO NOTHING;
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'rqoc', :'pooc')),
       'M26 a skipped ON CONFLICT insert does not mark the request executed');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.audit_event WHERE resource_id IN (:'rqoc', :'pooc') AND action = 'finance_request.execute'),
       'M26 no execution is audited for a skipped insert');
INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by)
VALUES (gen_random_uuid(), :A, :BK3, 'customer_refund', 'out', 100, 'EUR', :'rqoc', :FIN1, :FIN2);
SELECT tt_test.check((SELECT executed_at IS NOT NULL FROM tt.finance_request WHERE id = :'rqoc'),
       'M26 the real execution then succeeds and is claimed');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.v_request_execution_mismatch),
       'M27 every executed request has exactly one executing row, and vice versa');
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'to be cancelled', 'rf-cancel') AS rqcx \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='CANCELLED', decided_by=%L WHERE id=%L$q$, :FIN2, :'rqcx'),
       '%only the requester can cancel%', 'M28 only the requester can cancel a request');

-- M29 a receipt can never cite (and so never claim) a request (money confirmation N1)
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'receipt attack', 'rf-rcpt') AS rqr \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'receipt attack payout', 'po-rcpt') AS por \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rqr', :'por');
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,
  amount_currency,finance_request_id,recorded_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','in',1,'EUR',%L,%L)$q$, :A, :BK, :'rqr', :FIN1),
  '%receipts never cite a finance_request%', 'M29 a receipt citing an approved refund request is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,
  amount_currency,finance_request_id,recorded_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','in',1,'EUR',%L,%L)$q$, :A, :BK, :'por', :FIN1),
  '%receipts never cite a finance_request%', 'M29 a receipt citing an approved payout request is refused');
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'rqr', :'por')),
  'M29 both requests remain unexecuted');
SELECT tt_test.check((SELECT pg_get_constraintdef(oid) LIKE '%finance_request_id IS NULL%' FROM pg_constraint
                      WHERE conname = 'payment_record_request_citation'), 'M29 CHECK: receipts never cite a request');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()), 'M30 kind-aware execution reconciliation clean');


-- M31 a request of one kind can never be executed by a row of another kind (two independent layers:
--     the BEFORE guard's kind match and the AFTER claim's kind binding; mutation-tested separately)
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'cross-kind payout', 'po-xk') AS poxk \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'cross-kind refund', 'rf-xk') AS rfxk \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'poxk', :'rfxk');
SELECT tt_test.expect_fail_any(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,
  amount_currency,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$,
  :A, :BK, :'poxk', :FIN1, :FIN2), ARRAY['%refund must match its refund request exactly%', '%not approved or already executed%'],
  'M31 a customer refund cannot execute an approved PAYOUT request');
SELECT tt_test.expect_fail_any(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$,
  :A, :BK, :FIN1, :FIN2, :'rfxk'), ARRAY['%matching APPROVED four-eyes%', '%not approved or already executed%'],
  'M31 a supplier settlement cannot execute an approved REFUND request');
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'poxk', :'rfxk'))
                 AND NOT EXISTS (SELECT 1 FROM tt.payment_record WHERE finance_request_id IN (:'poxk', :'rfxk'))
                 AND NOT EXISTS (SELECT 1 FROM tt.financial_entry WHERE finance_request_id IN (:'poxk', :'rfxk')),
       'M31 both requests remain unexecuted and nothing was written');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()), 'M31 execution reconciliation still clean');

-- M32 four-eyes binding at execution (money confirmation B2 a–e) ------------------------------
\set PRI '''a0000000-0000-0000-0000-00000000f004'''
\set FIN3 '''a0000000-0000-0000-0000-00000000f003'''
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'four-eyes a', 'rf-4e-a') AS rq4a \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'four-eyes c', 'rf-4e-c') AS rq4c \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'four-eyes d', 'po-4e-d') AS po4d \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'four-eyes e', 'po-4e-e') AS po4e \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rq4a', :'po4e');
SET app.user_id = :PRI;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:PRI WHERE id IN (:'rq4c', :'po4d');
-- (a) a third active member executes FIN2's approval, naming themself as approver
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK, :'rq4a', :FIN1, :PRI),
  '%four-eyes violated%', 'M32a a third member cannot execute someone else''s approval');
-- (b) the approver executes with a recorder other than the requester
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK, :'rq4a', :PRI, :FIN2),
  '%four-eyes violated%', 'M32b recorded_by must be the requester');
-- (e) the requester executes a payout, claiming FIN2 approved it
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :FIN1, :FIN2, :'po4e'),
  '%matching APPROVED four-eyes%', 'M32e the requester cannot execute a payout in the approver''s name');
-- (c)/(d) the approver is suspended between approval and execution
SET app.user_id = :FIN2;
UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = :PRI AND business_entity_id = :A;
SET app.user_id = :PRI;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK, :'rq4c', :FIN1, :PRI),
  '%must be active members%', 'M32c a refund approved by a since-suspended approver cannot execute');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :FIN1, :PRI, :'po4d'),
  '%must be active members%', 'M32d a payout approved by a since-suspended approver cannot execute');
SET app.user_id = :FIN2;
UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = :PRI AND business_entity_id = :A;
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'rq4a', :'rq4c', :'po4d', :'po4e')),
       'M32 none of the refused executions claimed its request');

-- M33 receipts: recorder must be an ACTIVE member; recorder ids are real users -------------------
SET app.user_id = :FIN3;
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BK),
       '%recorder is not an active member%', 'M33 a SUSPENDED member cannot record a receipt');
SET app.user_id = 'a0000000-0000-0000-0000-00000000d001';
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BK),
       '%recorder is not an active member%', 'M33 a DISABLED user cannot record a receipt');
SET app.user_id = 'b0000000-0000-0000-0000-00000000b001';
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BK),
       '%recorder is not an active member%', 'M33 a member of another entity cannot record a receipt here');
SET app.user_id = '99999999-9999-9999-9999-999999999999';
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BK),
       '%recorder is not an active member%', 'M33 a non-existent user cannot record a receipt');
SELECT tt_test.check((SELECT count(*) FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
                      WHERE t.relname IN ('payment_record','financial_entry') AND c.contype = 'f'
                        AND c.confrelid = 'tt.app_user'::regclass) = 4,
       'M33 recorded_by / posted_by / approved_by reference real users (FK)');

-- M34 currency codes are ISO-4217 shaped (upper-case, three letters) -----------------------------
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.booking (id,business_entity_id,sell_currency) VALUES (gen_random_uuid(),%L,%L)$q$, :A, c),
       '%check constraint%', 'M34 booking currency ' || quote_literal(c) || ' refused')
  FROM unnest(ARRAY['eur', 'eu ', 'E1R', '€UR']) c;
SELECT tt_test.expect_fail($q$SELECT tt.request('refund', 'a1000000-0000-0000-0000-000000000001', NULL, 100, 'eur', 'x', 'rf-cur')$q$,
       '%check constraint%', 'M34 request currency must be upper-case ISO shaped');
