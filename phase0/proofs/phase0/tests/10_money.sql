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
SELECT tt_test.check((SELECT action FROM tt.audit_event WHERE resource_id = :'rev1') = 'payment_record.reverse'
                 AND (SELECT action FROM tt.audit_event WHERE resource_id = :'ref1') = 'payment_record.create',
       'M4 audit names the reversal as payment_record.reverse and the refund as payment_record.create');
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
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 30001, 'EUR', 'client asked', 'rf-1')$q$, :BK),
  '%different payload%', 'M14 replaying a key with the same kind but a different amount is refused (never silently the old request)');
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
SELECT tt_test.expect_fail(format($q$UPDATE tt.booking SET collected_amount_minor = 0 WHERE id = %L$q$, :BK),
  '%permission denied%', 'M18 the collected amount (an input to the refund cap) is not app-updatable');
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


-- M31 a request of one kind can never be executed by a row of another kind. Two layers: the BEFORE
--     guard's kind match (primary, pinned by these tests) and the AFTER claim's kind binding
--     (redundant backstop: removing it alone is masked; removing both is caught here)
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

-- M39 every documented binding at execution has its own test (money confirmation NB-1) ---------
\set BK2 '''a2000000-0000-0000-0000-000000000002'''
SET app.user_id = :FIN1;
SELECT tt.record_customer_payment(:BK, 100000, 'EUR') AS pay_nb \gset
SELECT tt.request('reversal', :BK, :'pay_nb', NULL, NULL, 'nb-a reversal', 'rv-nb-a') AS rvnb \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'nb-b amount', 'rf-nb-b') AS rfnbb \gset
SELECT tt.request('refund', :BK, NULL, 100, 'USD', 'nb-b currency', 'rf-nb-bc') AS rfnbc \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'nb-c booking', 'rf-nb-c') AS rfnbx \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'nb-c payout booking', 'po-nb-c') AS ponbx \gset
SELECT tt.request('payout', :BK, NULL, 500, 'EUR', 'nb-e settlement', 'po-nb-e') AS ponbe \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rvnb', :'rfnbb', :'rfnbc', :'rfnbx', :'ponbx', :'ponbe');
-- (a) a payment reversal must copy the full original amount (FINANCE-MODEL §5.3)
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','out',1000000,'EUR',%L,%L,%L,%L)$q$,
  :A, :BK, :'pay_nb', :'rvnb', :FIN1, :FIN2),
  '%must copy booking, kind, full amount%', 'M39a a payment reversal for a different amount is refused (1000.00 reversed as 10,000.00)');
-- (b) a refund must match its request's amount and currency (STATE-MACHINES §8)
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',50000,'EUR',%L,%L,%L)$q$, :A, :BK, :'rfnbb', :FIN1, :FIN2),
  '%refund must match its refund request exactly%', 'M39b a 1.00 approval cannot execute as a 500.00 refund');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK, :'rfnbc', :FIN1, :FIN2),
  '%refund must match its refund request exactly%', 'M39b a USD approval cannot execute as an EUR refund');
-- (c) the executing row must be on the request's booking
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK2, :'rfnbx', :FIN1, :FIN2),
  '%request is for a different booking%', 'M39c a refund approved for booking X cannot be paid from booking Y');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$, :A, :BK2, :FIN1, :FIN2, :'ponbx'),
  '%matching APPROVED four-eyes%', 'M39c a payout approved for booking X cannot be posted on booking Y');
-- (e) a ledger reversal must copy the full original
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by,approved_by,finance_request_id)
VALUES (gen_random_uuid(), :A, :BK, 'settlement', 500, 'EUR', 'credit', :FIN1, :FIN2, :'ponbe');
SELECT id AS settle_nb FROM tt.financial_entry WHERE finance_request_id = :'ponbe' \gset
SET app.user_id = :FIN1;
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
VALUES ('c0000000-0000-0000-0000-00000000e0e5', :A, 'reversal', :BK, :'settle_nb', 'nb-e reversal', 'rv-nb-e', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = 'c0000000-0000-0000-0000-00000000e0e5';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',1,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK, :'settle_nb', :FIN1, :FIN2, 'c0000000-0000-0000-0000-00000000e0e5'),
  '%copy the full original%', 'M39e a 5.00 settlement cannot be "reversed" by a 0.01 debit');
-- (d) the REQUESTER is re-checked at execution too (refund and payout)
SET app.user_id = :PRI;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'nb-d refund', 'rf-nb-d') AS rfnbd \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'nb-d payout', 'po-nb-d') AS ponbd \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rfnbd', :'ponbd');
UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = :PRI AND business_entity_id = :A;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'EUR',%L,%L,%L)$q$, :A, :BK, :'rfnbd', :PRI, :FIN2),
  '%must be active members%', 'M39d a refund requested by a since-suspended requester cannot execute');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,
  direction,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',100,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :PRI, :FIN2, :'ponbd'),
  '%must be active members%', 'M39d a payout requested by a since-suspended requester cannot execute');
UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = :PRI AND business_entity_id = :A;
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request
                      WHERE id IN (:'rvnb', :'rfnbb', :'rfnbc', :'rfnbx', :'ponbx', :'rfnbd', :'ponbd', 'c0000000-0000-0000-0000-00000000e0e5')),
       'M39 none of the refused executions claimed its request');

-- M35 ledger postings without a request need an ACTIVE poster (money confirmation NB-2) ---------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
  VALUES (gen_random_uuid(),%L,%L,'partner_payable',999999,'EUR','credit',%L)$q$, :A, :BK, u),
  '%poster is not an active member%', 'M35 ledger posting refused for ' || label)
  FROM (VALUES ('a0000000-0000-0000-0000-00000000d001'::uuid, 'a DISABLED user'),
               ('a0000000-0000-0000-0000-00000000f003'::uuid, 'a SUSPENDED member'),
               ('b0000000-0000-0000-0000-00000000b001'::uuid, 'a member of another entity')) v(u, label),
       LATERAL (SELECT set_config('app.user_id', u::text, false)) s;
