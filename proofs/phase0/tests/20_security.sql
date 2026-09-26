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
SELECT tt_test.check((SELECT count(*) FROM tt.membership) + (SELECT count(*) FROM tt.session) + (SELECT count(*) FROM tt.audit_event)
                   + (SELECT count(*) FROM tt.app_user) + (SELECT count(*) FROM tt.finance_request) + (SELECT count(*) FROM tt.financial_entry) = 0,
       'S1 no context at all → memberships, sessions, audit, users, requests and ledger all invisible (fail closed)');
SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (NULL, %L, 'app.test.null_entity', 'x')$q$, :FIN1),
       '%row-level security%', 'S1 user context without entity → a pre-entity (NULL) audit row cannot be written');
RESET app.user_id;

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
-- S2c system postings (no request, so no guard looks the booking up): only the composite same-tenant FK
-- stops an entity-A ledger row from pointing at an entity-B booking (security confirmation BLOCK-S3)
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
  VALUES (gen_random_uuid(),%L,%L,%L,777,'EUR',%L,%L)$q$, :A, :BKB, t, CASE WHEN t = 'supplier_cost' THEN 'debit' ELSE 'credit' END, :FIN1),
  '%financial_entry_booking_id_business_entity_id_fkey%', 'S2c tenant escape: an entity-A ' || t || ' posting cannot reference an entity-B booking')
  FROM unnest(ARRAY['supplier_cost','supplier_payable','partner_payable','affiliate_payable']) t;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['supplier_cost','supplier_payable','partner_payable','affiliate_payable'] LOOP
    BEGIN   -- the identical posting on the own booking is accepted (then rolled back): the refusal above is the tenant FK
      INSERT INTO tt.financial_entry (id,business_entity_id,booking_id,entry_type,amount_minor,amount_currency,direction,posted_by)
      VALUES (gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001',t,777,'EUR',
              CASE WHEN t = 'supplier_cost' THEN 'debit' ELSE 'credit' END,'a0000000-0000-0000-0000-00000000f001');
      RAISE EXCEPTION 'control-accepted';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM <> 'control-accepted' THEN RAISE EXCEPTION 'FAIL  S2c control: % on the own booking was refused: %', t, SQLERRM; END IF;
    END;
  END LOOP;
  RAISE NOTICE 'PASS  S2c control: the same four postings on an own booking are accepted (the refusal is the tenant FK, not the shape)';
END $$;

-- S2b money tables: entity B holds cash, ledger and requests (seeded through the real path); none is visible from A
SET app.business_entity_id = :B; SET app.user_id = :BOB;
SELECT tt_test.check((SELECT count(*) FROM tt.payment_record) >= 2 AND (SELECT count(*) FROM tt.financial_entry) >= 1
                 AND (SELECT count(*) FROM tt.finance_request) >= 2,
       'S2b precondition: entity B has payment records, ledger entries and finance requests');
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.payment_record WHERE business_entity_id <> :A OR booking_id = :BKB)
                 AND NOT EXISTS (SELECT 1 FROM tt.financial_entry WHERE business_entity_id <> :A OR booking_id = :BKB)
                 AND NOT EXISTS (SELECT 1 FROM tt.finance_request WHERE business_entity_id <> :A OR booking_id = :BKB)
                 AND NOT EXISTS (SELECT 1 FROM tt.v_booking_cash WHERE booking_id = :BKB)
                 AND NOT EXISTS (SELECT 1 FROM tt.v_refund_reconciliation WHERE booking_id = :BKB),
       'S2b working in entity A, no payment record, ledger entry, finance request or cash view row of entity B is readable');
WITH u AS (UPDATE tt.finance_request SET status = 'REJECTED' WHERE booking_id = :BKB RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S2b entity A cannot decide an entity B finance request (0 rows)');

-- S3 dual-policy membership / session -------------------------------------------------------
SELECT tt_test.check((SELECT count(*) FROM tt.membership WHERE business_entity_id = :B AND user_id <> :FIN1) = 0,
       'S3 cannot read other entities'' memberships');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.membership (id,business_entity_id,user_id,status) VALUES (gen_random_uuid(),%L,%L,'INVITED')$q$, :B, :FIN1),
       '%permission denied%', 'S3 cannot insert memberships at all (invite_member only), let alone in another entity');
SELECT tt_test.expect_fail('SELECT token_hash FROM tt.session', '%permission denied%',
       'S3 the app can never read session token hashes (any entity)');
WITH u AS (UPDATE tt.session SET revoked_at = now() WHERE user_id = :BOB RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'S3 cannot revoke another entity''s sessions');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.session WHERE business_entity_id = :B OR user_id = :BOB),
       'S3 no session row of another entity is visible');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET revoked_at = now() WHERE user_id = %L AND revoked_at IS NOT NULL$q$, :FIN1),
       '%can only be revoked (once)%', 'S3 an already revoked session cannot be re-revoked (timestamp preserved)');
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
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'INVITED' WHERE user_id = %L AND business_entity_id = %L$q$, u, :A),
  '%not allowed%', 'S8 an ' || st || ' membership can never go back to INVITED')
  FROM (VALUES ('a0000000-0000-0000-0000-00000000f002'::uuid, 'ACTIVE'), ('a0000000-0000-0000-0000-00000000f003'::uuid, 'SUSPENDED')) v(u, st);
