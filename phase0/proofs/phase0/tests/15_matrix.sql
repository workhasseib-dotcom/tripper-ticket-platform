-- EXECUTION MATRIX — runs as tt_app: every creation, decision and execution rule for every executable kind.
\set ON_ERROR_STOP 1
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SELECT tt_test.matrix(c) FROM unnest(ARRAY['refund','payment_reversal','refund_reversal','payout','adjustment',
  'rev_settlement','rev_adjustment','rev_supplier_cost','rev_supplier_payable','rev_partner_payable','rev_affiliate_payable']) c;