SET app.business_entity_id = 'cccccccc-0000-0000-0000-000000000003'; SET app.user_id = 'c0000000-0000-0000-0000-00000000c001';
SELECT tt_test.expect_fail($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
  VALUES (gen_random_uuid(),'cccccccc-0000-0000-0000-000000000003','c1000000-0000-0000-0000-000000000001','affiliate_payable',100,'EUR','credit','c0000000-0000-0000-0000-00000000c001')$q$,
  '%poster is not an active member%', 'M35 ledger posting refused for a member of a SUSPENDED entity');
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
VALUES (gen_random_uuid(), :A, :BK, 'supplier_cost', 100, 'EUR', 'debit', :FIN1);
SELECT tt_test.check(true, 'M35 an ACTIVE member still posts system rows');

-- M38 an approver is named only on approved rows (no decorative approvers) ---------------------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,recorded_by,approved_by)
  VALUES (gen_random_uuid(),%L,%L,'customer_payment','in',100,'EUR',%L,'b0000000-0000-0000-0000-00000000b001')$q$, :A, :BK, :FIN1),
  '%approver_iff_request%', 'M38 a receipt cannot name an "approver" (not even another entity''s user)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by,approved_by)
  VALUES (gen_random_uuid(),%L,%L,'supplier_cost',100,'EUR','debit',%L,%L)$q$, :A, :BK, :FIN1, :FIN2),
  '%approver_iff_request%', 'M38 a system posting cannot name an "approver"');

-- M37 payment time is server time ------------------------------------------------------------
INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,recorded_by,created_at)
VALUES ('d0000000-0000-0000-0000-0000000000d1', :A, :BK, 'customer_payment', 'in', 100, 'EUR', :FIN1, '2001-01-01');
SELECT tt_test.check((SELECT created_at > now() - interval '1 minute' FROM tt.payment_record WHERE id = 'd0000000-0000-0000-0000-0000000000d1'),
       'M37 a receipt cannot be backdated (created_at forced to server time)');

-- M36 chargeback after refunds (FINANCE-MODEL §5.8) ----------------------------------------------
\set BK9 '''a9000000-0000-0000-0000-000000000009'''
SELECT tt.record_customer_payment(:BK9, 100000, 'EUR') AS pay9 \gset
SELECT tt.request('refund', :BK9, NULL, 60000, 'EUR', 'partial refund', 'rf-9') AS rf9 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rf9') AS ref9 \gset
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK9, :'pay9', NULL, NULL, 'chargeback', 'cb-9') AS cb9 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'cb9') AS cbrow9 \gset
SELECT tt_test.check((SELECT received = 0 AND refunded = 60000 AND net_received = -60000 FROM tt.v_booking_cash WHERE booking_id = :BK9),
       'M36 chargeback after a 600.00 refund: received 0, refunded 600.00, net -600.00 (never hidden)');
SELECT tt_test.check((SELECT risk FROM tt.cash_risks() WHERE booking_id = :BK9) = 'CUSTOMER_OWES',
       'M36 the booking is reported as CUSTOMER_OWES');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.cash_risks() WHERE net_received >= 0)
                 AND NOT EXISTS (SELECT 1 FROM tt.cash_risks() WHERE booking_id = 'a3000000-0000-0000-0000-000000000003'),
       'M36 a booking with net exactly 0 (or positive) is not a cash risk');
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK9, NULL, 1, 'EUR', 'after chargeback', 'rf-9b') AS rf9b \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rf9b'),
       '%exceeds refundable excess%', 'M36 refundable excess is 0 after the chargeback: no further refund');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()) AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()),
       'M36 reconciliation clean after refund + chargeback');

-- M40 every field of the reversal-copy rule has its own test (money confirmation NB-3) -----------
SET app.user_id = :FIN1;
SELECT tt.record_customer_payment(:BK, 1000, 'EUR') AS pay40 \gset
SELECT tt.request('reversal', :BK, :'pay40', NULL, NULL, 'm40a', 'rv-40a') AS rv40a \gset
SELECT tt.request('reversal', :BK2, :'pay40', NULL, NULL, 'm40b', 'rv-40b') AS rv40b \gset
SELECT tt.request('adjustment', :BK, NULL, 300, 'EUR', 'm40c adjustment', 'adj-40c') AS adj40 \gset
SELECT tt.request('payout', :BK, NULL, 500, 'EUR', 'm40d settlement', 'po-40d') AS po40 \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rv40a', :'rv40b', :'adj40', :'po40');
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by,approved_by,finance_request_id)
VALUES ('e4000000-0000-0000-0000-0000000000a1', :A, :BK, 'adjustment', 300, 'EUR', 'debit', :FIN1, :FIN2, :'adj40'),
       ('e4000000-0000-0000-0000-0000000000d1', :A, :BK, 'settlement', 500, 'EUR', 'credit', :FIN1, :FIN2, :'po40');
SET app.user_id = :FIN1;
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by) VALUES
  ('c4000000-0000-0000-0000-0000000000c1', :A, 'reversal', :BK,  'e4000000-0000-0000-0000-0000000000a1', 'm40c', 'rv-40c', :FIN1),
  ('c4000000-0000-0000-0000-0000000000d1', :A, 'reversal', :BK,  'e4000000-0000-0000-0000-0000000000d1', 'm40d', 'rv-40d', :FIN1),
  ('c4000000-0000-0000-0000-0000000000f1', :A, 'reversal', :BK2, 'e4000000-0000-0000-0000-0000000000d1', 'm40f', 'rv-40f', :FIN1),
  ('c4000000-0000-0000-0000-0000000000a7', :A, 'reversal', :BK,  :'settle1', 'm40g target', 'rv-40g0', :FIN1);
