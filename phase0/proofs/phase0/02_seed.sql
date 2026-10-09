-- Test fixtures + assertion helpers (superuser). Synthetic data only.
CREATE SCHEMA tt_test;
GRANT USAGE ON SCHEMA tt_test TO tt_app, tt_worker, tt_reporting, tt_auth, tt_owner;

-- expect_fail: run SQL in a subtransaction; the test fails if it does NOT raise an error
-- whose message matches p_pattern (ILIKE). Runs with the caller's privileges.
CREATE FUNCTION tt_test.expect_fail(p_sql text, p_pattern text, p_label text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE p_pattern THEN
      RAISE NOTICE 'PASS  %  (rejected: %)', p_label, SQLERRM; RETURN;
    END IF;
    RAISE EXCEPTION 'FAIL  %: wrong error "%" (expected like "%")', p_label, SQLERRM, p_pattern;
  END;
  RAISE EXCEPTION 'FAIL  %: statement succeeded but must be rejected: %', p_label, p_sql;
END $$;

CREATE FUNCTION tt_test.check(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAIL  %', p_label; END IF;
  RAISE NOTICE 'PASS  %', p_label;
END $$;
-- expect_fail_any: like expect_fail, but any of several error patterns is accepted (layered controls)
CREATE FUNCTION tt_test.expect_fail_any(p_sql text, p_patterns text[], p_label text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE ANY (p_patterns) THEN
      RAISE NOTICE 'PASS  %  (rejected: %)', p_label, SQLERRM; RETURN;
    END IF;
    RAISE EXCEPTION 'FAIL  %: wrong error "%" (expected like any of %)', p_label, SQLERRM, p_patterns;
  END;
  RAISE EXCEPTION 'FAIL  %: statement succeeded but must be rejected: %', p_label, p_sql;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tt_test TO tt_app, tt_worker, tt_reporting, tt_auth, tt_owner;

-- entities
INSERT INTO tt.business_entity (id, code) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'TRIPPER'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'OTHER');
INSERT INTO tt.business_entity (id, code) VALUES ('cccccccc-0000-0000-0000-000000000003', 'SUSPENDED-CO');   -- suspended below, after its invite is accepted
-- users: fin1 (requester), fin2 (approver) in A; bob in B; dis (disabled) in A
INSERT INTO tt.app_user (id, email, status) VALUES
  ('a0000000-0000-0000-0000-00000000f001', 'fin1@a.test', 'ACTIVE'),
  ('a0000000-0000-0000-0000-00000000f002', 'fin2@a.test', 'ACTIVE'),
  ('b0000000-0000-0000-0000-00000000b001', 'bob@b.test',  'ACTIVE'),
  ('a0000000-0000-0000-0000-00000000d001', 'dis@a.test',  'ACTIVE'),    -- disabled below, after accepting
  ('a0000000-0000-0000-0000-00000000f003', 'fin3@a.test', 'ACTIVE'),
  ('a0000000-0000-0000-0000-00000000f004', 'pri@a.test',  'ACTIVE'),
  ('c0000000-0000-0000-0000-00000000c001', 'cat@c.test',  'ACTIVE'),
  ('e0000000-0000-0000-0000-00000000e001', 'new@x.test',  'ACTIVE'),   -- no membership anywhere (invite target)
  ('a0000000-0000-0000-0000-00000000f006', 'lck@a.test',  'ACTIVE');   -- locked below, after accepting
INSERT INTO tt.membership (id, business_entity_id, user_id, status, is_privileged) SELECT id, business_entity_id::uuid, user_id::uuid, 'INVITED', user_id::uuid IN ('a0000000-0000-0000-0000-00000000f002','a0000000-0000-0000-0000-00000000f004') FROM (VALUES
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f001'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f002'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000d001'),
  (gen_random_uuid(), 'bbbbbbbb-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000b001'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f003'),
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f004'),
  (gen_random_uuid(), 'cccccccc-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-00000000c001'),
  (gen_random_uuid(), 'bbbbbbbb-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000f003'),   -- fin3: suspended in A, ACTIVE in B
  (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f006')
) v(id, business_entity_id, user_id);
DO $$ BEGIN PERFORM tt.accept_invite(id, user_id) FROM tt.membership; END $$;   -- invites accepted (the only INVITED→ACTIVE path)
-- lifecycle after acceptance: one user is disabled, one entity is suspended
UPDATE tt.app_user SET status = 'DISABLED' WHERE id = 'a0000000-0000-0000-0000-00000000d001';
UPDATE tt.app_user SET status = 'LOCKED' WHERE id = 'a0000000-0000-0000-0000-00000000f006';
UPDATE tt.business_entity SET status = 'SUSPENDED' WHERE id = 'cccccccc-0000-0000-0000-000000000003';
UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = 'a0000000-0000-0000-0000-00000000f003' AND business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
-- one pre-entity (NULL-entity) audit row, standing in for write_pre_entity_audit (Batch 1)
SET app.user_id = 'a0000000-0000-0000-0000-00000000f001';
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (NULL, 'a0000000-0000-0000-0000-00000000f001', 'app.auth.pre_entity', 'user');
RESET app.user_id;
-- fin2 holds a privileged membership (approver) and has MFA; fin1 is not privileged
INSERT INTO tt.user_credential (user_id, password_hash) SELECT id, 'argon2id$synthetic$' || id FROM tt.app_user;
INSERT INTO tt.user_mfa (user_id, totp_secret_enc, enrolled_at) VALUES
  ('a0000000-0000-0000-0000-00000000f002', '\x00', now());
INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at, revoked_at) VALUES
  (gen_random_uuid(), 'tok-fin1', 'a0000000-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 hour', NULL),
  (gen_random_uuid(), 'tok-revoked', 'a0000000-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 hour', now()),
  (gen_random_uuid(), 'tok-expired', 'a0000000-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 minute', NULL),
  (gen_random_uuid(), 'tok-disabled', 'a0000000-0000-0000-0000-00000000d001', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 hour', NULL),
  (gen_random_uuid(), 'tok-bob', 'b0000000-0000-0000-0000-00000000b001', 'bbbbbbbb-0000-0000-0000-000000000002', now() + interval '1 hour', NULL),
  (gen_random_uuid(), 'tok-revoke-me', 'a0000000-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '2 hours', NULL),
  (gen_random_uuid(), 'tok-locked', 'a0000000-0000-0000-0000-00000000f006', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 hour', NULL),
  (gen_random_uuid(), 'tok-susp-member', 'a0000000-0000-0000-0000-00000000f003', 'aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 hour', NULL),
  (gen_random_uuid(), 'tok-susp-entity', 'c0000000-0000-0000-0000-00000000c001', 'cccccccc-0000-0000-0000-000000000003', now() + interval '1 hour', NULL);
-- bookings: A1 (money tests), A2 (concurrency), A3 (rollback), B1 (other tenant)
INSERT INTO tt.booking (id, business_entity_id, sell_currency, collected_amount_minor) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 60000),
  ('a2000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a3000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a4000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a5000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a6000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a7000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('a9000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'EUR', 0),
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'EUR', 0),
  ('c1000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'EUR', 0);
-- entity B cash, ledger and a request, through the real write path (bob, working in B), so every
-- cross-entity read test on money tables has rows in the OTHER entity to (not) see
DO $$ BEGIN
  PERFORM set_config('app.business_entity_id', 'bbbbbbbb-0000-0000-0000-000000000002', false);
  PERFORM set_config('app.user_id', 'b0000000-0000-0000-0000-00000000b001', false);
  PERFORM tt.record_customer_payment('b1000000-0000-0000-0000-000000000001', 50000, 'EUR');
  PERFORM tt.request('refund', 'b1000000-0000-0000-0000-000000000001', NULL, 1000, 'EUR', 'b fixture', 'b-rf-1');
  PERFORM set_config('app.user_id', 'a0000000-0000-0000-0000-00000000f003', false);   -- fin3 (ACTIVE in B) approves: a B refund + its ledger row
  PERFORM tt.approve_and_execute(id) FROM tt.finance_request WHERE idempotency_key = 'b-rf-1';
  PERFORM set_config('app.user_id', 'b0000000-0000-0000-0000-00000000b001', false);
  PERFORM tt.request('refund', 'b1000000-0000-0000-0000-000000000001', NULL, 500, 'EUR', 'b fixture pending', 'b-rf-2');
END $$;
RESET app.business_entity_id; RESET app.user_id;