UPDATE tt.membership SET status = 'REVOKED' WHERE id = :'inv2';
SET app.user_id = 'a0000000-0000-0000-0000-00000000f002';   -- a PRIVILEGED inviter
SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001') AS inv3 \gset
SELECT tt_test.check((SELECT NOT is_privileged FROM tt.membership WHERE id = :'inv3'),
  'S8 an invitation by a privileged member is still non-privileged');
UPDATE tt.membership SET status = 'REVOKED' WHERE id = :'inv3';
SET app.user_id = :FIN1;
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
SELECT tt_test.expect_fail_any($q$SELECT tt.invite_member('e0000000-0000-0000-0000-00000000e001')$q$,
  ARRAY['%entity is not active%', '%inviter is not an active member%'], 'E8 no invitations into a SUSPENDED entity');
SET app.business_entity_id = :A;
SET app.business_entity_id = :B; SET app.user_id = :BOB;
SELECT tt.invite_member(:FIN1) AS inv_b \gset
SELECT tt_test.expect_fail(format($q$SELECT tt.invite_member(%L)$q$, :BOB), '%duplicate key%',
  'S8 an existing member cannot be invited again (one membership per user and entity)');
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (:B, :BOB, 'app.test.entity_b', 'x');
SELECT tt_test.check((SELECT status FROM tt.membership WHERE id = :'inv_b') = 'INVITED', 'E6 fixture: bob invites fin1 into entity B (pending)');
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.expect_fail($q$SELECT tt.record_reauth('x')$q$, '%permission denied%', 'S7 the app cannot record re-authentication');
SELECT tt_test.expect_fail(format($q$UPDATE tt.session SET revoked_at = now() - interval '1 day', reauth_at = now() WHERE user_id = %L$q$, :FIN1),
  '%permission denied%', 'S7 the app cannot set reauth_at');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L,%L,'finance_request.execute','finance_request')$q$, :A, :FIN1),
  '%reserved for database-emitted events%', 'S5 the app cannot forge database-emitted audit actions');
-- S9 global user table is not a cross-tenant directory
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.app_user WHERE id = :BOB), 'S9 users of other entities are invisible');
SELECT tt_test.check((SELECT count(*) FROM tt.app_user) = 6, 'S9 only same-entity users are visible (active/suspended members)');

-- S4 pre-entity session resolution (SECURITY DEFINER, pinned search_path) ---------------------
RESET app.business_entity_id; RESET app.user_id;
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-fin1')) = 1, 'S4 valid session resolves');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-revoked')) = 0, 'S4 revoked session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-expired')) = 0, 'S4 expired session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-disabled')) = 0, 'S4 disabled user''s session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('%')) = 0, 'S4 wildcard token does not match anything');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-susp-entity')) = 0, 'S4 a session in a SUSPENDED entity does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-locked')) = 0, 'S4 a LOCKED user''s session does not resolve');
SELECT tt_test.check((SELECT count(*) FROM tt.resolve_session('tok-susp-member')) = 0, 'S4 a session of a SUSPENDED membership does not resolve');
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
-- S5b entity context but no user (public endpoints, background jobs): still no actor-less audit row (security confirmation BLOCK-S2)
RESET app.user_id;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type)
  VALUES (%L, NULL, 'app.public.lead_created', 'lead')$q$, :A),
       '%non-null%', 'S5b entity context without a user (public endpoint / job): an actor-less audit event is refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type)
  VALUES (%L, %L, 'app.public.lead_created', 'lead')$q$, :A, :FIN1),
       '%non-null%', 'S5b entity context without a user: an audit event naming any actor is refused');
SET app.user_id = :FIN1;
-- S5 reserved namespace: only app.<module>.<verb> is writable by the app; look-alikes refused
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (:A, :FIN1, 'app.test.accepted', 'x');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.audit_event WHERE action = 'app.test.accepted' AND actor_user_id = :FIN1),
       'S5 the app writes its own app.<module>.<verb> audit events');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L,%L,%L,'x')$q$, :A, :FIN1, a),
       '%reserved for database-emitted events%', 'S5 look-alike reserved action refused: ' || quote_literal(a))
  FROM unnest(ARRAY['Finance_Request.execute', ' finance_request.execute', 'finance_request.execute ', 'payment_record.reverse',
                    'app.X.y', 'app.a.b' || E'\n', 'app.a', 'app.a.b.c', 'xapp.a.b', 'app.a.b;finance_request.execute', 'payment_record.create', 'finance_request.approved', 'finance_request.rejected', 'finance_request.cancelled', 'app.a.b' || U&'\200B', U&'finance\200Brequest.execute', '']) a;

-- S6 schema / privilege escalation -------------------------------------------------------------
SELECT tt_test.expect_fail('ALTER TABLE tt.payment_record DISABLE ROW LEVEL SECURITY', '%must be owner%', 'S6 cannot disable RLS');
SELECT tt_test.expect_fail('DROP POLICY tenant ON tt.booking', '%must be owner%', 'S6 cannot drop policies');
SELECT tt_test.expect_fail('CREATE TABLE tt.evil (x int)', '%permission denied%', 'S6 cannot create objects in the app schema');
SELECT tt_test.expect_fail('ALTER TABLE tt.financial_entry DISABLE TRIGGER financial_entry_guard', '%must be owner%', 'S6 cannot disable guard triggers');
SELECT tt_test.expect_fail('SET ROLE tt_owner', '%permission denied%', 'S6 cannot assume the owner role');
SELECT tt_test.expect_fail('SET ROLE tt_definer', '%permission denied%', 'S6 cannot assume the definer (BYPASSRLS) role');
SELECT tt_test.check((SELECT NOT rolcanlogin FROM pg_roles WHERE rolname = 'tt_definer')
                 AND NOT EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid WHERE r.rolname = 'tt_definer'
                                   AND (m.inherit_option OR m.set_option
                                        OR m.member IS DISTINCT FROM (SELECT datdba FROM pg_database WHERE datname = current_database()))),
       'S6 the BYPASSRLS definer role cannot log in and is granted to nobody (only admin-only, no INHERIT/SET, by the database owner)');
