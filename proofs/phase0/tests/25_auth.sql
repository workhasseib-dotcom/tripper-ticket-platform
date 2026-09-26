-- PRE-LOGIN PATH — runs as tt_auth (the auth module's own pool)
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set FIN1 '''a0000000-0000-0000-0000-00000000f001'''
\set FIN2 '''a0000000-0000-0000-0000-00000000f002'''
SELECT tt_test.check((SELECT count(*) FROM tt.auth_lookup('fin1@a.test')) = 1, 'A1 exact e-mail lookup finds the account');
SELECT tt_test.check((SELECT count(*) FROM tt.auth_lookup('%')) = 0
                 AND (SELECT count(*) FROM tt.auth_lookup('FIN1@A.TEST')) = 0
                 AND (SELECT count(*) FROM tt.auth_lookup('')) = 0,
       'A1 no wildcard, case-fold or empty-string matches (app normalises e-mail first)');
SELECT tt_test.expect_fail('SELECT * FROM tt.session', '%permission denied%', 'A2 the auth pool cannot read tables directly');
SELECT tt_test.expect_fail('SELECT * FROM tt.user_credential', '%permission denied%', 'A2 the auth pool reads credentials only via auth_lookup');
SELECT tt_test.check(tt.create_session(:FIN1, :A, encode(sha256('h'::bytea),'hex'), interval '8 hours', false) IS NOT NULL,
       'A3 create_session mints a session for an active, non-privileged member without MFA');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('p'::bytea),'hex'), interval '8 hours', false)$q$, :FIN2, :A),
       '%requires verified MFA%', 'A3 a privileged membership cannot get a session without verified MFA');
SELECT tt_test.check(tt.create_session(:FIN2, :A, encode(sha256('q'::bytea),'hex'), interval '8 hours', true) IS NOT NULL,
       'A3 a privileged membership with verified MFA gets a session');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('x'::bytea),'hex'), interval '8 hours', false)$q$, :FIN1, :B),
       '%no active membership%', 'A4 create_session refuses an entity the user does not belong to');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('a0000000-0000-0000-0000-00000000d001', 'aaaaaaaa-0000-0000-0000-000000000001', encode(sha256('y'::bytea),'hex'), interval '8 hours', false)$q$,
       '%no active membership%', 'A4 create_session refuses a disabled user');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('a0000000-0000-0000-0000-00000000f006', 'aaaaaaaa-0000-0000-0000-000000000001', encode(sha256('lk'::bytea),'hex'), interval '8 hours', false)$q$,
       '%no active membership%', 'A4 create_session refuses a LOCKED user');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('a0000000-0000-0000-0000-00000000f003', 'aaaaaaaa-0000-0000-0000-000000000001', encode(sha256('z'::bytea),'hex'), interval '8 hours', false)$q$,
       '%no active membership%', 'A4 create_session refuses a suspended membership');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('w'::bytea),'hex'), interval '30 days', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A4 session lifetime is capped (7 days absolute)');
-- B-1 fail-closed checks (final security review)
\set PRI '''a0000000-0000-0000-0000-00000000f004'''
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('n'::bytea),'hex'), interval '8 hours', NULL)$q$, :FIN2, :A),
       '%all arguments are required%', 'A5 a NULL MFA flag never grants a session (fail closed)');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, NULL, interval '8 hours', false)$q$, :FIN1, :A),
       '%all arguments are required%', 'A5 NULL token hash refused');
