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
WITH u AS (UPDATE tt.booking SET cash_seq = cash_seq + 1 WHERE id = :BKB RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S2 entity A cannot update entity B booking (0 rows)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.booking (id,business_entity_id,sell_currency) VALUES (gen_random_uuid(),%L,'EUR')$q$, :B),
       '%row-level security%', 'S2 entity A cannot insert rows labelled entity B');
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BKB),
       '%not found%', 'S2 tenant escape: a cash write cannot reach a B booking (invisible under RLS)');
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 100, 'EUR', 'x', 'idor-1')$q$, :BKB),
       '%foreign key%', 'S2 IDOR: cannot open a finance request on another entity booking');

-- S3 dual-policy membership / session -------------------------------------------------------
SELECT tt_test.check((SELECT count(*) FROM tt.membership WHERE business_entity_id = :B AND user_id <> :FIN1) = 0,
       'S3 cannot read other entities'' memberships');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.membership (id,business_entity_id,user_id,status) VALUES (gen_random_uuid(),%L,%L,'INVITED')$q$, :B, :FIN1),
       '%permission denied%', 'S3 cannot insert memberships at all (invite_member only), let alone in another entity');
SELECT tt_test.expect_fail('SELECT token_hash FROM tt.session', '%permission denied%',
       'S3 the app can never read session token hashes (any entity)');
WITH u AS (UPDATE tt.session SET revoked_at = now() WHERE user_id = :BOB RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S3 cannot revoke another entity''s sessions');
-- S7 session integrity (security review B-1)
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.session (id,token_hash,user_id,business_entity_id,expires_at)
  VALUES (gen_random_uuid(),'attacker-known',%L,%L,now()+interval '1 day')$q$, :FIN1, :A),
  '%permission denied%', 'S7 the app cannot mint sessions directly (bypassing password/MFA)');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET user_id = %L WHERE user_id = %L$q$, :BOB, :FIN1),
  '%permission denied%', 'S7 a session cannot be re-pointed to another user');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET expires_at = now() + interval '1 year' WHERE user_id = %L$q$, :FIN1),
  '%permission denied%', 'S7 a session cannot be extended');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET revoked_at = NULL WHERE user_id = %L AND revoked_at IS NOT NULL$q$, :FIN1),
  '%can only be revoked%', 'S7 a revoked session cannot be un-revoked');
SELECT tt_test.expect_fail('LOCK TABLE tt.session IN ACCESS EXCLUSIVE MODE', '%permission denied%',
  'S7 the app cannot lock the session table (platform-wide outage)');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('h',64), interval '8 hours', false)$q$, :FIN1, :A),
  '%permission denied%', 'S7 general app code cannot mint sessions via create_session (auth pool only)');
SELECT tt_test.expect_fail('SELECT * FROM tt.user_credential', '%permission denied%', 'S7 the app can never read password hashes');
SELECT tt_test.expect_fail('SELECT * FROM tt.user_mfa', '%permission denied%', 'S7 the app can never read MFA material');
SELECT tt_test.expect_fail($q$SELECT * FROM tt.auth_lookup('fin1@a.test')$q$, '%permission denied%', 'S7 the app cannot call auth_lookup');
SELECT tt_test.expect_fail('LOCK TABLE tt.finance_request IN ACCESS EXCLUSIVE MODE', '%permission denied%',
  'S7 the app cannot lock finance_request (cross-entity outage)');

-- S8 membership integrity
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET user_id = %L WHERE user_id = %L$q$, :BOB, :FIN1),
  '%permission denied%', 'S8 a membership cannot be re-pointed to another user');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.membership (id,business_entity_id,user_id,status) VALUES (gen_random_uuid(),%L,%L,'ACTIVE')$q$, :A, :BOB),
  '%permission denied%', 'S8 memberships cannot be inserted directly (invite flow only)');
SELECT tt.invite_member(:BOB) AS inv \gset
SELECT tt_test.check((SELECT status = 'INVITED' AND NOT is_privileged FROM tt.membership WHERE id = :'inv'),
  'S8 invite_member creates an INVITED, non-privileged membership in the current entity');
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status='ACTIVE' WHERE id=%L$q$, :'inv'),
  '%accepted only by the invitee%', 'S8 the app cannot activate an invitation on the invitee''s behalf');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.app_user WHERE id = :BOB),
  'S8 a bare INVITED row does not reveal the invitee''s account (e-mail)');
UPDATE tt.membership SET status = 'REVOKED' WHERE id = :'inv';
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'ACTIVE' WHERE id = %L$q$, :'inv'),
  '%not allowed%', 'S8 a REVOKED membership can never be reactivated');
SELECT tt.invite_member('c0000000-0000-0000-0000-00000000c001') AS inv2 \gset
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status='SUSPENDED' WHERE id=%L$q$, :'inv2'),
  '%not allowed%', 'S8 an invitation cannot jump to SUSPENDED (state machine)');
UPDATE tt.membership SET status = 'REVOKED' WHERE id = :'inv2';
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = %L$q$, :FIN1),
  '%own membership%', 'S8 a user cannot change the status of their own membership');
SET app.user_id = 'a0000000-0000-0000-0000-00000000f003';   -- fin3: SUSPENDED member of A
SELECT tt_test.expect_fail($q$SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001')$q$,
  '%inviter is not an active member%', 'E8 a suspended member cannot invite');
SET app.user_id = 'a0000000-0000-0000-0000-00000000d001';   -- dis: DISABLED user with an ACTIVE membership
SELECT tt_test.expect_fail($q$SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001')$q$,
  '%inviter is not an active member%', 'E8 a disabled user cannot invite');