SELECT id AS rev_of_settle1 FROM tt.financial_entry WHERE reversal_of = :'settle1' \gset
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
VALUES ('c4000000-0000-0000-0000-0000000000e7', :A, 'reversal', :BK, :'rev_of_settle1', 'm40g', 'rv-40g', :FIN1);
SELECT id AS refund_entry1 FROM tt.financial_entry WHERE payment_record_id = :'ref1' \gset
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
  VALUES (gen_random_uuid(),%L,'reversal',%L,%L,'x','rv-40-refund-entry',%L)$q$, :A, :BK, :'refund_entry1', :FIN1),
  '%reversed only through their payment%', 'M40c a ledger reversal request can never target a refund ledger row');
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2
 WHERE id IN ('c4000000-0000-0000-0000-0000000000c1','c4000000-0000-0000-0000-0000000000d1','c4000000-0000-0000-0000-0000000000f1','c4000000-0000-0000-0000-0000000000e7');
-- (a) kind: a customer payment reversed as a "refund in"
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','in',1000,'EUR',%L,%L,%L,%L)$q$,
  :A, :BK, :'pay40', :'rv40a', :FIN1, :FIN2),
  '%must copy booking, kind%', 'M40a a payment reversal must keep the kind (no chargeback recorded as a "refund in")');
-- (b) booking: booking Y reversing booking X's payment
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','out',1000,'EUR',%L,%L,%L,%L)$q$,
  :A, :BK2, :'pay40', :'rv40b', :FIN1, :FIN2),
  '%must copy booking, kind%', 'M40b a payment reversal must be on the original''s booking');
-- (c) entry type: an adjustment "reversed" by a settlement row
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',300,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4000000-0000-0000-0000-0000000000a1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000c1'),
  '%copy the full original%', 'M40c a ledger reversal must keep the entry type');
-- (d) direction: a credit "reversed" by another credit
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',500,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4000000-0000-0000-0000-0000000000d1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000d1'),
  '%copy the full original%', 'M40d a ledger reversal must have the opposite direction');
-- (e) currency: 500 EUR "reversed" by 500 USD
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',500,'USD','debit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4000000-0000-0000-0000-0000000000d1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000d1'),
  '%copy the full original%', 'M40e a ledger reversal must keep the currency');
-- (f) booking: booking Y reversing booking X's settlement
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',500,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK2, 'e4000000-0000-0000-0000-0000000000d1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000f1'),
  '%copy the full original%', 'M40f a ledger reversal must be on the original''s booking');
-- (g) a ledger reversal can never be reversed (that would silently reinstate the original)
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',25000,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, :BK, :'rev_of_settle1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000e7'),
  '%can never be reversed%', 'M40g a ledger reversal can never be reversed');
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'rv40a', :'rv40b',
                      'c4000000-0000-0000-0000-0000000000c1','c4000000-0000-0000-0000-0000000000d1','c4000000-0000-0000-0000-0000000000f1',
                      'c4000000-0000-0000-0000-0000000000e7')),
       'M40 none of the refused reversals claimed its request');
-- the legitimate reversals still work and reconcile
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,posted_by,approved_by,finance_request_id)
VALUES (gen_random_uuid(), :A, :BK, 'settlement', 500, 'EUR', 'debit', 'e4000000-0000-0000-0000-0000000000d1', :FIN1, :FIN2, 'c4000000-0000-0000-0000-0000000000d1');
INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,reverses_payment_id,finance_request_id,recorded_by,approved_by)
VALUES (gen_random_uuid(), :A, :BK, 'customer_payment', 'out', 1000, 'EUR', :'pay40', :'rv40a', :FIN1, :FIN2);
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()) AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()),
       'M40 correct payment and ledger reversals execute and reconcile clean (shape-aware execution check)');

-- M35 (cont.) a system posting is attributed to the session user only
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
  VALUES (gen_random_uuid(),%L,%L,'supplier_cost',100,'EUR','debit',%L)$q$, :A, :BK, :FIN2),
  '%posted_by must be the session user%', 'M35 an active member cannot attribute a posting to another active member');

-- M41 remaining guard branches, each on its own (systematic RAISE sweep) -------------------------
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,recorded_by)
  VALUES (gen_random_uuid(),%L,%L,'customer_payment','in',100,'EUR',%L)$q$, :A, :BK, :FIN2),
  '%recorded_by must be the session user%', 'M41 a receipt cannot be attributed to another active member');
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm41 self', 'rf-41-self') AS rq41 \gset
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :FIN1, :'rq41'),
  '%approver must differ from requester%', 'M41 self-approval by direct UPDATE is refused');
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L, executed_at=now() WHERE id=%L$q$, :FIN2, :'rq41'),
  '%executed only after approval%', 'M41 approving and marking executed in one UPDATE is refused (no execution without a row)');
SELECT tt_test.check((SELECT status = 'PENDING' AND executed_at IS NULL FROM tt.finance_request WHERE id = :'rq41'), 'M41 the request is untouched');
SELECT tt_test.expect_fail($q$SELECT tt.approve_and_execute('99999999-9999-9999-9999-999999999999')$q$,
  '%finance_request not found%', 'M41 approve_and_execute of an unknown (or other-entity) request is refused');
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'm41 payout', 'po-41') AS po41 \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'po41'),
  '%not executable in this proof%', 'M41 approve_and_execute refuses kinds it does not execute (payout needs its settlement write)');
SELECT tt_test.check((SELECT status = 'PENDING' FROM tt.finance_request WHERE id = :'po41'), 'M41 the refused payout approval rolled back');

