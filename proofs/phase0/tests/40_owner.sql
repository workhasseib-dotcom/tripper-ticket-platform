-- Even the table owner cannot rewrite money history (trigger-level immutability).
\set ON_ERROR_STOP 1
SET ROLE tt_owner;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
DO $$ BEGIN
  UPDATE tt.payment_record SET amount_minor = 1;
  RAISE EXCEPTION 'FAIL  O1 owner update of payment_record succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O1 owner UPDATE of payment_record rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  DELETE FROM tt.financial_entry;
  RAISE EXCEPTION 'FAIL  O2 owner delete of ledger succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O2 owner DELETE of financial_entry rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  TRUNCATE tt.audit_event;
  RAISE EXCEPTION 'FAIL  O3 owner truncate succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O3 owner TRUNCATE of audit_event rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  UPDATE tt.booking SET sell_currency = 'JPY' WHERE id = 'a1000000-0000-0000-0000-000000000001';
  RAISE EXCEPTION 'FAIL  O4 owner changed booking sell currency';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE '%immutable%' THEN RAISE NOTICE 'PASS  O4 booking sell currency immutable even for the owner (trigger)';
  ELSE RAISE; END IF;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['finance_request','payment_record','financial_entry'] LOOP
    BEGIN
      EXECUTE format('TRUNCATE tt.%I CASCADE', t);
      RAISE EXCEPTION 'FAIL  O5 owner truncated %', t;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM LIKE 'append-only table ' || t || ':%' THEN RAISE NOTICE 'PASS  O5 owner TRUNCATE of % rejected by its own trigger', t;
      ELSE RAISE; END IF;
    END;
  END LOOP;
END $$;
RESET ROLE;

-- O6 default privileges: a function created later by the owner is NOT executable by PUBLIC
SET ROLE tt_owner;
CREATE FUNCTION tt.o6_probe() RETURNS int LANGUAGE sql AS 'SELECT 1';
DO $$ BEGIN
  IF has_function_privilege('tt_reporting', 'tt.o6_probe()', 'EXECUTE') OR has_function_privilege('tt_app', 'tt.o6_probe()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL  O6 a new owner function is executable by PUBLIC'; END IF;
  RAISE NOTICE 'PASS  O6 functions created later by the owner are not PUBLIC-executable (global default privileges)';
END $$;
DROP FUNCTION tt.o6_probe();
RESET ROLE;
-- O7 audit time is server time even for a role with full INSERT (trigger layer, behind the column grant)
SET ROLE tt_owner;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SET app.user_id = 'a0000000-0000-0000-0000-00000000f001';
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, occurred_at)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f001', 'app.test.backdate', 'x', '2001-01-01');
DO $$ BEGIN
  IF (SELECT occurred_at FROM tt.audit_event WHERE action = 'app.test.backdate') < now() - interval '1 minute' THEN
    RAISE EXCEPTION 'FAIL  O7 audit event was backdated'; END IF;
  RAISE NOTICE 'PASS  O7 audit occurred_at is forced to server time (even with full INSERT)';
END $$;
RESET ROLE;
-- O8 invitations are accepted only by a usable account into an ACTIVE entity (accept_invite runs as tt_definer)
RESET ROLE;
INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES
  ('e8000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000d001', 'INVITED'),
  ('e8000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-00000000e001', 'INVITED'),
  ('e8000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000f006', 'INVITED');
INSERT INTO tt.app_user (id, email, status) VALUES ('e8000000-0000-0000-0000-0000000000a4', 'invitee@x.test', 'INVITED');
INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES
  ('e8000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'e8000000-0000-0000-0000-0000000000a4', 'INVITED');
SELECT tt_test.expect_fail($q$SELECT tt.accept_invite('e8000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000d001')$q$,
       '%no pending invitation%', 'O8 a DISABLED user cannot accept an invitation');
SELECT tt_test.expect_fail($q$SELECT tt.accept_invite('e8000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000e001')$q$,
       '%no pending invitation%', 'O8 an invitation into a SUSPENDED entity cannot be accepted');
SELECT tt_test.expect_fail($q$SELECT tt.accept_invite('e8000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-00000000f006')$q$,
       '%no pending invitation%', 'O8 a LOCKED user cannot accept an invitation');
SELECT tt.accept_invite('e8000000-0000-0000-0000-000000000004', 'e8000000-0000-0000-0000-0000000000a4');
SELECT tt_test.check((SELECT status = 'ACTIVE' FROM tt.membership WHERE id = 'e8000000-0000-0000-0000-000000000004'),
       'O8 a brand-new (INVITED) account can accept its invitation');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('e8000000-0000-0000-0000-0000000000a4', 'aaaaaaaa-0000-0000-0000-000000000001', encode(sha256('o8'::bytea),'hex'), interval '1 hour', false)$q$,
       '%no active membership%', 'O8 ... but gets no session until the account itself is ACTIVE (auth module activates it, Batch 1)');
-- O9 finance_request and membership immutability hold for the owner too (the app's column grants
--    would mask these triggers; here they are proven on their own)
SET ROLE tt_owner;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SET app.user_id = 'a0000000-0000-0000-0000-00000000f002';
SELECT tt_test.expect_fail('DELETE FROM tt.finance_request', '%cannot be deleted%', 'O9 owner cannot delete finance requests');
SELECT tt_test.expect_fail($q$UPDATE tt.finance_request SET id = gen_random_uuid() WHERE id = (SELECT min(id::text)::uuid FROM tt.finance_request)$q$,
       '%id is immutable%', 'O9 owner cannot re-key a finance request');
SELECT tt_test.expect_fail($q$UPDATE tt.finance_request SET amount_minor = amount_minor + 1 WHERE id = (SELECT min(id::text)::uuid FROM tt.finance_request WHERE amount_minor IS NOT NULL)$q$,
       '%content is immutable%', 'O9 owner cannot change a request''s amount');
SELECT tt_test.expect_fail($q$INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000e001', 'ACTIVE')$q$,
       '%created INVITED%', 'O9 a membership can never be created ACTIVE (owner included)');
SELECT tt_test.expect_fail($q$UPDATE tt.membership SET is_privileged = true WHERE user_id = 'a0000000-0000-0000-0000-00000000f001' AND business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$,
       '%immutable here%', 'O9 membership privilege / user / entity cannot be changed in place (owner included)');
SELECT tt_test.expect_fail($q$INSERT INTO tt.membership (id, business_entity_id, user_id, status) VALUES (gen_random_uuid(), 'bbbbbbbb-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000e001', 'INVITED')$q$,
       '%row-level security%', 'O9 RLS WITH CHECK: no membership row for another entity (owner under FORCE RLS)');
SELECT tt_test.expect_fail($q$INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at) VALUES (gen_random_uuid(), 'o9', 'b0000000-0000-0000-0000-00000000b001', 'bbbbbbbb-0000-0000-0000-000000000002', now() + interval '1 hour')$q$,
       '%row-level security%', 'O9 RLS WITH CHECK: no session row for another entity (owner under FORCE RLS)');
RESET ROLE;
