-- DATABASE SECURITY GATE (adversarial) — runs as tt_app over a real login.
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set FIN1 '''a0000000-0000-0000-0000-00000000f001'''
\set BOB '''b0000000-0000-0000-0000-00000000b001'''
\set BKA '''a1000000-0000-0000-0000-000000000001'''
\set BKB '''b1000000-0000-0000-0000-000000000001'''

-- S1 fail-closed without entity context -------------------------------------------------
RESET app.business_entity_id; RESET app.user_id;
SELECT tt_test.check((SELECT count(*) FROM tt.booking) = 0 AND (SELECT count(*) FROM tt.payment_record) = 0,
       'S1 no entity context → no tenant rows visible (fail closed)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.booking (id,business_entity_id,sell_currency) VALUES (gen_random_uuid(),%L,'EUR')$q$, :A),
       '%row-level security%', 'S1 no entity context → inserts rejected');

-- S2 tenant isolation (read / write / IDOR) -------------------------------------------------
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.booking WHERE id = :BKB), 'S2 entity A cannot read entity B booking by id');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.booking WHERE business_entity_id = :B), 'S2 entity A cannot list entity B rows');
WITH u AS (UPDATE tt.booking SET collected_amount_minor = 0 WHERE id = :BKB RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S2 entity A cannot update entity B booking (0 rows)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.booking (id,business_entity_id,sell_currency) VALUES (gen_random_uuid(),%L,'EUR')$q$, :B),
       '%row-level security%', 'S2 entity A cannot insert rows labelled entity B');
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BKB),
       '%foreign key%', 'S2 tenant escape via FK: A row cannot reference a B booking (composite FK)');
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 100, 'EUR', 'x', 'idor-1')$q$, :BKB),
       '%foreign key%', 'S2 IDOR: cannot open a finance request on another entity booking');

-- S3 dual-policy membership / session -------------------------------------------------------
SELECT tt_test.check((SELECT count(*) FROM tt.membership WHERE business_entity_id = :B AND user_id <> :FIN1) = 0,
       'S3 cannot read other entities'' memberships');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.membership (id,business_entity_id,user_id) VALUES (gen_random_uuid(),%L,%L)$q$, :B, :FIN1),
       '%row-level security%', 'S3 cannot grant oneself a membership in another entity');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.session WHERE token_hash = 'tok-bob'),
       'S3 cannot read another entity user''s session token hash');
WITH u AS (UPDATE tt.session SET revoked_at = now() WHERE token_hash = 'tok-bob' RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S3 cannot revoke another entity''s sessions');

-- S4 pre-entity session resolution (SECURITY DEFINER, pinned search_path) ---------------------
RESET app.business_entity_id; RESET app.user_id;
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-fin1')) = 1, 'S4 valid session resolves');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-revoked')) = 0, 'S4 revoked session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-expired')) = 0, 'S4 expired session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-disabled')) = 0, 'S4 disabled user''s session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('%')) = 0, 'S4 wildcard token does not match anything');
SELECT tt_test.check((SELECT proconfig::text LIKE '%search_path=pg_catalog, tt%' FROM pg_proc WHERE proname = 'resolve_session'),
       'S4 definer function has a pinned search_path');

-- S5 audit immutability and tenant scoping -----------------------------------------------------
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.expect_fail('UPDATE tt.audit_event SET action = ''x''', '%permission denied%', 'S5 audit rows cannot be updated');
SELECT tt_test.expect_fail('DELETE FROM tt.audit_event', '%permission denied%', 'S5 audit rows cannot be deleted');
SELECT tt_test.expect_fail('TRUNCATE tt.audit_event', '%permission denied%', 'S5 audit table cannot be truncated');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, action, resource_type) VALUES (%L,'forged','x')$q$, :B),
       '%row-level security%', 'S5 cannot forge audit events for another entity');
SELECT tt_test.expect_fail($q$INSERT INTO tt.audit_event (business_entity_id, action, resource_type) VALUES (NULL,'forged','x')$q$,
       '%row-level security%', 'S5 cannot write pre-entity (NULL) audit events directly');

-- S6 schema / privilege escalation -------------------------------------------------------------
SELECT tt_test.expect_fail('ALTER TABLE tt.payment_record DISABLE ROW LEVEL SECURITY', '%must be owner%', 'S6 cannot disable RLS');
SELECT tt_test.expect_fail('DROP POLICY tenant ON tt.booking', '%must be owner%', 'S6 cannot drop policies');
SELECT tt_test.expect_fail('CREATE TABLE tt.evil (x int)', '%permission denied%', 'S6 cannot create objects in the app schema');
SELECT tt_test.expect_fail('ALTER TABLE tt.financial_entry DISABLE TRIGGER financial_entry_guard', '%must be owner%', 'S6 cannot disable guard triggers');
SELECT tt_test.expect_fail('SET ROLE tt_owner', '%permission denied%', 'S6 cannot assume the owner role');
SELECT tt_test.expect_fail('SET ROLE tt_definer', '%permission denied%', 'S6 cannot assume the definer (BYPASSRLS) role');
SELECT tt_test.check((SELECT NOT rolcanlogin FROM pg_roles WHERE rolname = 'tt_definer')
                 AND NOT EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid WHERE r.rolname = 'tt_definer'),
       'S6 the BYPASSRLS definer role cannot log in and is granted to nobody');
SELECT tt_test.check((SELECT count(*) = 1 FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner WHERE r.rolname = 'tt_definer'),
       'S6 the definer role owns exactly one function (resolve_session)');
SELECT tt_test.check((SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_app')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_worker')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_reporting'),
       'S6 no runtime role is superuser or BYPASSRLS');
SELECT tt_test.check((SELECT bool_and(relforcerowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relname IN ('booking','finance_request','payment_record','financial_entry',
                      'audit_event','membership','session')),
       'S6 RLS is FORCED on every tenant table (applies to the owner too)');