-- M42 a second, separately approved reversal of an already reversed settlement is refused ----------
SET app.user_id = :FIN1;
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
VALUES ('c4200000-0000-0000-0000-000000000042', :A, 'reversal', :BK, 'e4000000-0000-0000-0000-0000000000d1', 'second reversal', 'rv-42', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = 'c4200000-0000-0000-0000-000000000042';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',500,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4000000-0000-0000-0000-0000000000d1', :FIN1, :FIN2, 'c4200000-0000-0000-0000-000000000042'),
  '%duplicate key%reversal_of%', 'M42 a settlement is reversed at most once, even with a second approval');
SELECT tt_test.check((SELECT executed_at IS NULL FROM tt.finance_request WHERE id = 'c4200000-0000-0000-0000-000000000042')
                 AND (SELECT count(*) = 1 FROM tt.financial_entry WHERE reversal_of = 'e4000000-0000-0000-0000-0000000000d1'),
       'M42 exactly one reversal exists and the second request stays unexecuted');

-- M43 four-eyes at execution also binds reversals of SYSTEM postings (money confirmation B-1) ------
SET app.user_id = :FIN1;
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by) VALUES
  ('e4300000-0000-0000-0000-0000000000a1', :A, :BK, 'supplier_cost', 90000, 'EUR', 'debit', :FIN1),
  ('e4300000-0000-0000-0000-0000000000c1', :A, :BK, 'partner_payable', 5000, 'EUR', 'credit', :FIN1);
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by) VALUES
  ('c4300000-0000-0000-0000-0000000000a1', :A, 'reversal', :BK, 'e4300000-0000-0000-0000-0000000000a1', 'wrong supplier cost', 'rv-43a', :FIN1),
  ('c4300000-0000-0000-0000-0000000000c1', :A, 'reversal', :BK, 'e4300000-0000-0000-0000-0000000000c1', 'wrong partner payable', 'rv-43c', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = 'c4300000-0000-0000-0000-0000000000a1';
SET app.user_id = :PRI;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:PRI WHERE id = 'c4300000-0000-0000-0000-0000000000c1';
-- (a) the requester executes alone, naming themself as approver
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'supplier_cost',90000,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4300000-0000-0000-0000-0000000000a1', :FIN1, :FIN1, 'c4300000-0000-0000-0000-0000000000a1'),
  '%matching APPROVED four-eyes%', 'M43a the requester cannot execute a system-posting reversal alone');
-- (b) a third active member executes someone else's approval
SET app.user_id = :PRI;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'supplier_cost',90000,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4300000-0000-0000-0000-0000000000a1', :FIN1, :PRI, 'c4300000-0000-0000-0000-0000000000a1'),
  '%matching APPROVED four-eyes%', 'M43b a third member cannot execute a system-posting reversal approved by someone else');
-- (c) the approver is suspended between approval and execution
SET app.user_id = :FIN2;
UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = :PRI AND business_entity_id = :A;
SET app.user_id = :PRI;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'partner_payable',5000,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4300000-0000-0000-0000-0000000000c1', :FIN1, :PRI, 'c4300000-0000-0000-0000-0000000000c1'),
  '%must be active members%', 'M43c a system-posting reversal approved by a since-suspended approver cannot execute');
SET app.user_id = :FIN2;
UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = :PRI AND business_entity_id = :A;
-- (d) the legitimate execution by the approver succeeds and reconciles
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,posted_by,approved_by,finance_request_id)
VALUES (gen_random_uuid(), :A, :BK, 'supplier_cost', 90000, 'EUR', 'credit', 'e4300000-0000-0000-0000-0000000000a1', :FIN1, :FIN2, 'c4300000-0000-0000-0000-0000000000a1');
SELECT tt_test.check((SELECT executed_at IS NOT NULL FROM tt.finance_request WHERE id = 'c4300000-0000-0000-0000-0000000000a1')
                 AND (SELECT executed_at IS NULL FROM tt.finance_request WHERE id = 'c4300000-0000-0000-0000-0000000000c1')
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()) AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()),
       'M43d the approved system-posting reversal executes once, the refused one stays unexecuted, reconciliation clean');

-- M40c (cont.) a refund-REVERSAL ledger row is not a reversal target either
SET app.user_id = :FIN1;
SELECT id AS refund_rev_entry FROM tt.financial_entry WHERE payment_record_id = :'rev1' \gset
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
  VALUES (gen_random_uuid(),%L,'reversal',%L,%L,'x','rv-40-refund-rev-entry',%L)$q$, :A, :BK, :'refund_rev_entry', :FIN1),
  '%reversed only through their payment%', 'M40c a ledger reversal request can never target a refund-reversal ledger row');

-- M44 payout / adjustment bindings, each field in each direction (money confirmation BLK-1) ---------
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 1, 'EUR', 'm44 up', 'po-44a') AS p44a \gset
SELECT tt.request('payout', :BK, NULL, 100, 'EUR', 'm44 cur', 'po-44b') AS p44b \gset
SELECT tt.request('payout', :BK, NULL, 500, 'EUR', 'm44 down', 'po-44c') AS p44c \gset
SELECT tt.request('adjustment', :BK, NULL, 300, 'EUR', 'm44 adj', 'adj-44d') AS a44d \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'p44a', :'p44b', :'p44c', :'a44d');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,%L,%s,%L,'credit',%L,%L,%L)$q$, :A, :BK, t, amt, cur, :FIN1, :FIN2, r),
  '%match its request amount and currency%', 'M44 ' || label)
  FROM (VALUES ('settlement', 999999, 'EUR', :'p44a'::uuid, 'a 0.01 EUR payout cannot execute as 9,999.99 EUR (amount only, up)'),
               ('settlement', 100,    'USD', :'p44b'::uuid, 'a 1.00 EUR payout cannot execute as 1.00 USD (currency only)'),
               ('settlement', 1,      'EUR', :'p44c'::uuid, 'a 5.00 EUR payout cannot execute as 0.01 EUR (amount only, down)'),
               ('adjustment', 301,    'EUR', :'a44d'::uuid, 'a 3.00 EUR adjustment cannot execute as 3.01 EUR')) v(t, amt, cur, r, label);
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'p44a', :'p44b', :'p44c', :'a44d')),
       'M44 none of the refused executions claimed its request');