SELECT tt_test.check((SELECT array_agg(proname::text ORDER BY proname) FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
                      WHERE r.rolname = 'tt_definer') = ARRAY['accept_invite','auth_lookup','create_session','invite_member','record_reauth','resolve_session'],
       'S6 the definer role owns exactly the six reviewed definer functions');
SELECT tt_test.check((SELECT array_agg(r.rolname || ':' || p.proname ORDER BY p.proname) FROM pg_proc p
                      JOIN pg_namespace n ON n.oid = p.pronamespace JOIN pg_roles r ON r.oid = p.proowner
                      WHERE n.nspname = 'tt' AND p.prosecdef)
                     = ARRAY['tt_definer:accept_invite','tt_definer:auth_lookup','tt_owner:cash_risks','tt_definer:create_session','tt_definer:invite_member',
                             'tt_owner:reconcile_executions','tt_owner:reconcile_refunds','tt_definer:record_reauth','tt_definer:resolve_session']
                 AND (SELECT NOT rolbypassrls FROM pg_roles WHERE rolname = 'tt_owner'),
       'S6 SECURITY DEFINER set is exactly the reviewed nine; the three owned by tt_owner run without BYPASSRLS (FORCE RLS applies)');
SELECT tt_test.check(bool_and(has_function_privilege('tt_app', f, 'EXECUTE') AND has_function_privilege('tt_worker', f, 'EXECUTE')
                          AND NOT has_function_privilege('tt_reporting', f, 'EXECUTE') AND NOT has_function_privilege('tt_auth', f, 'EXECUTE')),
       'S6 exact EXECUTE on the owner definers: tt_app and tt_worker only (not reporting, not auth)')
  FROM unnest(ARRAY['tt.reconcile_refunds()','tt.reconcile_executions()','tt.cash_risks()']) f;