RESET app.user_id;
SELECT tt_test.expect_fail($q$SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001')$q$,
  '%context required%', 'E8 invite without an actor is refused');
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = %L$q$, :FIN1),
  '%actor required%', 'E8 membership status cannot be changed without an actor (empty user context)');
SET app.business_entity_id = 'cccccccc-0000-0000-0000-000000000003'; SET app.user_id = 'c0000000-0000-0000-0000-00000000c001';
SELECT tt_test.expect_fail($q$SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001')$q$,
  '%entity is not active%', 'E8 no invitations into a SUSPENDED entity');
SET app.business_entity_id = :A;
SET app.business_entity_id = :B; SET app.user_id = :BOB;
SELECT tt.invite_member(:FIN1) AS inv_b \gset
SELECT tt_test.check((SELECT status FROM tt.membership WHERE id = :'inv_b') = 'INVITED', 'E6 fixture: bob invites fin1 into entity B (pending)');
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.expect_fail($q$SELECT tt.record_reauth('x')$q$, '%permission denied%', 'S7 the app cannot record re-authentication');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET revoked_at = now() - interval '1 day', reauth_at = now() WHERE user_id = %L$q$, :FIN1),
  '%permission denied%', 'S7 the app cannot set reauth_at');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L,%L,'finance_request.execute','finance_request')$q$, :A, :FIN1),
  '%reserved for database-emitted events%', 'S5 the app cannot forge database-emitted audit actions');
-- S9 global user table is not a cross-tenant directory
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.app_user WHERE id = :BOB), 'S9 users of other entities are invisible');
SELECT tt_test.check((SELECT count(*) FROM tt.app_user) = 5, 'S9 only same-entity users are visible (active/suspended members)');

-- S4 pre-entity session resolution (SECURITY DEFINER, pinned search_path) ---------------------
RESET app.business_entity_id; RESET app.user_id;
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-fin1')) = 1, 'S4 valid session resolves');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-revoked')) = 0, 'S4 revoked session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-expired')) = 0, 'S4 expired session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-disabled')) = 0, 'S4 disabled user''s session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('%')) = 0, 'S4 wildcard token does not match anything');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-susp-entity')) = 0, 'S4 a session in a SUSPENDED entity does not resolve');
SELECT tt_test.check((SELECT proconfig::text LIKE '%search_path=pg_catalog, tt%' FROM pg_proc WHERE proname = 'resolve_session'),
       'S4 definer function has a pinned search_path');

-- S5 audit immutability and tenant scoping -----------------------------------------------------
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.expect_fail('UPDATE tt.audit_event SET action = ''x''', '%permission denied%', 'S5 audit rows cannot be updated');
SELECT tt_test.expect_fail('DELETE FROM tt.audit_event', '%permission denied%', 'S5 audit rows cannot be deleted');
SELECT tt_test.expect_fail('TRUNCATE tt.audit_event', '%permission denied%', 'S5 audit table cannot be truncated');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L,%L,'app.test.forged','x')$q$, :B, :FIN1),
       '%row-level security%', 'S5 cannot forge audit events for another entity');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (NULL,%L,'app.test.forged','x')$q$, :FIN1),
       '%row-level security%', 'S5 cannot write pre-entity (NULL) audit events directly');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type)
  VALUES (%L,'a0000000-0000-0000-0000-00000000f002','app.test.forged','x')$q$, :A),
       '%audit actor must be the (non-null) session user%', 'S5 cannot forge the actor of an audit event');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type)
  VALUES (%L, NULL, 'app.test.system_looking', 'x')$q$, :A),
       '%non-null%', 'S5 the app cannot write actor-less ("system") audit events');
-- S5 reserved namespace: only app.<module>.<verb> is writable by the app; look-alikes refused
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (:A, :FIN1, 'app.test.accepted', 'x');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.audit_event WHERE action = 'app.test.accepted' AND actor_user_id = :FIN1),
       'S5 the app writes its own app.<module>.<verb> audit events');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L,%L,%L,'x')$q$, :A, :FIN1, a),
       '%reserved for database-emitted events%', 'S5 look-alike reserved action refused: ' || quote_literal(a))
  FROM unnest(ARRAY['Finance_Request.execute', ' finance_request.execute', 'finance_request.execute ', 'payment_record.reverse',
                    'app.X.y', 'app.a.b' || E'\n', 'app.a', 'app.a.b.c', 'xapp.a.b', 'app.a.b;finance_request.execute', 'app.a.b' || U&'\200B', U&'finance\200Brequest.execute', '']) a;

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
SELECT tt_test.check((SELECT array_agg(proname::text ORDER BY proname) FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
                      WHERE r.rolname = 'tt_definer') = ARRAY['accept_invite','auth_lookup','create_session','invite_member','record_reauth','resolve_session'],
       'S6 the definer role owns exactly the six reviewed definer functions');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                      WHERE n.nspname = 'tt' AND NOT coalesce(p.proconfig::text LIKE '%search_path=%', false)),
       'S6 every function (incl. triggers) has a pinned search_path');
SELECT tt_test.check(NOT has_database_privilege('tt_app', current_database(), 'TEMP')
                 AND NOT has_database_privilege('tt_app', current_database(), 'CREATE')
                 AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE has_schema_privilege('tt_app', oid, 'CREATE')),
       'S6 the app role cannot create temp objects, schemas or objects in any schema');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole
                      WHERE r.rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth')),
       'S6 runtime roles carry no persisted role-level settings (monitored in CI)');
SELECT tt_test.check((SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_app')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_worker')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_reporting'),
       'S6 no runtime role is superuser or BYPASSRLS');
SELECT tt_test.check((SELECT bool_and(relforcerowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relname IN ('booking','finance_request','payment_record','financial_entry',
                      'audit_event','membership','session')),
       'S6 RLS is FORCED on every tenant table (applies to the owner too)');