-- M45 exact-amount rules in the other direction too (money confirmation BLK-2) ---------------------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','out',1,'EUR',%L,%L,%L,%L)$q$,
  :A, :BK, :'pay_nb', :'rvnb', :FIN1, :FIN2),
  '%must copy booking, kind, full amount%', 'M45 a payment reversal SMALLER than the original is refused (1000.00 reversed as 0.01)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',500000,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK, :'settle_nb', :FIN1, :FIN2, 'c0000000-0000-0000-0000-00000000e0e5'),
  '%copy the full original%', 'M45 a ledger reversal LARGER than the original is refused (5.00 reversed as 5,000.00)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',1,'EUR',%L,%L,%L)$q$, :A, :BK, :'rfnbb', :FIN1, :FIN2),
  '%refund must match its refund request exactly%', 'M45 a refund SMALLER than approved is refused (1.00 approved, 0.01 paid)');
-- a refund reversal smaller than the refund (fresh booking)
SET app.user_id = :FIN1;
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('a4500000-0000-0000-0000-000000000045', :A, 'EUR');
SELECT tt.record_customer_payment('a4500000-0000-0000-0000-000000000045', 100000, 'EUR') AS pay45 \gset
SELECT tt.request('refund', 'a4500000-0000-0000-0000-000000000045', NULL, 50000, 'EUR', 'm45 refund', 'rf-45') AS rf45 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rf45') AS ref45 \gset
SET app.user_id = :FIN1;
SELECT tt.request('reversal', 'a4500000-0000-0000-0000-000000000045', :'ref45', NULL, NULL, 'm45 refund back', 'rv-45') AS rv45 \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = :'rv45';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','in',1,'EUR',%L,%L,%L,%L)$q$,
  :A, 'a4500000-0000-0000-0000-000000000045', :'ref45', :'rv45', :FIN1, :FIN2),
  '%must copy booking, kind, full amount%', 'M45 a refund reversal SMALLER than the refund is refused (500.00 reversed as 0.01)');

-- M6b a payment reversal (chargeback) can never be reversed (money confirmation BLK-3) ---------------
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK9, :'cbrow9', NULL, NULL, 'undo chargeback', 'rv-6b') AS rv6b \gset
SELECT tt.request('reversal', :BK9, :'cbrow9', NULL, NULL, 'undo chargeback 2', 'rv-6c') AS rv6c \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = :'rv6b';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_payment','out',100000,'EUR',%L,%L,%L,%L)$q$,
  :A, :BK9, :'cbrow9', :'rv6b', :FIN1, :FIN2),
  '%reversal can never be reversed%', 'M6b a chargeback (payment reversal) can never be reversed (direct insert)');
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rv6c'),
  '%reversal can never be reversed%', 'M6b ... nor through approve_and_execute');
SELECT tt_test.check((SELECT net_received = -60000 FROM tt.v_booking_cash WHERE booking_id = :BK9), 'M6b net received unchanged (-600.00)');

-- M46 the refund cap at its exact boundary after a refund reversal (money confirmation BLK-4) -----------
SET app.user_id = :FIN1;
INSERT INTO tt.booking (id, business_entity_id, sell_currency, collected_amount_minor) VALUES ('a4600000-0000-0000-0000-000000000046', :A, 'EUR', 60000);
SELECT tt.record_customer_payment('a4600000-0000-0000-0000-000000000046', 100000, 'EUR') AS pay46 \gset
SELECT tt.request('refund', 'a4600000-0000-0000-0000-000000000046', NULL, 30000, 'EUR', 'm46 refund', 'rf-46') AS rf46 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rf46') AS ref46 \gset
SET app.user_id = :FIN1;
SELECT tt.request('reversal', 'a4600000-0000-0000-0000-000000000046', :'ref46', NULL, NULL, 'm46 refund returned', 'rv-46') AS rv46 \gset
SELECT tt.request('refund', 'a4600000-0000-0000-0000-000000000046', NULL, 40001, 'EUR', 'm46 over', 'rf-46b') AS rf46b \gset
SELECT tt.request('refund', 'a4600000-0000-0000-0000-000000000046', NULL, 40000, 'EUR', 'm46 exact', 'rf-46c') AS rf46c \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rv46') AS rev46 \gset
-- net 100000 − collected 60000 = refundable excess 40000 again (the reversed refund counts zero, not double)
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'rf46b'),
  '%exceeds refundable excess 40000%', 'M46 after a refund reversal, one cent over the refundable excess is refused');
SELECT tt.approve_and_execute(:'rf46c') AS ref46c \gset
SELECT tt_test.check((SELECT net_received = 60000 FROM tt.v_booking_cash WHERE booking_id = 'a4600000-0000-0000-0000-000000000046')
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()) AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()),
       'M46 exactly the refundable excess executes; net equals collected; reconciliation clean');

-- M43e the requester cannot execute an approved system reversal in the approver's name
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'partner_payable',5000,'EUR','debit',%L,%L,%L,%L)$q$,
  :A, :BK, 'e4300000-0000-0000-0000-0000000000c1', :FIN1, :PRI, 'c4300000-0000-0000-0000-0000000000c1'),
  '%matching APPROVED four-eyes%', 'M43e the requester cannot execute an approved system reversal naming the real approver');