SELECT tt_test.check((SELECT array_agg(p.proname || ':' || (SELECT string_agg(x, ',' ORDER BY x) FROM unnest(p.proacl::text[]) x) ORDER BY p.proname)
                      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'tt' AND p.prosecdef)
  = ARRAY['accept_invite:tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'auth_lookup:tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'cash_risks:tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'create_session:tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'invite_member:tt_app=X/tt_definer,tt_definer=X/tt_definer',
          'reconcile_executions:tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'reconcile_refunds:tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'record_reauth:tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'resolve_session:tt_app=X/tt_definer,tt_definer=X/tt_definer'],
       'S6 every SECURITY DEFINER function has exactly its reviewed EXECUTE grants (ACL equality)');
SELECT tt_test.check((SELECT array_agg(p.oid::regprocedure::text || ':' || coalesce((SELECT string_agg(x, ',' ORDER BY x) FROM unnest(p.proacl::text[]) x), 'DEFAULT')
                                        ORDER BY p.oid::regprocedure::text)
                      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'tt')
  = ARRAY['tt.accept_invite(uuid,uuid):tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'tt.approve_and_execute(uuid):tt_app=X/tt_owner,tt_owner=X/tt_owner',
          'tt.audit_actor_guard():tt_owner=X/tt_owner',
          'tt.auth_lookup(text):tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'tt.booking_guard():tt_owner=X/tt_owner',
          'tt.cash_risks():tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'tt.claim_request(uuid,text,uuid,uuid):tt_app=X/tt_owner,tt_owner=X/tt_owner',
          'tt.create_session(uuid,uuid,text,interval,boolean):tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'tt.current_entity():tt_app=X/tt_owner,tt_definer=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'tt.current_user_id():tt_app=X/tt_owner,tt_definer=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'tt.finance_request_guard():tt_owner=X/tt_owner',
          'tt.finance_request_insert_guard():tt_owner=X/tt_owner',
          'tt.financial_entry_claim():tt_owner=X/tt_owner',
          'tt.financial_entry_guard():tt_owner=X/tt_owner',
          'tt.invite_member(uuid):tt_app=X/tt_definer,tt_definer=X/tt_definer',
          'tt.is_active_member(uuid,uuid):tt_app=X/tt_owner,tt_definer=X/tt_owner,tt_owner=X/tt_owner',
          'tt.membership_guard():tt_owner=X/tt_owner',
          'tt.payment_record_derive_ledger():tt_owner=X/tt_owner',
          'tt.payment_record_guard():tt_owner=X/tt_owner',
          'tt.reconcile_executions():tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'tt.reconcile_refunds():tt_app=X/tt_owner,tt_owner=X/tt_owner,tt_worker=X/tt_owner',
          'tt.record_customer_payment(uuid,bigint,character):tt_app=X/tt_owner,tt_owner=X/tt_owner',
          'tt.record_reauth(text):tt_auth=X/tt_definer,tt_definer=X/tt_definer',
          'tt.reject_mutation():tt_owner=X/tt_owner',
          'tt.reject_truncate():tt_owner=X/tt_owner',
          'tt.request(text,uuid,uuid,bigint,character,text,text):tt_app=X/tt_owner,tt_owner=X/tt_owner',
          'tt.resolve_session(text):tt_app=X/tt_definer,tt_definer=X/tt_definer',
          'tt.session_guard():tt_owner=X/tt_owner',
          'tt.touch_booking(uuid):tt_app=X/tt_owner,tt_owner=X/tt_owner'],
       'S6 every function in the app schema (definer, invoker and trigger) has exactly its reviewed EXECUTE grants');
SELECT tt_test.check((WITH r(role) AS (VALUES ('tt_app'),('tt_worker'),('tt_reporting'),('tt_auth'),('tt_definer')),
  rel AS (SELECT c.oid, c.relname, c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'tt' AND c.relkind IN ('r','v','m','p','f','S')),
  tp AS (SELECT r.role, rel.relname, p FROM r, rel, unnest(CASE WHEN rel.relkind = 'S' THEN ARRAY['USAGE','SELECT','UPDATE'] ELSE ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] END) p
         WHERE CASE WHEN rel.relkind = 'S' THEN has_sequence_privilege(r.role, rel.oid, p) ELSE has_table_privilege(r.role, rel.oid, p) END),
  cp AS (SELECT r.role, rel.relname || '.' || a.attname AS col, p FROM r, rel JOIN pg_attribute a ON a.attrelid = rel.oid AND a.attnum > 0 AND NOT a.attisdropped,
         unnest(ARRAY['SELECT','INSERT','UPDATE','REFERENCES']) p
         WHERE rel.relkind IN ('r','v','m','p','f') AND has_column_privilege(r.role, rel.oid, a.attnum, p) AND NOT has_table_privilege(r.role, rel.oid, p))
  SELECT array_agg(line ORDER BY line) FROM (SELECT role || ' ' || p || ' ' || string_agg(x, ',' ORDER BY x) AS line
    FROM (SELECT role, p, relname AS x FROM tp UNION ALL SELECT role, p, col FROM cp) z GROUP BY role, p) l)
  = ARRAY['tt_app INSERT audit_event.action,audit_event.actor_user_id,audit_event.business_entity_id,audit_event.resource_id,audit_event.resource_type,booking,finance_request,financial_entry,payment_record',
          'tt_app SELECT app_user.email,app_user.id,app_user.status,audit_event,booking,business_entity,finance_request,financial_entry,membership,payment_record,session.business_entity_id,session.expires_at,session.id,session.revoked_at,session.user_id,v_booking_cash,v_cash_risks,v_refund_reconciliation,v_request_execution_mismatch',
          'tt_app UPDATE booking.cash_seq,finance_request.decided_at,finance_request.decided_by,finance_request.executed_at,finance_request.status,membership.status,session.revoked_at',
          'tt_app USAGE audit_event_id_seq',
          'tt_definer INSERT membership,session',
          'tt_definer SELECT app_user.email,app_user.id,app_user.status,business_entity.id,business_entity.status,membership.business_entity_id,membership.id,membership.is_privileged,membership.status,membership.user_id,session.business_entity_id,session.expires_at,session.id,session.mfa_verified_at,session.reauth_at,session.revoked_at,session.token_hash,session.user_id,user_credential.password_hash,user_credential.user_id,user_mfa.user_id',
          'tt_definer UPDATE membership.status,session.reauth_at',
          'tt_worker SELECT booking,business_entity,finance_request,financial_entry,payment_record'],
       'S6 the complete privilege map of every runtime and definer role (tables, views, matviews, partitions, foreign tables, columns, sequences) equals the reviewed map');

SELECT tt_test.check((SELECT string_agg(c.relname || '.' || a.attname, ',' ORDER BY c.relname, a.attname)
                      FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped
                        AND has_column_privilege('tt_app', c.oid, a.attnum, 'UPDATE'))
                     = 'booking.cash_seq,finance_request.decided_at,finance_request.decided_by,finance_request.executed_at,finance_request.status,membership.status,session.revoked_at'
                 AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                                 WHERE n.nspname = 'tt' AND c.relkind = 'r'
                                   AND (has_table_privilege('tt_app', c.oid, 'DELETE') OR has_table_privilege('tt_app', c.oid, 'TRUNCATE')
                                        OR has_table_privilege('tt_worker', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE'))),
       'S6 exact write surface: tt_app may UPDATE only the reviewed columns, never DELETE/TRUNCATE; tt_worker writes nothing');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                      WHERE n.nspname = 'tt' AND p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, tt']),
       'S6 every function (incl. triggers) pins exactly search_path = pg_catalog, tt');
SELECT tt_test.check(bool_and(NOT has_database_privilege(r, current_database(), 'TEMP')
                          AND NOT has_database_privilege(r, current_database(), 'CREATE')
                          AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE has_schema_privilege(r, oid, 'CREATE'))),
       'S6 no runtime role can create temp objects, schemas or objects in any schema')
  FROM unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r;
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.member
                                 WHERE r.rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_definer','tt_owner'))
                 AND NOT EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
                                 WHERE r.rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_definer','tt_owner')
                                   AND (m.inherit_option OR m.set_option
                                        OR m.member IS DISTINCT FROM (SELECT datdba FROM pg_database WHERE datname = current_database())))
                 AND (SELECT array_agg(coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC') || ':' || a.privilege_type
                                       ORDER BY coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type)
                      FROM pg_database d, aclexplode(d.datacl) a WHERE d.datname = current_database() AND a.grantee <> d.datdba)
                     = ARRAY['tt_app:CONNECT','tt_auth:CONNECT','tt_owner:CREATE','tt_reporting:CONNECT','tt_worker:CONNECT']
                 AND (SELECT bool_and(rolinherit AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND NOT rolsuper AND NOT rolbypassrls)
                      FROM pg_roles WHERE rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth'))
                 AND (SELECT NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication
                             AND rolconnlimit = -1 FROM pg_roles WHERE rolname = 'tt_owner')
                 AND (SELECT NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND rolbypassrls
                             AND rolconnlimit = -1 FROM pg_roles WHERE rolname = 'tt_definer'),
       'S6 no tt role is a member of any role; a tt role may only be administered (admin-only, no INHERIT/SET) by the database owner; the database ACL is exactly CONNECT for the four pools (+ CREATE for tt_owner); role attributes pinned');