SELECT tt_test.expect_fail(q, '%all arguments are required%', 'A5 NULL ' || arg || ' refused before anything else')
  FROM (VALUES ('user',     format($q$SELECT tt.create_session(NULL, %L, encode(sha256('n1'::bytea),'hex'), interval '8 hours', false)$q$, :A)),
               ('entity',   format($q$SELECT tt.create_session(%L, NULL, encode(sha256('n2'::bytea),'hex'), interval '8 hours', false)$q$, :FIN1)),
               ('lifetime', format($q$SELECT tt.create_session(%L, %L, encode(sha256('n3'::bytea),'hex'), NULL, false)$q$, :FIN1, :A))) v(arg, q);
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('pe'::bytea),'hex'), interval '8 hours', true)$q$, :PRI, :A),
       '%without enrolled MFA%', 'A5 "MFA verified" is refused for a user with no enrolled MFA');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('pf'::bytea),'hex'), interval '8 hours', false)$q$, :PRI, :A),
       '%requires verified MFA%', 'A5 a privileged, non-enrolled user gets no session');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('c0000000-0000-0000-0000-00000000c001','cccccccc-0000-0000-0000-000000000003', encode(sha256('c'::bytea),'hex'), interval '8 hours', false)$q$,
       '%no active membership%', 'A5 a session in a SUSPENDED entity is refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('t0'::bytea),'hex'), interval '0', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A5 zero lifetime refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('t1'::bytea),'hex'), interval '-1 hour', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A5 negative lifetime refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('a', 43), interval '8 hours', false)$q$, :FIN1, :A),
       '%64 lower-case hex%', 'A5 short token hash refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('a', 65), interval '8 hours', false)$q$, :FIN1, :A),
       '%64 lower-case hex%', 'A5 over-long token hash refused (65 hex)');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('a', 64) || E'\n', interval '8 hours', false)$q$, :FIN1, :A),
       '%64 lower-case hex%', 'A5 token hash with a trailing newline refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('Z', 64), interval '8 hours', false)$q$, :FIN1, :A),
       '%64 lower-case hex%', 'A5 non-hex token hash refused');
-- B-2: the cap applies to the REAL expiry (a month compares as 30 days in interval arithmetic)
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('t2'::bytea),'hex'), interval '1000 years -359993 days', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A5 mixed-unit lifetime that compares as 7 days but expires in ~14 years is refused');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, encode(sha256('t3'::bytea),'hex'), interval '7 days 1 second', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A5 lifetime just over 7 days refused');
SELECT tt_test.check(tt.create_session(:FIN1, :A, encode(sha256('t4'::bytea),'hex'), interval '7 days', false) IS NOT NULL,
       'A5 exactly 7 days is accepted (boundary)');
SELECT tt.record_reauth(encode(sha256('h'::bytea),'hex'));
SELECT tt_test.expect_fail(format($q$SELECT tt.record_reauth(%L)$q$, t), '%no live session%', 'E7 re-auth refused for ' || t)
  FROM unnest(ARRAY['tok-revoked','tok-expired','tok-disabled','tok-susp-entity','tok-susp-member','tok-locked']) t;
-- E6 invitation acceptance is bound to the invitee
SELECT tt_test.expect_fail(format($q$SELECT tt.accept_invite(%L, %L)$q$, :INV, 'b0000000-0000-0000-0000-00000000b001'),
       '%no pending invitation for this user%', 'E6 another user cannot accept someone else''s invitation');
SELECT tt_test.expect_fail(format($q$SELECT tt.accept_invite(%L, NULL)$q$, :INV), '%arguments required%', 'E6 accept_invite needs the invitee');
SELECT tt.accept_invite(:INV, :FIN1);
SELECT tt_test.check(tt.create_session(:FIN1, :B, encode(sha256('fin1-in-b'::bytea),'hex'), interval '8 hours', false) IS NOT NULL,
       'E6 once accepted, the invitee gets a session in the new entity');
SELECT tt_test.check(true, 'E6 the invitee accepts their own invitation');
SELECT tt_test.expect_fail(format($q$SELECT tt.accept_invite(%L, %L)$q$, :INV, :FIN1),
       '%no pending invitation%', 'E6 an invitation cannot be accepted twice');
SELECT tt_test.expect_fail($q$SELECT tt.record_reauth('nope')$q$, '%no live session%', 'A6 re-auth needs a live session');
SELECT tt_test.expect_fail($q$SELECT tt.record_reauth(NULL)$q$, '%token required%', 'A6 re-auth with a NULL token is refused');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relkind IN ('r','v','p')
                        AND (has_table_privilege('tt_auth', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                             OR has_any_column_privilege('tt_auth', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))),
       'A7 the auth pool has no table or column privileges in tt');
SELECT tt_test.check((SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_auth')
                 AND NOT has_database_privilege('tt_auth', current_database(), 'TEMP')
                 AND NOT has_database_privilege('tt_auth', current_database(), 'CREATE'),
       'A7 the auth pool is not BYPASSRLS/superuser and cannot create temp or database objects');