-- M47 a ledger row executing a payout is posted in the REQUESTER's name only ---------------------------
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 700, 'EUR', 'm47', 'po-47') AS p47 \gset
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = :'p47';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'settlement',700,'EUR','credit',%L,%L,%L)$q$, :A, :BK, :PRI, :FIN2, :'p47'),
  '%matching APPROVED four-eyes%', 'M47 a payout cannot be posted in the name of someone other than its requester');

-- M48 the requester CAN cancel their own pending request (the only allowed canceller) ------------------
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm48', 'rf-48') AS r48 \gset
UPDATE tt.finance_request SET status='CANCELLED', decided_by=:FIN1 WHERE id = :'r48';
SELECT tt_test.check((SELECT status = 'CANCELLED' AND decided_by = :FIN1 AND decided_at IS NOT NULL FROM tt.finance_request WHERE id = :'r48'),
       'M48 the requester cancels their own pending request (server-time decision recorded)');

-- M49 a request is created undecided: no pre-filled approver or decision time ---------------------------
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,decided_by)
  VALUES (gen_random_uuid(),%L,'refund',%L,100,'EUR','m49','rf-49a',%L,%L)$q$, :A, :BK, :FIN1, :FIN2),
  '%created PENDING and undecided%', 'M49 a request cannot be created with a pre-filled approver');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,decided_at)
  VALUES (gen_random_uuid(),%L,'refund',%L,100,'EUR','m49','rf-49b',%L,now())$q$, :A, :BK, :FIN1),
  '%created PENDING and undecided%', 'M49 a request cannot be created with a pre-filled decision time');

-- M50 an idempotent replay must match EVERY field of the original payload -----------------------------
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm50', 'rf-50') AS r50 \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm50', 'rf-50b') AS r50b \gset
SELECT tt_test.check(tt.request('refund', :BK, NULL, 100, 'EUR', 'm50', 'rf-50b') = :'r50b' AND :'r50' <> :'r50b',
       'M50 replaying a key returns exactly that key''s request, even when another request has the same payload');
SELECT tt_test.expect_fail(format($q$SELECT tt.request(%L, %L, %L, %s, %L, %L, 'rf-50')$q$, k, b, t, coalesce(amt::text, 'NULL'), cur, rsn),
  '%different payload%', 'M50 replay refused when only the ' || fld || ' differs')
  FROM (VALUES ('booking',  'refund', 'a2000000-0000-0000-0000-000000000002'::uuid, NULL::uuid, 100, 'EUR', 'm50'),
               ('currency', 'refund', 'a1000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, 100, 'USD', 'm50'),
               ('reason',   'refund', 'a1000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, 100, 'EUR', 'm50 other')) v(fld, k, b, t, amt, cur, rsn);
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 100, 'EUR', 'm50', 'rf-50')$q$, :BK),
  '%different payload%', 'M50 replay by another user never returns their request');
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$SELECT tt.request('payout', %L, NULL, 100, 'EUR', 'm50', 'rf-50')$q$, :BK),
  '%different payload%', 'M50 replay refused when only the kind differs');
SET app.user_id = :FIN1;
SELECT tt.request('reversal', :BK, :'pay1', NULL, NULL, 'm50 rev', 'rv-50') AS rv50 \gset
SELECT tt_test.expect_fail(format($q$SELECT tt.request('reversal', %L, %L, NULL, NULL, 'm50 rev', 'rv-50')$q$, :BK, :'pay40'),
  '%different payload%', 'M50 replay refused when only the reversal target differs');

-- M51 a payment in a currency that sorts BELOW the booking's is refused too ----------------------------
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'AUD')$q$, :BK),
  '%must equal booking sell currency%', 'M51 an AUD payment on an EUR booking is refused (not only currencies above EUR)');

-- M52 legitimate reversals of other system postings execute and claim their request ---------------------
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by) VALUES
  ('e5200000-0000-0000-0000-0000000000a1', :A, :BK, 'partner_payable', 1200, 'EUR', 'credit', :FIN1),
  ('e5200000-0000-0000-0000-0000000000b1', :A, :BK, 'affiliate_payable', 1300, 'EUR', 'credit', :FIN1);
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by) VALUES
  ('c5200000-0000-0000-0000-0000000000a1', :A, 'reversal', :BK, 'e5200000-0000-0000-0000-0000000000a1', 'm52a', 'rv-52a', :FIN1),
  ('c5200000-0000-0000-0000-0000000000b1', :A, 'reversal', :BK, 'e5200000-0000-0000-0000-0000000000b1', 'm52b', 'rv-52b', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN ('c5200000-0000-0000-0000-0000000000a1','c5200000-0000-0000-0000-0000000000b1');
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,posted_by,approved_by,finance_request_id) VALUES
  (gen_random_uuid(), :A, :BK, 'partner_payable', 1200, 'EUR', 'debit', 'e5200000-0000-0000-0000-0000000000a1', :FIN1, :FIN2, 'c5200000-0000-0000-0000-0000000000a1'),
  (gen_random_uuid(), :A, :BK, 'affiliate_payable', 1300, 'EUR', 'debit', 'e5200000-0000-0000-0000-0000000000b1', :FIN1, :FIN2, 'c5200000-0000-0000-0000-0000000000b1');
SELECT tt_test.check((SELECT bool_and(executed_at IS NOT NULL) FROM tt.finance_request WHERE id IN ('c5200000-0000-0000-0000-0000000000a1','c5200000-0000-0000-0000-0000000000b1'))
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()),
       'M52 partner_payable and affiliate_payable reversals execute, claim their requests and reconcile');

