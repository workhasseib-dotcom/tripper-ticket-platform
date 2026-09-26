-- RECONCILIATION DETECTS INJECTED FAULTS — runs as tt_worker (the daily job role).
\set ON_ERROR_STOP 1
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f1000000-0000-0000-0000-000000000001') = 1,
       'F1 execution reconciliation (worker) detects an executed request with no executing row');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f2000000-0000-0000-0000-000000000002') = 1,
       'F2 execution reconciliation (worker) detects a refund request "executed" by a supplier settlement (kind-aware)');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE booking_id = 'a8000000-0000-0000-0000-000000000008'),
       'F3 refund reconciliation (worker) detects a refund payment without its ledger row');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_refunds() WHERE row_id IN ('f6a00000-0000-0000-0000-000000000006','f9a00000-0000-0000-0000-000000000009')) = 2,
       'F6 refund reconciliation matches rows, not only totals and counts (swapped ledger amounts)');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f7000000-0000-0000-0000-000000000007') = 1,
       'F7 execution reconciliation detects a refund executed for a different amount than approved');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f8000000-0000-0000-0000-000000000008') = 1,
       'F8 execution reconciliation detects a refund paid from a different booking than approved');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f9c00000-0000-0000-0000-000000000009') = 1,
       'F9 execution reconciliation detects a payment reversal of the wrong kind (shape-aware)');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id = 'f1c00000-0000-0000-0000-00000000000a') = 1,
       'F10 execution reconciliation detects a ledger reversal in the same direction (shape-aware)');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1100000-0000-0000-0000-000000000011'),
       'F11 execution reconciliation detects a request executed by two rows');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f12b0000-0000-0000-0000-000000000012')
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f12a0000-0000-0000-0000-000000000012'),
       'F12 execution reconciliation detects a reversal of a reversal (and accepts the correct first reversal)');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1300000-0000-0000-0000-000000000013'),
       'F13 execution reconciliation detects a payout "executed" by a reversal row');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_refunds() WHERE row_id IN ('f14a0000-0000-0000-0000-0000000000a1','f14b0000-0000-0000-0000-0000000000a1')) = 2
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE booking_id = 'af000000-0000-0000-0000-00000000000f'
                                 AND problem = 'booking totals differ'),
       'F14 refund reconciliation detects swapped ledger directions that leave totals and counts equal');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1500000-0000-0000-0000-000000000015'),
       'F15 execution reconciliation detects an adjustment "executed" by a reversal row');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1600000-0000-0000-0000-000000000016'),
       'F16 execution reconciliation detects a payment reversal with the right direction but the wrong amount');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1700000-0000-0000-0000-000000000017'),
       'F17 execution reconciliation detects a ledger reversal with the right direction but the wrong amount');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f1800000-0000-0000-0000-000000000018'),
       'F18 execution reconciliation detects a payout posted on another booking');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f2000000-0000-0000-0000-000000000020'),
       'F20 execution reconciliation detects a row citing a request that was never executed');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE row_id = 'f2100000-0000-0000-0000-0000000000a1'),
       'F21 refund reconciliation detects a ledger mirror in another currency (equal minor amount)');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_refunds() WHERE row_id IN ('f22a0000-0000-0000-0000-0000000000a1','f22b0000-0000-0000-0000-0000000000a1')) = 2
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE booking_id IN ('a6600000-0000-0000-0000-000000000066','a6700000-0000-0000-0000-000000000067')
                                 AND problem = 'booking totals differ'),
       'F22 refund reconciliation detects ledger mirrors on the wrong booking even when every booking total is equal');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id IN ('f23a0000-0000-0000-0000-000000000023','f23b0000-0000-0000-0000-000000000023')) = 2,
       'F23 execution reconciliation detects a reversal of a different (correctly shaped) target, payment and ledger side');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_executions() WHERE request_id IN ('f24a0000-0000-0000-0000-000000000024','f24b0000-0000-0000-0000-000000000024')) = 2,
       'F24 execution reconciliation tells payout from adjustment (a payout executed by an adjustment row and vice versa are both flagged)');
SELECT tt_test.check((SELECT count(DISTINCT request_id) FROM tt.reconcile_executions() WHERE request_id IN
                        ('f2510000-0000-0000-0000-000000000025','f2520000-0000-0000-0000-000000000025','f2530000-0000-0000-0000-000000000025',
                         'f2540000-0000-0000-0000-000000000025','f2550000-0000-0000-0000-000000000025','f2570000-0000-0000-0000-000000000025')) = 6
                 AND NOT EXISTS (SELECT 1 FROM tt.reconcile_executions() WHERE request_id = 'f2560000-0000-0000-0000-000000000025'),
       'F25 execution reconciliation flags a payout / adjustment of another amount or currency, a refund in another currency, and a refund executed by a refund-reversal row (control request clean)');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE row_id = 'f2600000-0000-0000-0000-0000000000e1'),
       'F26 refund reconciliation flags, row by row, an orphan refund ledger row that mirrors no refund payment');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.reconcile_refunds() WHERE booking_id = 'f2700000-0000-0000-0000-0000000000b0' AND problem = 'booking totals differ'),
       'F27 refund reconciliation compares booking row COUNTS, not only totals (two refunds mirrored by one ledger row of the same total)');
SELECT tt_test.check((SELECT count(*) FROM tt.reconcile_refunds() r JOIN tt.financial_entry e ON e.id = r.row_id
                      WHERE r.problem = 'refund ledger row without a mirrored refund payment'
                        AND e.payment_record_id IN ('f6a00000-0000-0000-0000-000000000006','f9a00000-0000-0000-0000-000000000009')) = 2,
       'F6b the swapped ledger rows themselves are flagged row by row (a ledger row must match its payment''s booking, amount and currency)');
SET app.business_entity_id = 'bbbbbbbb-0000-0000-0000-000000000002';
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.reconcile_executions()) AND NOT EXISTS (SELECT 1 FROM tt.reconcile_refunds()),
       'F4 entity B''s reconciliation never sees entity A''s faults (RLS applies inside the definer)');
RESET app.business_entity_id;
SELECT tt_test.expect_fail('SELECT * FROM tt.reconcile_executions()', '%requires an entity context%',
       'F5 with faults present, no entity context still fails closed');