SELECT tt_test.check(
      NOT EXISTS (SELECT 1 FROM pg_parameter_acl p, aclexplode(p.paracl) a
                  WHERE a.grantee = 0 OR a.grantee IN (SELECT oid FROM pg_roles WHERE rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_definer','tt_owner')))
  AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace, aclexplode(p.proacl) a
                  WHERE n.nspname NOT IN ('tt','tt_test')
                    AND (a.grantee = 0 OR a.grantee IN (SELECT oid FROM pg_roles WHERE rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_definer')))
                    AND EXISTS (SELECT 1 FROM unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth','tt_definer']) r WHERE has_schema_privilege(r, n.oid, 'USAGE')))
  AND (SELECT array_agg(DISTINCT n.nspname || '.' || p.proname ORDER BY n.nspname || '.' || p.proname)
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
       WHERE p.oid >= 16384 AND n.nspname <> 'tt' AND has_function_privilege(r, p.oid, 'EXECUTE') AND has_schema_privilege(r, n.oid, 'USAGE'))
      = ARRAY['tt_test.as_user','tt_test.check','tt_test.expect_fail','tt_test.expect_fail_any','tt_test.matrix','tt_test.mx_sql',
              'tt_test.mx_target','tt_test.refused']
  AND NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'tt_test'::regnamespace AND p.prosecdef)
  AND NOT EXISTS (SELECT 1 FROM pg_largeobject_metadata l, aclexplode(l.lomacl) a
                  WHERE a.grantee = 0 OR a.grantee IN (SELECT oid FROM pg_roles WHERE rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth')))
  AND (SELECT array_agg(DISTINCT n.nspname::text ORDER BY n.nspname::text) FROM pg_namespace n, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
       WHERE has_schema_privilege(r, n.oid, 'USAGE') AND n.nspname NOT LIKE 'pg\_%') <@ ARRAY['information_schema','public','tt','tt_test']
  AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public')
  AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'),
  'S6x no parameter privilege (e.g. SET session_replication_role), catalog-function EXECUTE, large-object or other-schema object reaches a runtime role; outside tt only the reviewed invoker test helpers are executable (directly or through PUBLIC)');
SELECT tt_test.check(
  NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
    WHERE n.nspname <> 'tt' AND c.relkind IN ('r','v','m','p','f','S')
      AND (has_any_column_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
           OR (c.relkind = 'S' AND has_sequence_privilege(r, c.oid, 'USAGE,SELECT,UPDATE')))
      AND (c.oid >= 16384 OR NOT has_any_column_privilege('public', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))
      AND has_schema_privilege(r, c.relnamespace, 'USAGE'))
  AND (SELECT array_agg(c.relname::text ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'pg_catalog' AND c.relkind IN ('r','v') AND NOT has_any_column_privilege('public', c.oid, 'SELECT'))
      @> ARRAY['pg_authid','pg_backend_memory_contexts','pg_config','pg_file_settings','pg_hba_file_rules','pg_ident_file_mappings','pg_largeobject',
              'pg_replication_origin_status','pg_shadow','pg_shmem_allocations','pg_statistic','pg_statistic_ext_data','pg_user_mapping']
  AND NOT EXISTS (SELECT 1 FROM pg_class c, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
    WHERE c.relnamespace IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace) AND c.oid >= 16384
      AND c.relkind IN ('r','v','m','p','f','S') AND has_any_column_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))
  AND NOT EXISTS (SELECT 1 FROM pg_proc p, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
    WHERE p.pronamespace IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace) AND p.oid >= 16384 AND has_function_privilege(r, p.oid, 'EXECUTE'))
  AND NOT EXISTS (SELECT 1 FROM pg_proc p, unnest(ARRAY['tt_app','tt_worker','tt_reporting','tt_auth']) r
    WHERE p.prosecdef AND p.pronamespace <> 'tt'::regnamespace AND has_function_privilege(r, p.oid, 'EXECUTE')
      AND has_schema_privilege(r, p.pronamespace, 'USAGE')),
  'S6y no catalog relation (pg_authid, pg_statistic, ...), user relation outside tt (even one granted to PUBLIC), user object in a system schema, or reachable definer function outside tt reaches a runtime role');
SELECT tt_test.check(NOT EXISTS (
         SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'tt' AND c.relacl::text ~ '=[a-zA-Z]*\*'
         UNION ALL SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
                   WHERE n.nspname = 'tt' AND a.attacl::text ~ '=[a-zA-Z]*\*'
         UNION ALL SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'tt' AND p.proacl::text ~ '=[a-zA-Z]*\*'
         UNION ALL SELECT 1 FROM pg_namespace WHERE nspname = 'tt' AND nspacl::text ~ '=[a-zA-Z]*\*'),
       'S6 no privilege on any tt object is held WITH GRANT OPTION');
-- S6f same-tenant foreign keys: every FK between two tenant tables carries business_entity_id on both sides, at the
-- same position; and the complete FK map of the app schema equals the reviewed map (security confirmation BLOCK-S3)
SELECT tt_test.check(NOT EXISTS (
         SELECT 1 FROM pg_constraint k
         WHERE k.contype = 'f' AND k.connamespace = 'tt'::regnamespace
           AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = k.conrelid AND attname = 'business_entity_id' AND NOT attisdropped)
           AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = k.confrelid AND attname = 'business_entity_id' AND NOT attisdropped)
           AND NOT EXISTS (SELECT 1 FROM unnest(k.conkey, k.confkey) u(a, f)
                           WHERE a = (SELECT attnum FROM pg_attribute WHERE attrelid = k.conrelid AND attname = 'business_entity_id')
                             AND f = (SELECT attnum FROM pg_attribute WHERE attrelid = k.confrelid AND attname = 'business_entity_id')))
                 AND (SELECT array_agg(k.conrelid::regclass::text || ': ' || pg_get_constraintdef(k.oid) || CASE WHEN k.convalidated THEN '' ELSE ' NOT VALID' END
                                       ORDER BY k.conrelid::regclass::text, pg_get_constraintdef(k.oid))
                      FROM pg_constraint k WHERE k.contype = 'f' AND k.connamespace = 'tt'::regnamespace)
                     = ARRAY[
  'tt.booking: FOREIGN KEY (business_entity_id) REFERENCES tt.business_entity(id)',
  'tt.finance_request: FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking(id, business_entity_id)',
  'tt.finance_request: FOREIGN KEY (decided_by) REFERENCES tt.app_user(id)',
  'tt.finance_request: FOREIGN KEY (requested_by) REFERENCES tt.app_user(id)',
  'tt.finance_request: FOREIGN KEY (target_entry_id, business_entity_id) REFERENCES tt.financial_entry(id, business_entity_id)',
  'tt.finance_request: FOREIGN KEY (target_payment_id, business_entity_id) REFERENCES tt.payment_record(id, business_entity_id)',
  'tt.financial_entry: FOREIGN KEY (approved_by) REFERENCES tt.app_user(id)',
  'tt.financial_entry: FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking(id, business_entity_id)',
  'tt.financial_entry: FOREIGN KEY (finance_request_id, business_entity_id) REFERENCES tt.finance_request(id, business_entity_id)',
  'tt.financial_entry: FOREIGN KEY (payment_record_id, business_entity_id) REFERENCES tt.payment_record(id, business_entity_id)',
  'tt.financial_entry: FOREIGN KEY (posted_by) REFERENCES tt.app_user(id)',
  'tt.financial_entry: FOREIGN KEY (reversal_of, business_entity_id) REFERENCES tt.financial_entry(id, business_entity_id)',
  'tt.membership: FOREIGN KEY (business_entity_id) REFERENCES tt.business_entity(id)',
  'tt.membership: FOREIGN KEY (user_id) REFERENCES tt.app_user(id)',
  'tt.payment_record: FOREIGN KEY (approved_by) REFERENCES tt.app_user(id)',
  'tt.payment_record: FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking(id, business_entity_id)',
  'tt.payment_record: FOREIGN KEY (finance_request_id, business_entity_id) REFERENCES tt.finance_request(id, business_entity_id)',
  'tt.payment_record: FOREIGN KEY (recorded_by) REFERENCES tt.app_user(id)',
  'tt.payment_record: FOREIGN KEY (reverses_payment_id, business_entity_id) REFERENCES tt.payment_record(id, business_entity_id)',
  'tt.session: FOREIGN KEY (business_entity_id) REFERENCES tt.business_entity(id)',
  'tt.session: FOREIGN KEY (user_id) REFERENCES tt.app_user(id)',
  'tt.user_credential: FOREIGN KEY (user_id) REFERENCES tt.app_user(id)',
  'tt.user_mfa: FOREIGN KEY (user_id) REFERENCES tt.app_user(id)'],
       'S6f every FK between tenant tables is same-tenant (business_entity_id on both sides, same position); the complete FK map equals the reviewed map');
SELECT tt_test.check((SELECT array_agg(coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC') || ':' || a.privilege_type
                                       ORDER BY coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type)
                      FROM pg_namespace n, aclexplode(n.nspacl) a WHERE n.nspname = 'tt')
                     = ARRAY['tt_app:USAGE','tt_auth:USAGE','tt_definer:USAGE','tt_owner:CREATE','tt_owner:USAGE','tt_reporting:USAGE','tt_worker:USAGE'],
       'S6 the app schema ACL is exactly USAGE for the pools and the definer role (+ owner); never PUBLIC');
SELECT tt_test.check((SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'tt') = 'tt_owner'
                 AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'tt' AND pg_get_userbyid(c.relowner) <> 'tt_owner')
                 AND NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'tt' AND pg_get_userbyid(t.typowner) <> 'tt_owner')
                 AND (SELECT array_agg(p.proname::text ORDER BY p.proname) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                      WHERE n.nspname = 'tt' AND pg_get_userbyid(p.proowner) <> 'tt_owner')
                     = ARRAY['accept_invite','auth_lookup','create_session','invite_member','record_reauth','resolve_session'],
       'S6 ownership map: the schema and every table, view, sequence and type are owned by tt_owner; only the six reviewed definers by tt_definer');