-- M53 the request state machine: decided is final; created only PENDING; decisions by ACTIVE session users ---
SET app.user_id = :FIN1;
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm53', 'rf-53') AS r53 \gset
SELECT tt.request('refund', :BK, NULL, 100, 'EUR', 'm53b', 'rf-53b') AS r53b \gset
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,status)
  VALUES (gen_random_uuid(),%L,'refund',%L,100,'EUR','m53',%L,%L,%L)$q$, :A, :BK, 'rf-53-' || s, :FIN1, s),
  '%created PENDING%', 'M53 a request cannot be created ' || s)
  FROM unnest(ARRAY['REJECTED','CANCELLED','APPROVED']) s;
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='REJECTED', decided_by=%L WHERE id=%L$q$, :PRI, :'r53'),
  '%decided_by must be the session user%', 'M53 a request cannot be rejected in another member''s name');
UPDATE tt.finance_request SET status='REJECTED', decided_by=:FIN2 WHERE id = :'r53';
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :FIN2, :'r53'),
  '%already decided%', 'M53 a REJECTED request can never be approved afterwards');
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'r53'),
  '%already REJECTED%', 'M53 ... not even through approve_and_execute');
UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = :PRI AND business_entity_id = :A;
SET app.user_id = :PRI;
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='REJECTED', decided_by=%L WHERE id=%L$q$, :PRI, :'r53b'),
  '%not an active member%', 'M53 a SUSPENDED member cannot reject a request');
SET app.user_id = :FIN2;
UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = :PRI AND business_entity_id = :A;


-- M54 a reversal executes exactly the target named in its request
SET app.user_id = :FIN1;
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('a5400000-0000-0000-0000-000000000054', :A, 'EUR');
SELECT tt.record_customer_payment('a5400000-0000-0000-0000-000000000054', 100000, 'EUR') AS pay54 \gset
SELECT tt.request('refund', 'a5400000-0000-0000-0000-000000000054', NULL, 1000, 'EUR', 'm54 small', 'rf-54s') AS rf54s \gset
SELECT tt.request('refund', 'a5400000-0000-0000-0000-000000000054', NULL, 50000, 'EUR', 'm54 big', 'rf-54b') AS rf54b \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'rf54s') AS ref54s \gset
SELECT tt.approve_and_execute(:'rf54b') AS ref54b \gset
SET app.user_id = :FIN1;
SELECT tt.request('reversal', 'a5400000-0000-0000-0000-000000000054', :'ref54s', NULL, NULL, 'm54 reverse small', 'rv-54') AS rv54 \gset
INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by) VALUES
  ('e5400000-0000-0000-0000-0000000000a1', :A, 'a5400000-0000-0000-0000-000000000054', 'supplier_cost', 700, 'EUR', 'debit', :FIN1),
  ('e5400000-0000-0000-0000-0000000000b1', :A, 'a5400000-0000-0000-0000-000000000054', 'supplier_cost', 700, 'EUR', 'debit', :FIN1);
INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_entry_id,reason,idempotency_key,requested_by)
VALUES ('c5400000-0000-0000-0000-0000000000a1', :A, 'reversal', 'a5400000-0000-0000-0000-000000000054', 'e5400000-0000-0000-0000-0000000000a1', 'm54 ledger', 'rv-54l', :FIN1);
SET app.user_id = :FIN2;
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id IN (:'rv54', 'c5400000-0000-0000-0000-0000000000a1');
SELECT tt_test.expect_fail_any(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,
  reverses_payment_id,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),%L,%L,'customer_refund','in',50000,'EUR',%L,%L,%L,%L)$q$,
  :A, 'a5400000-0000-0000-0000-000000000054', :'ref54b', :'rv54', :FIN1, :FIN2),
  ARRAY['%reversal must match its reversal request%', '%not approved or already executed%'],
  'M54 an approval to reverse the 10.00 refund cannot reverse the 500.00 refund');
SELECT tt_test.expect_fail_any(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,
  reversal_of,posted_by,approved_by,finance_request_id) VALUES (gen_random_uuid(),%L,%L,'supplier_cost',700,'EUR','credit',%L,%L,%L,%L)$q$,
  :A, 'a5400000-0000-0000-0000-000000000054', 'e5400000-0000-0000-0000-0000000000b1', :FIN1, :FIN2, 'c5400000-0000-0000-0000-0000000000a1'),
  ARRAY['%must target exactly the entry%', '%not approved or already executed%'],
  'M54 an approval to reverse ledger entry E1 cannot reverse an identical entry E2');
SELECT tt_test.check((SELECT bool_and(executed_at IS NULL) FROM tt.finance_request WHERE id IN (:'rv54', 'c5400000-0000-0000-0000-0000000000a1'))
                 AND (SELECT net_received = 49000 FROM tt.v_booking_cash WHERE booking_id = 'a5400000-0000-0000-0000-000000000054'),
       'M54 both requests stay unexecuted; net received unchanged');

