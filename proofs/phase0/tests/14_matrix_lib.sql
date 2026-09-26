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

-- one executing row, any field chosen by the caller
CREATE FUNCTION tt_test.mx_sql(tbl text, bk uuid, rowtype text, dir text, amt bigint, cur text, tgt_p uuid, tgt_e uuid,
                               req uuid, rec uuid, appr uuid) RETURNS text LANGUAGE sql AS $$
  SELECT CASE WHEN tbl = 'payment' THEN
    format($t$INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,reverses_payment_id,finance_request_id,recorded_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001',%L,%L,%L,%s,%L,%L,%L,%L,%L)$t$, bk, rowtype, dir, amt, cur, tgt_p, req, rec, appr)
  ELSE
    format($t$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,reversal_of,finance_request_id,posted_by,approved_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001',%L,%L,%s,%L,%L,%L,%L,%L,%L)$t$, bk, rowtype, amt, cur, dir, tgt_e, req, rec, appr)
  END $$;

-- a fresh reversal target of the given case on booking bk (payment id or ledger entry id); leaves app.user_id = F1
CREATE FUNCTION tt_test.mx_target(p_case text, bk uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE F1 constant uuid := 'a0000000-0000-0000-0000-00000000f001'; F2 constant uuid := 'a0000000-0000-0000-0000-00000000f002';
        A constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; t uuid; r uuid; ty text := substr(p_case, 5);
BEGIN
  PERFORM tt_test.as_user(F1);
  IF p_case = 'payment_reversal' THEN RETURN tt.record_customer_payment(bk, 100000, 'EUR'); END IF;
  IF p_case = 'refund_reversal' THEN
    r := tt.request('refund', bk, NULL, 1000, 'EUR', 'mx target', 'mxt-' || gen_random_uuid());
    PERFORM tt_test.as_user(F2); t := tt.approve_and_execute(r); PERFORM tt_test.as_user(F1); RETURN t;
  END IF;
  t := gen_random_uuid();
  IF ty IN ('settlement','adjustment') THEN
    r := tt.request(CASE ty WHEN 'settlement' THEN 'payout' ELSE 'adjustment' END, bk, NULL, 500, 'EUR', 'mx target', 'mxt-' || gen_random_uuid());
    PERFORM tt_test.as_user(F2);
    UPDATE tt.finance_request SET status = 'APPROVED', decided_by = F2 WHERE id = r;
    INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by, approved_by, finance_request_id)
    VALUES (t, A, bk, ty, 500, 'EUR', 'credit', F1, F2, r);
    PERFORM tt_test.as_user(F1);
  ELSE
    INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor, amount_currency, direction, posted_by)
    VALUES (t, A, bk, ty, 500, 'EUR', CASE WHEN ty = 'supplier_cost' THEN 'debit' ELSE 'credit' END, F1);
  END IF;
  RETURN t;
END $$;

CREATE FUNCTION tt_test.matrix(p_case text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  A   constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  F1  constant uuid := 'a0000000-0000-0000-0000-00000000f001';
  F2  constant uuid := 'a0000000-0000-0000-0000-00000000f002';
  PRI constant uuid := 'a0000000-0000-0000-0000-00000000f004';
  bk uuid := gen_random_uuid(); bko uuid := gen_random_uuid(); pay uuid; t1 uuid; t2 uuid; tgt_p uuid; tgt_e uuid; tgt2_p uuid; tgt2_e uuid;
  kind text; amt bigint; cur text := 'EUR'; tbl text; rowtype text; dir text; altrow text; altdir text;
  r1 uuid; r2 uuid; r3 uuid; r4 uuid; r5 uuid; r6 uuid; r7 uuid; r8 uuid; r9 uuid; rv uuid;
  p_4e text[]; p_sess text[]; p_bk text[]; p_act text[] := ARRAY['%must be active members%'];
  p_amt text[]; p_cur text[]; p_copy text[]; p_tgt text[]; p_status text[];
  lbl text := 'X[' || p_case || '] ';
BEGIN
  PERFORM tt_test.as_user(F1);
  INSERT INTO tt.booking (id, business_entity_id, sell_currency) VALUES (bk, A, 'EUR'), (bko, A, 'EUR');
  pay := tt.record_customer_payment(bk, 100000, 'EUR');
  PERFORM tt.record_customer_payment(bko, 100000, 'EUR');
  -- ---- shape per case ----
  IF p_case = 'refund' THEN kind := 'refund'; amt := 1000; tbl := 'payment'; rowtype := 'customer_refund'; dir := 'out';
  ELSIF p_case = 'payment_reversal' THEN kind := 'reversal'; tbl := 'payment'; rowtype := 'customer_payment'; dir := 'out'; amt := 100000;
    altrow := 'customer_refund'; altdir := 'in';
  ELSIF p_case = 'refund_reversal' THEN kind := 'reversal'; tbl := 'payment'; rowtype := 'customer_refund'; dir := 'in'; amt := 1000;
    altrow := 'customer_payment'; altdir := 'out';
  ELSIF p_case = 'payout' THEN kind := 'payout'; amt := 500; tbl := 'ledger'; rowtype := 'settlement'; dir := 'credit';
  ELSIF p_case = 'adjustment' THEN kind := 'adjustment'; amt := 500; tbl := 'ledger'; rowtype := 'adjustment'; dir := 'debit';
  ELSIF p_case LIKE 'rev_%' THEN
    rowtype := substr(p_case, 5); kind := 'reversal'; tbl := 'ledger'; amt := 500;
    dir := CASE WHEN rowtype = 'supplier_cost' THEN 'credit' ELSE 'debit' END;
    altrow := CASE WHEN rowtype = 'adjustment' THEN 'supplier_cost' ELSE 'adjustment' END; altdir := dir;
  ELSE RAISE EXCEPTION 'unknown matrix case %', p_case; END IF;
  IF kind = 'reversal' THEN
    t1 := tt_test.mx_target(p_case, bk); t2 := tt_test.mx_target(p_case, bk);   -- two identically shaped targets
    IF tbl = 'payment' THEN tgt_p := t1; tgt2_p := t2; ELSE tgt_e := t1; tgt2_e := t2; END IF;
  END IF;
  IF tbl = 'payment' THEN
    p_4e := ARRAY['%four-eyes violated%']; p_sess := ARRAY['%approved_by must be the session user%'];
    p_bk := ARRAY['%request is for a different booking%']; p_cur := ARRAY['%must equal booking sell currency%'];
    p_copy := ARRAY['%must copy booking, kind, full amount and currency%'];
    p_amt := CASE WHEN kind = 'reversal' THEN p_copy ELSE ARRAY['%refund must match its refund request exactly%'] END;
    p_tgt := ARRAY['%reversal must match its reversal request%', '%not approved or already executed%'];
    p_status := ARRAY['%refunds and reversals require an APPROVED finance_request%'];
  ELSE
    p_4e := ARRAY['%matching APPROVED four-eyes%']; p_sess := p_4e; p_bk := p_4e;
    p_copy := ARRAY['%copy the full original with the opposite direction%'];
    p_amt := CASE WHEN kind = 'reversal' THEN p_copy ELSE ARRAY['%match its request amount and currency%'] END;
    p_cur := p_amt;
    p_tgt := ARRAY['%must target exactly the entry named in its request%', '%not approved or already executed%'];
    p_status := p_4e;
  END IF;

  -- ---- creation: only PENDING, only by the session user ----
  PERFORM tt_test.as_user(F2);
  PERFORM tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
    VALUES (gen_random_uuid(),%L,%L,%L,%L,%L,%s,%L,'mx',%L,%L)$q$, A, kind, bk, tgt_p, tgt_e, coalesce(CASE WHEN kind <> 'reversal' THEN amt END::text,'NULL'),
    CASE WHEN kind <> 'reversal' THEN cur END, 'mx-' || bk || '-c1', F1), '%requested_by must be the session user%', lbl || 'created in another member''s name');
  PERFORM tt_test.expect_fail(format($q$INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by,status,decided_by)
    VALUES (gen_random_uuid(),%L,%L,%L,%L,%L,%s,%L,'mx',%L,%L,'APPROVED',%L)$q$, A, kind, bk, tgt_p, tgt_e, coalesce(CASE WHEN kind <> 'reversal' THEN amt END::text,'NULL'),
    CASE WHEN kind <> 'reversal' THEN cur END, 'mx-' || bk || '-c2', F2, F1), '%created PENDING%', lbl || 'created pre-approved');

  -- ---- requests: r1 main (F1->F2); r2 approver later suspended (F1->PRI); r3 requester later suspended (PRI->F2);
  --      r4 second approval of the same target; r5 rejected; r6 cancelled; r7 same target but other booking; r8 pending
  PERFORM tt_test.as_user(F1);
  INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,amount_minor,amount_currency,reason,idempotency_key,requested_by)
  SELECT gen_random_uuid(), A, kind, CASE WHEN n = 'r7' THEN bko ELSE bk END, tgt_p, tgt_e, CASE WHEN kind <> 'reversal' THEN amt END,
         CASE WHEN kind <> 'reversal' THEN cur END, 'mx', 'mx-' || bk || '-' || n, F1
  FROM unnest(ARRAY['r1','r2','r4','r5','r6','r7','r8']) n;
  SELECT id INTO r1 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r1';
  SELECT id INTO r2 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r2';
  SELECT id INTO r4 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r4';
  SELECT id INTO r5 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r5';
  SELECT id INTO r6 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r6';
  SELECT id INTO r7 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r7';
  SELECT id INTO r8 FROM tt.finance_request WHERE idempotency_key = 'mx-' || bk || '-r8';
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
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = F2 WHERE id IN (r1, r3, r4, r7);
  UPDATE tt.finance_request SET status = 'REJECTED', decided_by = F2 WHERE id = r5;
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET status='APPROVED', decided_by=%L WHERE id=%L$q$, F2, x), '%already decided%',
    lbl || 'approval after ' || s) FROM (VALUES (r5, 'rejection'), (r6, 'cancellation')) v(x, s);
  PERFORM tt_test.expect_fail(format($q$UPDATE tt.finance_request SET executed_at = now() WHERE id=%L$q$, r1),
    '%executed_at is set only by the executing%', lbl || 'executed_at set directly');
  PERFORM tt_test.as_user(PRI);
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = PRI WHERE id = r2;

  -- ---- execution: actors ----
  PERFORM tt_test.as_user(PRI);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, F1, PRI), p_4e, lbl || 'a third member executes someone else''s approval', r1);
  PERFORM tt_test.as_user(F1);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, F1, F2), p_sess, lbl || 'the requester executes in the approver''s name', r1);
  PERFORM tt_test.as_user(F2);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, PRI, F2), p_4e, lbl || 'recorded/posted in a non-requester''s name', r1);
  UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = PRI AND business_entity_id = A;
  PERFORM tt_test.as_user(PRI);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r2, F1, PRI), p_act, lbl || 'approver suspended before execution', r2);
  PERFORM tt_test.as_user(F2);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r3, PRI, F2), p_act, lbl || 'requester suspended before execution', r3);
  UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = PRI AND business_entity_id = A;

  -- ---- execution: request status ----
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, x, F1, F2), p_status, lbl || 'executing a ' || s || ' request', x)
    FROM (VALUES (r5, 'REJECTED'), (r6, 'CANCELLED'), (r8, 'PENDING')) v(x, s);

  -- ---- execution: every field of the row on its own ----
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt + 1, cur, tgt_p, tgt_e, r1, F1, F2), p_amt, lbl || 'amount one cent above', r1);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt - 1, cur, tgt_p, tgt_e, r1, F1, F2), p_amt, lbl || 'amount one cent below', r1);
  PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, 'USD', tgt_p, tgt_e, r1, F1, F2), p_cur, lbl || 'another currency', r1);
  IF kind = 'reversal' THEN
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, altrow, altdir, amt, cur, tgt_p, tgt_e, r1, F1, F2), p_copy, lbl || 'another kind / entry type than the original', r1);
    IF tbl = 'ledger' THEN
      PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, CASE dir WHEN 'debit' THEN 'credit' ELSE 'debit' END, amt, cur, tgt_p, tgt_e, r1, F1, F2),
        p_copy, lbl || 'same direction as the original', r1);
    END IF;
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bko, rowtype, dir, amt, cur, tgt_p, tgt_e, r7, F1, F2), p_copy, lbl || 'on another booking than the original (request for that booking)', r7);
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r7, F1, F2), p_bk,
      lbl || 'a correct copy of the original executing a request approved for another booking', r7);
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt2_p, tgt2_e, r1, F1, F2), p_tgt, lbl || 'reversing an identically shaped but different target', r1);
  ELSE
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bko, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, F1, F2), p_bk, lbl || 'executed on another booking', r1);
  END IF;
  -- cross-kind, same table and other table
  IF p_case = 'refund' THEN
    PERFORM tt_test.refused(tt_test.mx_sql('payment', bk, 'customer_payment', 'out', 100000, cur, pay, NULL, r1, F1, F2),
      ARRAY['%reversal must match its reversal request%'], lbl || 'executed as a payment reversal row', r1);
  ELSIF tbl = 'payment' THEN
    PERFORM tt_test.refused(tt_test.mx_sql('payment', bk, 'customer_refund', 'out', 1000, cur, NULL, NULL, r1, F1, F2),
      ARRAY['%refund must match its refund request exactly%'], lbl || 'executed as a plain refund row', r1);
  ELSIF p_case = 'payout' THEN
    PERFORM tt_test.refused(tt_test.mx_sql('ledger', bk, 'adjustment', 'debit', amt, cur, NULL, NULL, r1, F1, F2), p_4e, lbl || 'executed as an adjustment row', r1);
  ELSE
    PERFORM tt_test.refused(tt_test.mx_sql('ledger', bk, 'settlement', 'credit', amt, cur, NULL, NULL, r1, F1, F2), p_4e, lbl || 'executed as a settlement row', r1);
  END IF;
  IF tbl = 'payment' THEN
    PERFORM tt_test.refused(tt_test.mx_sql('ledger', bk, 'settlement', 'credit', 500, cur, NULL, NULL, r1, F1, F2), ARRAY['%matching APPROVED four-eyes%'],
      lbl || 'executed by a ledger row', r1);
  ELSE
    PERFORM tt_test.refused(tt_test.mx_sql('payment', bk, 'customer_refund', 'out', amt, cur, NULL, NULL, r1, F1, F2),
      ARRAY['%refund must match its refund request exactly%'], lbl || 'executed by a customer payment row', r1);
  END IF;

  -- ---- the legitimate execution ----
  EXECUTE tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, F1, F2);
  IF (SELECT executed_at IS NULL FROM tt.finance_request WHERE id = r1) THEN
    RAISE EXCEPTION 'FAIL  %legitimate execution did not claim its request', lbl; END IF;
  RAISE NOTICE 'PASS  %legitimate execution by the approver succeeds and is claimed', lbl;
  PERFORM tt_test.expect_fail_any(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r1, F1, F2),
    ARRAY['%already executed%', '%duplicate key%'], lbl || 'the same approval executes only once');
  IF kind = 'reversal' THEN
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, tgt_p, tgt_e, r4, F1, F2), ARRAY['%duplicate key%'], lbl || 'a second approved reversal of the same target', r4);
    -- a reversal can never itself be reversed (that would silently reinstate the original)
    IF tbl = 'payment' THEN SELECT id INTO rv FROM tt.payment_record WHERE finance_request_id = r1;
    ELSE SELECT id INTO rv FROM tt.financial_entry WHERE finance_request_id = r1; END IF;
    PERFORM tt_test.as_user(F1);
    r9 := gen_random_uuid();
    INSERT INTO tt.finance_request (id,business_entity_id,kind,booking_id,target_payment_id,target_entry_id,reason,idempotency_key,requested_by)
    VALUES (r9, A, 'reversal', bk, CASE WHEN tbl = 'payment' THEN rv END, CASE WHEN tbl = 'ledger' THEN rv END, 'mx', 'mx-' || bk || '-r9', F1);
    PERFORM tt_test.as_user(F2);
    UPDATE tt.finance_request SET status = 'APPROVED', decided_by = F2 WHERE id = r9;
    PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype,
        CASE dir WHEN 'in' THEN 'out' WHEN 'out' THEN 'in' WHEN 'debit' THEN 'credit' ELSE 'debit' END, amt, cur,
        CASE WHEN tbl = 'payment' THEN rv END, CASE WHEN tbl = 'ledger' THEN rv END, r9, F1, F2),
      ARRAY['%can never be reversed%'], lbl || 'the reversal itself can never be reversed', r9);
    IF tbl = 'payment' THEN   -- also in the one direction the reversal-direction CHECK allows: only the guard stops it
      PERFORM tt_test.refused(tt_test.mx_sql(tbl, bk, rowtype, dir, amt, cur, rv, NULL, r9, F1, F2),
        ARRAY['%can never be reversed%'], lbl || 'the reversal itself can never be reversed (CHECK-valid direction ' || dir || ')', r9);
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM tt.reconcile_refunds()) OR EXISTS (SELECT 1 FROM tt.reconcile_executions()) THEN
    RAISE EXCEPTION 'FAIL  %reconciliation not clean after the matrix', lbl; END IF;
  RAISE NOTICE 'PASS  %reconciliation clean; every refused attempt left its request unexecuted', lbl;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tt_test TO tt_app;