SELECT tt_test.check(NOT EXISTS (
         SELECT 1 FROM pg_class WHERE pg_get_userbyid(relowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_proc WHERE pg_get_userbyid(proowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_namespace WHERE pg_get_userbyid(nspowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_type WHERE pg_get_userbyid(typowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_foreign_server WHERE pg_get_userbyid(srvowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_foreign_data_wrapper WHERE pg_get_userbyid(fdwowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_publication WHERE pg_get_userbyid(pubowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_ts_config WHERE pg_get_userbyid(cfgowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_ts_dict WHERE pg_get_userbyid(dictowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_collation WHERE pg_get_userbyid(collowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_conversion WHERE pg_get_userbyid(conowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_operator WHERE pg_get_userbyid(oprowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_statistic_ext WHERE pg_get_userbyid(stxowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_event_trigger WHERE pg_get_userbyid(evtowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_extension WHERE pg_get_userbyid(extowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_opclass WHERE pg_get_userbyid(opcowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_opfamily WHERE pg_get_userbyid(opfowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_language WHERE pg_get_userbyid(lanowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_subscription WHERE pg_get_userbyid(subowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_tablespace WHERE pg_get_userbyid(spcowner) IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_user_mappings WHERE usename IN ('tt_app','tt_worker','tt_reporting','tt_auth')
         UNION ALL SELECT 1 FROM pg_largeobject_metadata
         UNION ALL SELECT 1 FROM pg_database WHERE pg_get_userbyid(datdba) IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_definer')),
       'S6 runtime roles own nothing anywhere in the database (no owner path around triggers or RLS); no large objects exist');
SELECT tt_test.check((SELECT array_agg(pg_get_userbyid(defaclrole) || ':' || defaclnamespace::text || ':' || defaclobjtype::text || ':' || defaclacl::text) FROM pg_default_acl)
                     = ARRAY['tt_owner:0:f:{tt_owner=X/tt_owner}'],
       'S6 default privileges: exactly one global rule (tt_owner functions are not PUBLIC-executable); none grants anything to anyone');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_db_role_setting s
                      WHERE (s.setrole = 0 OR s.setrole IN (SELECT oid FROM pg_roles WHERE rolname IN ('tt_app','tt_worker','tt_reporting','tt_auth','tt_owner','tt_definer')))
                        AND (s.setdatabase = 0 OR s.setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()))),
       'S6 no persisted setting applies to a tt role or to this database (role, database, ALTER ROLE ALL)');
SELECT tt_test.check((SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_app')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_worker')
                 AND (SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_reporting'),
       'S6 no runtime role is superuser or BYPASSRLS');
SELECT tt_test.check((SELECT bool_and(relforcerowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relname IN ('booking','finance_request','payment_record','financial_entry',
                      'audit_event','membership','session','app_user')),
       'S6 RLS is FORCED on every tenant table (applies to the owner too)');
-- S6z the complete RLS policy set of the app schema equals the reviewed set: an added permissive policy
-- (e.g. FOR SELECT TO tt_worker USING (true)) would silently OR itself into every read (security confirmation BLOCK-S1)
SELECT tt_test.check((SELECT array_agg(tablename || ':' || policyname || ':' || permissive || ':' || roles::text || ':' || cmd || ':'
                                       || coalesce(regexp_replace(qual, '\s+', ' ', 'g'), '-') || ':' || coalesce(with_check, '-')
                                       ORDER BY tablename, policyname)
                      FROM pg_policies WHERE schemaname = 'tt')
                     = ARRAY[
  'app_user:same_entity_or_self:PERMISSIVE:{public}:SELECT:((id = tt.current_user_id()) OR (EXISTS ( SELECT 1 FROM tt.membership m WHERE ((m.user_id = app_user.id) AND (m.business_entity_id = tt.current_entity()) AND (m.status = ANY (ARRAY[''ACTIVE''::text, ''SUSPENDED''::text])))))):-',
  'audit_event:tenant_insert:PERMISSIVE:{public}:INSERT:-:(business_entity_id = tt.current_entity())',
  'audit_event:tenant_read:PERMISSIVE:{public}:SELECT:(business_entity_id = tt.current_entity()):-',
  'booking:tenant:PERMISSIVE:{public}:ALL:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())',
  'finance_request:tenant:PERMISSIVE:{public}:ALL:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())',
  'financial_entry:tenant:PERMISSIVE:{public}:ALL:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())',
  'membership:read_own_or_entity:PERMISSIVE:{public}:SELECT:((user_id = tt.current_user_id()) OR (business_entity_id = tt.current_entity())):-',
  'membership:write_entity_del:PERMISSIVE:{public}:DELETE:(business_entity_id = tt.current_entity()):-',
  'membership:write_entity_ins:PERMISSIVE:{public}:INSERT:-:(business_entity_id = tt.current_entity())',
  'membership:write_entity_upd:PERMISSIVE:{public}:UPDATE:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())',
  'payment_record:tenant:PERMISSIVE:{public}:ALL:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())',
  'session:read_own_or_entity:PERMISSIVE:{public}:SELECT:((user_id = tt.current_user_id()) OR (business_entity_id = tt.current_entity())):-',
  'session:write_entity_del:PERMISSIVE:{public}:DELETE:(business_entity_id = tt.current_entity()):-',
  'session:write_entity_ins:PERMISSIVE:{public}:INSERT:-:(business_entity_id = tt.current_entity())',
  'session:write_entity_upd:PERMISSIVE:{public}:UPDATE:(business_entity_id = tt.current_entity()):(business_entity_id = tt.current_entity())']
                 AND (SELECT array_agg(c.relname::text ORDER BY c.relname) FROM pg_class c
                      WHERE c.relnamespace = 'tt'::regnamespace AND c.relrowsecurity)
                     = ARRAY['app_user','audit_event','booking','finance_request','financial_entry','membership','payment_record','session'],
       'S6z the RLS policy set of every tt table (name, permissive, roles, command, USING, WITH CHECK) and the set of RLS tables equal the reviewed set');

-- S10 actor checks honour user, membership AND entity status (security confirmation notes 1, 4)
SET app.business_entity_id = :A;
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = %L$q$, :FIN1),
       '%actor is not an active member%', 'S10 a SUSPENDED member cannot change someone''s membership')
  FROM (SELECT set_config('app.user_id', 'a0000000-0000-0000-0000-00000000f003', false)) x;
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = %L$q$, :FIN1),
       '%actor is not an active member%', 'S10 a DISABLED user cannot change someone''s membership')
  FROM (SELECT set_config('app.user_id', 'a0000000-0000-0000-0000-00000000d001', false)) x;
SELECT tt_test.expect_fail(format($q$UPDATE tt.membership SET status = 'SUSPENDED' WHERE user_id = %L$q$, :FIN1),
       '%actor is not an active member%', 'S10 a member of another entity cannot change memberships here')
  FROM (SELECT set_config('app.user_id', 'b0000000-0000-0000-0000-00000000b001', false)) x;
SET app.business_entity_id = 'cccccccc-0000-0000-0000-000000000003'; SET app.user_id = 'c0000000-0000-0000-0000-00000000c001';
SELECT tt_test.expect_fail($q$SELECT tt.record_customer_payment('c1000000-0000-0000-0000-000000000001', 100, 'EUR')$q$,
       '%recorder is not an active member%', 'S10 members of a SUSPENDED entity cannot record receipts');
SELECT tt_test.expect_fail($q$SELECT tt.request('refund', 'c1000000-0000-0000-0000-000000000001', NULL, 100, 'EUR', 'x', 'susp-ent')$q$,
       '%requester is not an active member%', 'S10 members of a SUSPENDED entity cannot open finance requests');
-- S11 audit rows: the app never picks the id or the time, and names are bounded
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (id, business_entity_id, actor_user_id, action, resource_type) VALUES (999999999, %L, %L, 'app.test.x', 'x')$q$, :A, :FIN1),
       '%permission denied%', 'S11 the app cannot pre-empt audit ids (shared sequence)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, occurred_at) VALUES (%L, %L, 'app.test.x', 'x', '2001-01-01')$q$, :A, :FIN1),
       '%permission denied%', 'S11 the app cannot backdate audit events');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L, %L, %L, 'x')$q$, :A, :FIN1, 'app.test.' || repeat('x', 200)),
       '%too long%', 'S11 oversized audit action refused');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L, %L, %L, 'x')$q$, :A, :FIN1, 'app.test.' || repeat('x', 92)),
       '%too long%', 'S11 an action of 101 characters is refused (the bound is exactly 100)');
SELECT tt_test.expect_fail(format($q$INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (%L, %L, 'app.test.x', %L)$q$, :A, :FIN1, repeat('r', 101)),
       '%too long%', 'S11 a resource type of 101 characters is refused');
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type) VALUES (:A, :FIN1, 'app.test.' || repeat('x', 91), repeat('r', 100));
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.audit_event WHERE length(action) = 100 AND length(resource_type) = 100),
       'S11 an action and resource type of exactly 100 characters are accepted (inclusive bound)');

-- S12 audit rows of another entity are invisible
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM tt.audit_event WHERE action IN ('app.test.entity_b', 'app.auth.pre_entity') OR business_entity_id IS DISTINCT FROM :A),
       'S12 entity A never reads entity B''s or pre-entity (NULL) audit events');

-- S13 a LOCKED account is not an active member anywhere (money and requests refused)
SET app.business_entity_id = :A; SET app.user_id = 'a0000000-0000-0000-0000-00000000f006';
SELECT tt_test.expect_fail(format($q$SELECT tt.record_customer_payment(%L, 100, 'EUR')$q$, :BKA),
       '%recorder is not an active member%', 'S13 a LOCKED user cannot record a receipt');
SELECT tt_test.expect_fail(format($q$SELECT tt.request('refund', %L, NULL, 100, 'EUR', 'x', 'locked-1')$q$, :BKA),
       '%requester is not an active member%', 'S13 a LOCKED user cannot open a finance request');
SET app.user_id = :FIN1;

-- S3b revocation time is server time (no backdating); the app's revoke writes clock time
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
WITH u AS (UPDATE tt.session SET revoked_at = '1970-01-01'
            WHERE user_id = :FIN1 AND revoked_at IS NULL AND expires_at BETWEEN now() + interval '100 minutes' AND now() + interval '140 minutes'
            RETURNING revoked_at)
SELECT tt_test.check((SELECT count(*) = 1 AND bool_and(revoked_at > now() - interval '1 minute') FROM u),
       'S3b a revoke with a backdated time (1970) is stored with server time');