-- M55 the creation guard holds for EVERY request kind, not only refunds
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,status,decided_by)
  VALUES (gen_random_uuid(),%L,%L,'a5400000-0000-0000-0000-000000000054',%L,%L,%s,%L,'m55',%L,%L,'APPROVED',%L)$q$,
  :A, k, tp, te, coalesce(amt::text,'NULL'), cur, 'm55-a-' || lbl, :FIN1, :FIN2),
  '%created PENDING%', 'M55 a pre-approved ' || lbl || ' request in another member''s name is refused')
  FROM (VALUES ('payout', NULL::uuid, NULL::uuid, 100, 'EUR', 'payout'), ('adjustment', NULL, NULL, 100, 'EUR', 'adjustment'),
               ('reversal', :'ref54b'::uuid, NULL, NULL, NULL, 'payment-reversal'),
               ('reversal', NULL, 'e5400000-0000-0000-0000-0000000000b1'::uuid, NULL, NULL, 'ledger-reversal')) v(k, tp, te, amt, cur, lbl);
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
  VALUES (gen_random_uuid(),%L,%L,'a5400000-0000-0000-0000-000000000054',%L,%L,%s,%L,'m55',%L,%L)$q$,
  :A, k, tp, te, coalesce(amt::text,'NULL'), cur, 'm55-b-' || lbl, :FIN1),
  '%requested_by must be the session user%', 'M55 a ' || lbl || ' request cannot be created in another member''s name')
  FROM (VALUES ('payout', NULL::uuid, NULL::uuid, 100, 'EUR', 'payout'), ('adjustment', NULL, NULL, 100, 'EUR', 'adjustment'),
               ('reversal', :'ref54b'::uuid, NULL, NULL, NULL, 'payment-reversal'),
               ('reversal', NULL, 'e5400000-0000-0000-0000-0000000000b1'::uuid, NULL, NULL, 'ledger-reversal')) v(k, tp, te, amt, cur, lbl);

-- M56 approval rules hold for payout and adjustment requests too (not only refunds) ----------------------
SET app.user_id = :FIN1;
SELECT tt.request('payout', :BK, NULL, 800, 'EUR', 'm56 payout', 'po-56') AS p56 \gset
SELECT tt.request('adjustment', :BK, NULL, 800, 'EUR', 'm56 adj', 'adj-56') AS a56 \gset
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :FIN1, r),
  '%approver must differ from requester%', 'M56 self-approval of a ' || k || ' is refused')
  FROM (VALUES ('payout', :'p56'::uuid), ('adjustment', :'a56'::uuid)) v(k, r);
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :PRI, r),
  '%decided_by must be the session user%', 'M56 a ' || k || ' cannot be approved in another member''s name')
  FROM (VALUES ('payout', :'p56'::uuid), ('adjustment', :'a56'::uuid)) v(k, r);
UPDATE tt.finance_request SET status='REJECTED', decided_by=:FIN2 WHERE id IN (:'p56', :'a56');
SELECT tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, :FIN2, r),
  '%already decided%', 'M56 a rejected ' || k || ' can never be approved')
  FROM (VALUES ('payout', :'p56'::uuid), ('adjustment', :'a56'::uuid)) v(k, r);

-- M2b derived refund ledger rows are attributed to the requester (posted_by) and the approver
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.financial_entry e JOIN tt.payment_record p ON p.id = e.payment_record_id
                                 JOIN tt.finance_request r ON r.id = p.finance_request_id
                                 WHERE e.entry_type = 'refund' AND (e.posted_by IS DISTINCT FROM r.requested_by OR e.approved_by IS DISTINCT FROM r.decided_by))
                 AND EXISTS (SELECT 1 FROM tt.financial_entry WHERE entry_type = 'refund'),
       'M2b every derived refund ledger row names the request''s requester as poster and its approver as approver');

-- M57 a refund must be in the booking's sell currency; a payment is charged back at most once -------------
SET app.user_id = :FIN1;
SELECT tt.request('refund', 'a4500000-0000-0000-0000-000000000045', NULL, 100, 'JPY', 'm57 jpy', 'rf-57') AS r57 \gset
SELECT tt.request('reversal', :BK9, :'pay9', NULL, NULL, 'second chargeback', 'cb-57') AS cb57 \gset
SET app.user_id = :FIN2;
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'r57'),
  '%must equal booking sell currency%', 'M57 a JPY refund on an EUR booking is refused (approve_and_execute)');
SELECT tt_test.check((SELECT status = 'PENDING' FROM tt.finance_request WHERE id = :'r57'), 'M57 ... and the refused approval rolled back');
UPDATE tt.finance_request SET status='APPROVED', decided_by=:FIN2 WHERE id = :'r57';
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by)
  VALUES (gen_random_uuid(),%L,%L,'customer_refund','out',100,'JPY',%L,%L,%L)$q$, :A, 'a4500000-0000-0000-0000-000000000045', :'r57', :FIN1, :FIN2),
  '%must equal booking sell currency%', 'M57 a JPY refund on an EUR booking is refused (direct insert)');
SELECT tt_test.expect_fail(format('SELECT tt.approve_and_execute(%L)', :'cb57'),
  '%duplicate key%reverses_payment_id%', 'M57 a customer payment is charged back at most once (second approval via approve_and_execute)');
SELECT tt_test.check((SELECT net_received = -60000 FROM tt.v_booking_cash WHERE booking_id = :BK9), 'M57 net received unchanged');

-- M36b the cash-risk threshold at exactly -0.01
SET app.user_id = :FIN1;
INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES ('a3600000-0000-0000-0000-000000000036', :A, 'EUR');
SELECT tt.record_customer_payment('a3600000-0000-0000-0000-000000000036', 100, 'EUR') AS pay36 \gset
SELECT tt.request('refund', 'a3600000-0000-0000-0000-000000000036', NULL, 1, 'EUR', 'm36b', 'rf-36b') AS r36 \gset
SELECT tt.request('reversal', 'a3600000-0000-0000-0000-000000000036', :'pay36', NULL, NULL, 'm36b cb', 'cb-36b') AS c36 \gset
SET app.user_id = :FIN2;
SELECT tt.approve_and_execute(:'r36') AS x36 \gset
SELECT tt.approve_and_execute(:'c36') AS y36 \gset
SELECT tt_test.check((SELECT net_received = -1 AND risk = 'CUSTOMER_OWES' FROM tt.cash_risks() WHERE booking_id = 'a3600000-0000-0000-0000-000000000036'),
       'M36b net received of exactly -0.01 is reported as CUSTOMER_OWES');
