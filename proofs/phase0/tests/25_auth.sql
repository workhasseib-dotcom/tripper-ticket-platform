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
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('Z', 64), interval '8 hours', false)$q$, :FIN1, :A),
       '%64 lower-case hex%', 'A5 non-hex token hash refused');
SELECT tt.record_reauth(encode(sha256('h'::bytea),'hex'));
SELECT tt_test.expect_fail($q$SELECT tt.record_reauth('nope')$q$, '%no live session%', 'A6 re-auth needs a live session');
SELECT tt_test.check(NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'tt' AND c.relkind IN ('r','v','p')
                        AND (has_table_privilege('tt_auth', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                             OR has_any_column_privilege('tt_auth', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))),
       'A7 the auth pool has no table or column privileges in tt');
SELECT tt_test.check((SELECT NOT rolbypassrls AND NOT rolsuper FROM pg_roles WHERE rolname = 'tt_auth')
                 AND NOT has_database_privilege('tt_auth', current_database(), 'TEMP')
                 AND NOT has_database_privilege('tt_auth', current_database(), 'CREATE'),
       'A7 the auth pool is not BYPASSRLS/superuser and cannot create temp or database objects');

