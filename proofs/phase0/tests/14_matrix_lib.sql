-- Matrix helpers (superuser installs; SECURITY INVOKER, so every statement runs as the caller, tt_app).
\set ON_ERROR_STOP 1
CREATE FUNCTION tt_test.as_user(p_user uuid) RETURNS void LANGUAGE sql AS
$$ SELECT set_config('app.user_id', p_user::text, false) $$;

-- expect that p_sql fails with one of p_patterns and that request p_req stays unexecuted
CREATE FUNCTION tt_test.refused(p_sql text, p_patterns text[], p_label text, p_req uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM tt_test.expect_fail_any(p_sql, p_patterns, p_label);
  IF p_req IS NOT NULL AND (SELECT executed_at IS NOT NULL FROM tt.finance_request WHERE id = p_req) THEN
    RAISE EXCEPTION 'FAIL  %: refused, but the request was marked executed', p_label; END IF;
END $$;

CREATE FUNCTION tt_test.matrix(p_case text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  A   constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  F1  constant uuid := 'a0000000-0000-0000-0000-00000000f001';
  F2  constant uuid := 'a0000000-0000-0000-0000-00000000f002';
  PRI constant uuid := 'a0000000-0000-0000-0000-00000000f004';
  BK2 constant uuid := 'a2000000-0000-0000-0000-000000000002';
  bk uuid := gen_random_uuid(); pay uuid; tgt_p uuid; tgt_e uuid; t uuid;
  kind text; amt bigint; cur text := 'EUR'; tbl text; rowtype text; dir text;
  r1 uuid; r2 uuid; r3 uuid; r4 uuid; r5 uuid; r6 uuid; tmp uuid;
  p_4e text[]; p_sess text[]; p_bk text[]; p_act text[] := ARRAY['%must be active members%'];
  lbl text := 'X[' || p_case || '] ';
BEGIN
  PERFORM tt_test.as_user(F1);
  INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES (bk, A, 'EUR');
  pay := tt.record_customer_payment(bk, 100000, 'EUR');
  -- ---- target and row shape per case ----
  IF p_case = 'refund' THEN kind := 'refund'; amt := 1000; tbl := 'payment'; rowtype := 'customer_refund'; dir := 'out';
  ELSIF p_case = 'payment_reversal' THEN kind := 'reversal'; tgt_p := pay; tbl := 'payment'; rowtype := 'customer_payment'; dir := 'out'; amt := 100000;
  ELSIF p_case = 'refund_reversal' THEN
    tmp := tt.request('refund', bk, NULL, 1000, 'EUR', 'matrix target refund', 'mx-' || bk || '-t');
    PERFORM tt_test.as_user(F2); tgt_p := tt.approve_and_execute(tmp); PERFORM tt_test.as_user(F1);
    kind := 'reversal'; tbl := 'payment'; rowtype := 'customer_refund'; dir := 'in'; amt := 1000;
  ELSIF p_case = 'payout' THEN kind := 'payout'; amt := 500; tbl := 'ledger'; rowtype := 'settlement'; dir := 'credit';
  ELSIF p_case = 'adjustment' THEN kind := 'adjustment'; amt := 500; tbl := 'ledger'; rowtype := 'adjustment'; dir := 'debit';
  ELSIF p_case LIKE 'rev_%' THEN
    rowtype := substr(p_case, 5); kind := 'reversal'; tbl := 'ledger'; amt := 500;
    IF rowtype IN ('settlement','adjustment') THEN     -- a real executed row of that type
      tmp := tt.request(CASE rowtype WHEN 'settlement' THEN 'payout' ELSE 'adjustment' END, bk, NULL, 500, 'EUR', 'matrix target', 'mx-' || bk || '-t');
      PERFORM tt_test.as_user(F2);
      UPDATE tt.finance_request SET status = 'APPROVED', decided_by = F2 WHERE id = tmp;
      tgt_e := gen_random_uuid();
      INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by, approved_by, finance_request_id)
      VALUES (tgt_e, A, bk, rowtype, 500, 'EUR', 'credit', F1, F2, tmp);
      PERFORM tt_test.as_user(F1); dir := 'debit';
    ELSE                                               -- a system posting of that type
      tgt_e := gen_random_uuid();
      INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
      VALUES (tgt_e, A, bk, rowtype, 500, 'EUR', CASE WHEN rowtype = 'supplier_cost' THEN 'debit' ELSE 'credit' END, F1);
      dir := CASE WHEN rowtype = 'supplier_cost' THEN 'credit' ELSE 'debit' END;
    END IF;
  ELSE RAISE EXCEPTION 'unknown matrix case %', p_case; END IF;
  IF tbl = 'payment' THEN
    p_4e := ARRAY['%four-eyes violated%']; p_sess := ARRAY['%approved_by must be the session user%'];
    p_bk := ARRAY['%different booking%', '%must copy booking%'];
  ELSE
    p_4e := ARRAY['%matching APPROVED four-eyes%']; p_sess := p_4e;
    p_bk := ARRAY['%matching APPROVED four-eyes%', '%copy the full original%'];
  END IF;

  -- ---- creation: only PENDING, only by the session user ----
  PERFORM tt_test.as_user(F2);
  PERFORM tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
    VALUES (gen_random_uuid(),%L,%L,%L,%L,%L,%s,%L,'mx',%L,%L)$q$, A, kind, bk, tgt_p, tgt_e, coalesce(CASE WHEN kind <> 'reversal' THEN amt END::text,'NULL'),
    CASE WHEN kind <> 'reversal' THEN cur END, 'mx-' || bk || '-c1', F1), '%requested_by must be the session user%', lbl || 'created in another member''s name');
  PERFORM tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,status,decided_by)
    VALUES (gen_random_uuid(),%L,%L,%L,%L,%L,%s,%L,'mx',%L,%L,'APPROVED',%L)$q$, A, kind, bk, tgt_p, tgt_e, coalesce(CASE WHEN kind <> 'reversal' THEN amt END::text,'NULL'),
    CASE WHEN kind <> 'reversal' THEN cur END, 'mx-' || bk || '-c2', F2, F1), '%created PENDING%', lbl || 'created pre-approved');

  -- ---- requests: r1 main (F1→F2), r2 approver later suspended (F1→PRI), r3 requester later suspended (PRI→F2),
  --      r4 second approval of the same target (reversals), r5 rejected, r6 cancelled
  PERFORM tt_test.as_user(F1);
  INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
  SELECT gen_random_uuid(), A, kind, bk, tgt_p, tgt_e, CASE WHEN kind <> 'reversal' THEN amt END, CASE WHEN kind <> 'reversal' THEN cur END, 'mx', 'mx-' || bk || '-' || n, F1
  FROM unnest(ARRAY['r1','r2','r4','r5','r6']) n;
  SELECT id INTO r1 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r1';
  SELECT id INTO r2 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r2';
  SELECT id INTO r4 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r4';
  SELECT id INTO r5 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r5';
  SELECT id INTO r6 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r6';
  PERFORM tt_test.as_user(PRI);
  r3 := gen_random_uuid();
  INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
  VALUES (r3, A, kind, bk, tgt_p, tgt_e, CASE WHEN kind <> 'reversal' THEN amt END, CASE WHEN kind <> 'reversal' THEN cur END, 'mx', 'mx-' || bk || '-r3', PRI);

  -- ---- decisions ----
  PERFORM tt_test.as_user(F1);
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, F1, r1),
    '%approver must differ from requester%', lbl || 'self-approval');
  UPDATE tt.finance_request SET status = 'CANCELLED', decided_by = F1 WHERE id = r6;
  PERFORM tt_test.as_user(F2);
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, PRI, r1),
    '%decided_by must be the session user%', lbl || 'approval in another member''s name');
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L, executed_at=now() WHERE id=%L$q$, F2, r1),
    '%executed only after approval%', lbl || 'approved and marked executed in one step');
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = F2 WHERE id IN (r1, r3, r4);
  UPDATE tt.finance_request SET status = 'REJECTED', decided_by = F2 WHERE id = r5;
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, F2, x), '%already decided%',
    lbl || 'approval after ' || s) FROM (VALUES (r5, 'rejection'), (r6, 'cancellation')) v(x, s);
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET executed_at = now() WHERE id=%L$q$, r1),
    '%executed_at is set only by the executing%', lbl || 'executed_at set directly');
  PERFORM tt_test.as_user(PRI);
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = PRI WHERE id = r2;

  -- ---- execution: the row builder --------------------------------------------------------
  -- %1$L booking, %2$L request, %3$L recorder/poster, %4$L approver
  DECLARE tpl text; BEGIN
    IF tbl = 'payment' THEN
      tpl := format($t$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,reverses_payment_id,finance_request_id,recorded_by,approved_by)
        VALUES (gen_random_uuid(),%L,%%1$L,%L,%L,%s,%L,%L,%%2$L,%%3$L,%%4$L)$t$, A, rowtype, dir, amt, cur, tgt_p);
    ELSE
      tpl := format($t$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,finance_request_id,posted_by,approved_by)
        VALUES (gen_random_uuid(),%L,%%1$L,%L,%s,%L,%L,%L,%%2$L,%%3$L,%%4$L)$t$, A, rowtype, amt, cur, dir, tgt_e);
    END IF;
    PERFORM tt_test.as_user(PRI);
    PERFORM tt_test.refused(format(tpl, bk, r1, F1, PRI), p_4e, lbl || 'a third member executes someone else''s approval', r1);
    PERFORM tt_test.as_user(F1);
    PERFORM tt_test.refused(format(tpl, bk, r1, F1, F2), p_sess, lbl || 'the requester executes in the approver''s name', r1);
    PERFORM tt_test.as_user(F2);
    PERFORM tt_test.refused(format(tpl, bk, r1, PRI, F2), p_4e, lbl || 'recorded/posted in a non-requester''s name', r1);
    PERFORM tt_test.refused(format(tpl, BK2, r1, F1, F2), p_bk, lbl || 'executed on another booking', r1);
    -- approver suspended after approving
    UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = PRI AND business_entity_id = A;
    PERFORM tt_test.as_user(PRI);
    PERFORM tt_test.refused(format(tpl, bk, r2, F1, PRI), p_act, lbl || 'approver suspended before execution', r2);
    PERFORM tt_test.as_user(F2);
    PERFORM tt_test.refused(format(tpl, bk, r3, PRI, F2), p_act, lbl || 'requester suspended before execution', r3);
    UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = PRI AND business_entity_id = A;
    -- the legitimate execution
    EXECUTE format(tpl, bk, r1, F1, F2);
    IF (SELECT executed_at IS NULL FROM tt.finance_request WHERE id = r1) THEN
      RAISE EXCEPTION 'FAIL  %legitimate execution did not claim its request', lbl; END IF;
    RAISE NOTICE 'PASS  %legitimate execution by the approver succeeds and is claimed', lbl;
    PERFORM tt_test.expect_fail_any(format(tpl, bk, r1, F1, F2), ARRAY['%already executed%', '%duplicate key%'], lbl || 'the same approval executes only once');
    IF kind = 'reversal' THEN
      PERFORM tt_test.refused(format(tpl, bk, r4, F1, F2), ARRAY['%duplicate key%'], lbl || 'a second approved reversal of the same target', r4);
    END IF;
  END;
  IF EXISTS (SELECT 1 FROM tt.reconcile_refunds()) OR EXISTS (SELECT 1 FROM tt.reconcile_executions()) THEN
    RAISE EXCEPTION 'FAIL  %reconciliation not clean after the matrix', lbl; END IF;
  RAISE NOTICE 'PASS  %reconciliation clean; every refused attempt left its request unexecuted', lbl;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tt_test TO tt_app;
